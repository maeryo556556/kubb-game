// Online match end to end (issue #283, stage 3): two devices, each its own process with its own anonymous user, play a
// whole match against the Auth + Firestore emulators through the app's own firebase.ts, OnlineGame and physics. The
// host makes a room, the guest joins it, both share a squad and go ready, then the computer decides each throw on the
// device whose turn it is, as a person would there. The other device only follows: it receives the throw as it leaves
// the hand, throws it again to show it, and puts the thrower's board over its own. Each device prints what it saw;
// the host checks both ended on the same board, with the room finished for the winner. Not part of `npm test`.
//
//   npx tsc -p scripts/tsconfig.json
//   EXPO_PUBLIC_FIREBASE_API_KEY=demo-key EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-kubb.firebaseapp.com \
//     EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-kubb EXPO_PUBLIC_FIREBASE_APP_ID=demo-app \
//     EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1 \
//     firebase emulators:exec --only auth,firestore --project demo-kubb "node scripts/out/scripts/online-match-e2e.js"
//
// (firebase-tools as in scripts/firestore-rules-test.cjs.) The demo- project id and keys are the emulators'
// placeholders, not a real Firebase project.

import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

import { CHARACTERS, Squad } from '../src/game/characters';
import { planPenaltyPlacement, planThrow } from '../src/game/cpu';
import { Match } from '../src/game/Match';
import { newMatch } from '../src/game/rules';
import { GROUNDS, STAGES } from '../src/game/stages';
import { changeRoom, createRoom, enterRoom, moveChannel, watchMoves, watchRoom } from '../src/online/firebase';
import { OnlineGame } from '../src/online/OnlineGame';
import { openingOf, seededRandom, squadsOf } from '../src/online/play';
import { Room, Seat, seatOfTeam } from '../src/online/room';
import { RoomCode } from '../src/online/roomCode';
import { withHeartbeat, withReady, withSquad } from '../src/online/teamSelect';

const SQUAD: Record<Seat, Squad> = {
  host: ['papa', 'mama', 'kid', 'viking', 'lumberjack', 'robot'],
  guest: ['witch', 'chef', 'rabbit', 'slugger', 'angel', 'macho'],
};
const DT = 1 / 60;
const LIMIT_MS = 15 * 60_000;

interface Report {
  seat: Seat;
  room: { status: string; result: Room['result']; lastMoveSeq: number; first: Seat };
  rules: Match['rules'];
  /** The other side's throws thrown again here. */
  replays: number;
  /** Boards put over this device's own. */
  applied: number;
  /** Moves this device made. */
  made: number;
  /** Frames in which both devices' input was open at once is checked across processes by the room: count ours. */
  myTurnFrames: number;
}

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const log = (seat: Seat, msg: string) => console.log(`[${seat}] ${msg}`);

/** Resolves with the room once `ready` says so. */
function roomWhen(code: RoomCode, ready: (room: Room) => boolean): Promise<Room> {
  return new Promise((resolve, reject) => {
    const stop = watchRoom(
      code,
      (room) => {
        if (room && ready(room)) {
          stop();
          resolve(room);
        }
      },
      reject,
    );
  });
}

async function play(seat: Seat, code: RoomCode): Promise<Report> {
  await roomWhen(code, (r) => r.status === 'teamSelect');
  await changeRoom(code, (r) => withSquad(r, seat, SQUAD[seat]));
  await changeRoom(code, (r) => withReady(r, seat, true));
  log(seat, 'squad shared, ready');
  const room = await roomWhen(code, (r) => r.status === 'playing');
  log(seat, `match started, ${room.first} throws first`);

  // As App's playOnline sets the match up.
  const match = new Match();
  const { stage, pebbles } = openingOf(room);
  match.world.setGround(GROUNDS[STAGES[stage].ground]);
  match.load({ rules: newMatch(), moved: {}, off: [] }, pebbles);
  const squads = squadsOf(room)!;
  match.setTeams({ 0: squads[0].map((id) => CHARACTERS[id].stats), 1: squads[1].map((id) => CHARACTERS[id].stats) });
  const game = new OnlineGame(match, seat, room, moveChannel(code, seat));
  const report: Report = { seat, room: { status: '', result: null, lastMoveSeq: 0, first: room.first }, rules: match.rules, replays: 0, applied: 0, made: 0, myTurnFrames: 0 };
  const replay = match.replay.bind(match);
  match.replay = (released) => {
    report.replays += 1;
    replay(released);
  };
  const restore = match.restore.bind(match);
  match.restore = (snap) => {
    report.applied += 1;
    restore(snap);
  };
  const stops = [
    watchRoom(code, (r) => r && game.setRoom(r), (e) => log(seat, `room error ${e.message}`)),
    watchMoves(code, (moves) => game.setMoves(moves), (e) => log(seat, `moves error ${e.message}`)),
  ];

  // Heartbeats far more often than the app's, so moves and heartbeats race on the room as often as they can.
  const beat = setInterval(() => void changeRoom(code, (r) => withHeartbeat(r, seat, Date.now())).catch((e) => log(seat, `heartbeat failed ${e.message}`)), 700);
  const random = seededRandom(seat === 'host' ? 7 : 8);
  const started = Date.now();
  while (!(game.room.status === 'finished' && match.phase === 'over')) {
    if (Date.now() - started > LIMIT_MS) throw new Error(`${seat}: no result in time (phase ${match.phase})`);
    if (game.failed) throw new Error(`${seat}: a write failed`);
    if (match.phase === 'flying' && match.world.step(DT)) game.settled();
    if (game.myTurn) {
      report.myTurnFrames += 1;
      if (match.phase === 'aiming') {
        const { aim } = planThrow(match, undefined, random);
        match.world.standAt(aim.x);
        game.throw(aim);
        report.made += 1;
      } else if (match.phase === 'placing') {
        game.place(planPenaltyPlacement(match.king, random));
        report.made += 1;
      } else if (match.phase === 'settled') {
        match.nextThrow();
      }
    }
    if (match.phase === 'turnOver' && !game.replaying) match.nextTurn();
    await tick();
  }
  await game.flushed();
  clearInterval(beat);
  stops.forEach((stop) => stop());
  const r = game.room;
  report.room = { status: r.status, result: r.result, lastMoveSeq: r.lastMoveSeq, first: r.first };
  report.rules = match.rules;
  log(seat, `over after ${r.lastMoveSeq} moves: made ${report.made}, replayed ${report.replays}, boards applied ${report.applied}`);
  return report;
}

/** The guest: its own process, so its own Firebase app and anonymous user. */
function runGuest(code: RoomCode): Promise<Report> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [__filename, 'guest', code], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      out += text;
      for (const line of text.split('\n')) if (line.startsWith('[guest]')) console.log(line);
    });
    child.on('exit', (status) => {
      const json = out.split('\n').find((line) => line.startsWith('REPORT '));
      if (status !== 0 || !json) reject(new Error(`guest exited ${status}`));
      else resolve(JSON.parse(json.slice('REPORT '.length)));
    });
  });
}

async function main() {
  const [, , role, code] = process.argv;
  if (role === 'guest') {
    const entered = await enterRoom(code as RoomCode);
    assert.equal(entered.kind, 'entered');
    log('guest', `joined ${code}`);
    console.log(`REPORT ${JSON.stringify(await play('guest', code as RoomCode))}`);
    process.exit(0);
  }
  const room = await createRoom();
  log('host', `room ${room.code}`);
  const [host, guest] = await Promise.all([play('host', room.code), runGuest(room.code)]);

  assert.deepEqual(guest.rules, host.rules, 'both devices end on the same board');
  assert.equal(host.room.status, 'finished');
  const winner = host.rules.winner;
  assert.ok(winner, 'the match was won');
  const seat = winner.team === null ? null : seatOfTeam(host.room.first, winner.team);
  assert.deepEqual(host.room.result, { winner: seat });
  assert.ok(guest.replays > 0 && host.replays > 0, "each device was shown the other's throws");
  assert.equal(host.made + guest.made, host.room.lastMoveSeq, 'every move was made by exactly one device');
  console.log(`✓ ${host.room.lastMoveSeq} moves, ${JSON.stringify(winner)} → room result ${JSON.stringify(host.room.result)}`);
  console.log(`✓ host replayed ${host.replays} of the guest's throws, guest replayed ${guest.replays} of the host's`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
