// Online match end to end (issue #283, stages 3–4): two devices, each its own process with its own anonymous user, play a
// whole match against the Auth + Firestore emulators through the app's own firebase.ts, OnlineGame and physics. The
// host makes a room, the guest joins it, both share a squad and go ready, then the computer decides each throw on the
// device whose turn it is, as a person would there. The other device only follows: it receives the throw as it leaves
// the hand, throws it again to show it, and puts the thrower's board over its own. Each device prints what it saw;
// the host checks both ended on the same board, with the room finished for the winner. In the first match the host's
// page "goes" with its third throw in the air and comes back by entering the room again: the lost throw is undone and
// thrown again. Then both ask for a rematch and play a second match in the same room. Not part of `npm test`.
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
import { withRematch } from '../src/online/rematch';
import { withHeartbeat, withReady, withSquad } from '../src/online/teamSelect';

const SQUAD: Record<Seat, Squad> = {
  host: ['papa', 'mama', 'kid', 'viking', 'lumberjack', 'robot'],
  guest: ['witch', 'chef', 'rabbit', 'slugger', 'angel', 'macho'],
};
const DT = 1 / 60;
const LIMIT_MS = 15 * 60_000;

interface Report {
  seat: Seat;
  room: { status: string; result: Room['result']; lastMoveSeq: number; since: number; first: Seat };
  rules: Match['rules'];
  /** The other side's throws thrown again here. */
  replays: number;
  /** Moves this device made (a throw it lost and made again counts twice). */
  made: number;
  /** Times this device's page "went" mid-throw and came back. */
  reloads: number;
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

/** A device entering the room's match as App's playOnline sets it up: from the room's board if it has one. */
function enter(seat: Seat, room: Room, report: Report) {
  const { code } = room;
  const match = new Match();
  const { stage, pebbles } = openingOf(room);
  match.world.setGround(GROUNDS[STAGES[stage].ground]);
  match.load({ rules: newMatch(), moved: {}, off: [] }, pebbles);
  const squads = squadsOf(room)!;
  match.setTeams({ 0: squads[0].map((id) => CHARACTERS[id].stats), 1: squads[1].map((id) => CHARACTERS[id].stats) });
  const game = new OnlineGame(match, seat, room, moveChannel(code, seat));
  const replay = match.replay.bind(match);
  match.replay = (released) => {
    report.replays += 1;
    replay(released);
  };
  const stops = [
    watchRoom(code, (r) => r && game.setRoom(r), (e) => log(seat, `room error ${e.message}`)),
    watchMoves(code, room.since, (moves) => game.setMoves(moves), (e) => log(seat, `moves error ${e.message}`)),
  ];
  const leave = () => {
    game.stop();
    stops.forEach((stop) => stop());
  };
  return { match, game, leave };
}

/**
 * Plays one match in the room to its end. With `reloadAt`, this device's page "goes" just after it lets go of its
 * throw number `reloadAt`, before the throw lands, and comes back by entering the room again.
 */
async function play(seat: Seat, code: RoomCode, reloadAt: number | null): Promise<Report> {
  const room = await roomWhen(code, (r) => r.status === 'playing');
  log(seat, `match from move ${room.since} started, ${room.first} throws first`);
  const report: Report = {
    seat,
    room: { status: '', result: null, lastMoveSeq: 0, since: room.since, first: room.first },
    rules: newMatch(),
    replays: 0,
    made: 0,
    reloads: 0,
  };
  let device = enter(seat, room, report);

  // Heartbeats far more often than the app's, so moves and heartbeats race on the room as often as they can.
  const beat = setInterval(() => void changeRoom(code, (r) => withHeartbeat(r, seat, Date.now())).catch((e) => log(seat, `heartbeat failed ${e.message}`)), 700);
  const random = seededRandom(seat === 'host' ? 7 + room.since : 8 + room.since);
  const started = Date.now();
  let throws = 0;
  while (!(device.game.room.status === 'finished' && device.match.phase === 'over')) {
    const { match, game } = device;
    if (Date.now() - started > LIMIT_MS) throw new Error(`${seat}: no result in time (phase ${match.phase})`);
    if (match.phase === 'flying' && match.world.step(DT)) game.settled();
    if (game.myTurn) {
      if (match.phase === 'aiming') {
        const { aim } = planThrow(match, undefined, random);
        match.world.standAt(aim.x);
        game.throw(aim);
        report.made += 1;
        throws += 1;
        if (throws === reloadAt) {
          // The page goes with the throw in the air: its move is out, its result never will be from here.
          await game.flushed();
          device.leave();
          const back = await enterRoom(code);
          assert.equal(back.kind, 'entered');
          if (back.kind !== 'entered') throw new Error('not back');
          assert.equal(back.room.lastMoveSeq, back.room.board ? back.room.board.seq + 1 : back.room.since + 1, 'the throw went out without its result');
          log(seat, `reloaded mid-throw at move ${back.room.lastMoveSeq}`);
          report.reloads += 1;
          device = enter(seat, back.room, report);
          continue;
        }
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
  await device.game.flushed();
  clearInterval(beat);
  device.leave();
  const r = device.game.room;
  report.room = { status: r.status, result: r.result, lastMoveSeq: r.lastMoveSeq, since: r.since, first: r.first };
  report.rules = device.match.rules;
  log(seat, `over after move ${r.lastMoveSeq}: made ${report.made}, replayed ${report.replays}, reloaded ${report.reloads}`);
  return report;
}

/** Both matches of one device: team select, a match (the host reloading mid-throw), a rematch, and another match. */
async function session(seat: Seat, code: RoomCode): Promise<Report[]> {
  await roomWhen(code, (r) => r.status === 'teamSelect');
  await changeRoom(code, (r) => withSquad(r, seat, SQUAD[seat]));
  await changeRoom(code, (r) => withReady(r, seat, true));
  log(seat, 'squad shared, ready');
  const first = await play(seat, code, seat === 'host' ? 3 : null);
  // Both ask for a rematch on the result screen: the second wish starts the next team select, squads kept.
  await changeRoom(code, (r) => withRematch(r, seat, true));
  const again = await roomWhen(code, (r) => r.status === 'teamSelect' || r.status === 'playing');
  assert.equal(again.since, first.room.lastMoveSeq, 'the rematch numbers its moves on from the last match');
  await changeRoom(code, (r) => withReady(r, seat, true));
  log(seat, 'rematch: squad kept, ready');
  const second = await play(seat, code, null);
  return [first, second];
}

/** The guest: its own process, so its own Firebase app and anonymous user. */
function runGuest(code: RoomCode): Promise<Report[]> {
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
    console.log(`REPORT ${JSON.stringify(await session('guest', code as RoomCode))}`);
    process.exit(0);
  }
  const room = await createRoom();
  log('host', `room ${room.code}`);
  const [hosts, guests] = await Promise.all([session('host', room.code), runGuest(room.code)]);

  for (const [n, host, guest] of [[1, hosts[0], guests[0]], [2, hosts[1], guests[1]]] as const) {
    assert.deepEqual(guest.rules, host.rules, `match ${n}: both devices end on the same board`);
    assert.equal(host.room.status, 'finished');
    const winner = host.rules.winner;
    assert.ok(winner, `match ${n} was won`);
    const seat = winner.team === null ? null : seatOfTeam(host.room.first, winner.team);
    assert.deepEqual(host.room.result, { winner: seat });
    assert.ok(guest.replays > 0 && host.replays > 0, "each device was shown the other's throws");
    assert.equal(host.made + guest.made, host.room.lastMoveSeq - host.room.since, `match ${n}: every move was made by exactly one device`);
    console.log(`✓ match ${n}: moves ${host.room.since + 1}–${host.room.lastMoveSeq}, ${host.room.first} first, ${JSON.stringify(winner)} → ${JSON.stringify(host.room.result)}`);
  }
  assert.equal(hosts[0].reloads, 1, 'the host reloaded mid-throw once');
  assert.notEqual(hosts[1].room.first, hosts[0].room.first, 'the rematch let the other seat throw first');
  console.log('✓ the host came back from a reload mid-throw, its lost throw undone and thrown again');
  console.log('✓ the rematch played on in the same room, the other seat first');
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
