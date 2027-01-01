import { describe, expect, jest, test } from '@jest/globals';

import { CHARACTERS } from '../../game/characters';
import { planPenaltyPlacement, planThrow } from '../../game/cpu';
import { Match } from '../../game/Match';
import { newMatch, Team } from '../../game/rules';
import { GROUNDS, STAGES } from '../../game/stages';
import { seeded } from '../../game/__tests__/headless';
import { OnlineGame, WRITE_TRIES } from '../OnlineGame';
import { withRematch } from '../rematch';
import { withReady } from '../teamSelect';
import { openingOf, squadsOf } from '../play';
import { Room, Seat, seatOfTeam } from '../room';
import { FakeServer, startedRoom } from './fakeServer';

const DT = 1 / 60;

interface Device {
  seat: Seat;
  match: Match;
  game: OnlineGame;
  replays: number;
  /** Stops reading the room: the page is gone. */
  unwatch?: () => void;
}

/** A device entering the started room as the screen sets it up: the same field from the room, its own chances. */
function enter(server: FakeServer, seat: Seat, seed: number): Device {
  const room = server.room;
  const match = new Match(seeded(seed), seeded(seed + 1));
  const { stage, pebbles } = openingOf(room);
  match.world.setGround(GROUNDS[STAGES[stage].ground]);
  match.load({ rules: newMatch(), moved: {}, off: [] }, pebbles);
  const squads = squadsOf(room)!;
  match.setTeams({ 0: squads[0].map((id) => CHARACTERS[id].stats), 1: squads[1].map((id) => CHARACTERS[id].stats) });
  // Retries go straight on: the waits between them are the network's business, not the test's.
  const game = new OnlineGame(match, seat, room, server.channel(seat), async () => {});
  const device: Device = { seat, match, game, replays: 0 };
  const replay = match.replay.bind(match);
  jest.spyOn(match, 'replay').mockImplementation((released) => {
    device.replays += 1;
    replay(released);
  });
  device.unwatch = server.watch((r, moves) => {
    game.setRoom(r);
    game.setMoves(moves);
  });
  return device;
}

/**
 * Plays the match out on both devices frame by frame, the computer deciding each throw on the device whose turn it is,
 * as a person would there; the other device only follows. Every write is read back by both before the next frame.
 */
async function playOut(server: FakeServer, devices: Device[], seed: number, onFrame: (d: Device[]) => void = () => {}) {
  const random = seeded(seed);
  for (let frame = 0; frame < 400_000; frame++) {
    let wrote = false;
    for (const d of devices) {
      const { match, game } = d;
      const before = game.version;
      if (match.phase === 'flying' && match.world.step(DT)) game.settled();
      if (game.myTurn) {
        if (match.phase === 'aiming') {
          const { aim } = planThrow(match, undefined, random);
          match.world.standAt(aim.x);
          game.throw(aim);
        } else if (match.phase === 'placing') {
          game.place(planPenaltyPlacement(match.king, random));
        } else if (match.phase === 'settled') {
          match.nextThrow();
        }
      }
      // The hand-over pause is over: both devices move on to the next turn by themselves.
      if (match.phase === 'turnOver' && !game.replaying) match.nextTurn();
      wrote ||= game.version !== before;
    }
    if (wrote) {
      await Promise.all(devices.map((d) => d.game.flushed()));
      server.deliver();
    }
    onFrame(devices);
    if (server.room.status === 'finished' && devices.every((d) => d.match.phase === 'over')) return;
  }
  throw new Error('the match never ended');
}

const throwsBy = (server: FakeServer, seat: Seat) =>
  [...server.moves.values()].filter((m) => m.by === seat && m.params.kind !== 'place').length;

describe('an online match between two devices', () => {
  test.each([1, 2])('plays out turn by turn to the same result on both (seed %i)', async (seed) => {
    const server = new FakeServer(startedRoom());
    const devices = [enter(server, 'host', seed * 100), enter(server, 'guest', seed * 100 + 50)];
    const [host, guest] = devices;
    let bothActed = 0;
    await playOut(server, devices, seed, (ds) => {
      if (ds.every((d) => d.game.myTurn)) bothActed += 1;
    });

    expect(server.refused).toEqual([]);
    // Only ever one side could act.
    expect(bothActed).toBe(0);
    // Every throw of each side was thrown again on the other's device, to be seen there.
    expect(guest.replays).toBe(throwsBy(server, 'host'));
    expect(host.replays).toBe(throwsBy(server, 'guest'));
    expect(host.replays).toBeGreaterThan(0);
    // Both stand on the same board in the end, and the room says who won.
    expect(guest.match.rules).toEqual(host.match.rules);
    const winner = host.match.rules.winner!;
    expect(winner).not.toBeNull();
    const room: Room = server.room;
    expect(room.result).toEqual({ winner: winner.team === null ? null : seatOfTeam(room.first, winner.team as Team) });
    expect(room.turn).toBeNull();
    expect(room.board!.seq).toBe(room.lastMoveSeq);
  }, 120_000);

  test('takes no throw or placement from the side whose turn it is not', async () => {
    const server = new FakeServer(startedRoom());
    const host = enter(server, 'host', 1);
    const guest = enter(server, 'guest', 2);
    server.deliver();
    expect(host.game.myTurn).toBe(true);
    expect(guest.game.myTurn).toBe(false);
    guest.game.throw({ x: 0, yaw: 0, pitch: 0.6, power: 0.6 });
    guest.game.place({ x: 0, z: -2 });
    await guest.game.flushed();
    expect(guest.match.phase).toBe('aiming');
    expect(server.moves.size).toBe(0);
  });

  test('shows the other side its throw as soon as it leaves the hand, and puts the thrower\'s board over once it lands', async () => {
    const server = new FakeServer(startedRoom());
    const host = enter(server, 'host', 1);
    const guest = enter(server, 'guest', 2);
    host.game.throw({ x: 0.5, yaw: 0, pitch: 0.6, power: 0.65 });
    await host.game.flushed();
    server.deliver();
    expect(guest.match.phase).toBe('flying');
    expect(guest.game.replaying).toBe(true);

    while (host.match.phase === 'flying') if (host.match.world.step(DT)) host.game.settled();
    await host.game.flushed();
    server.deliver();
    // The board is in, but the replay is still in the air: it lands first.
    expect(guest.game.replaying).toBe(true);
    while (guest.match.phase === 'flying') if (guest.match.world.step(DT)) guest.game.settled();
    expect(guest.game.replaying).toBe(false);
    expect(guest.match.snapshot()).toEqual(host.match.snapshot());
  });

  test('the defenders stand a penalty kubb on their own device, and the thrower carries on from there', async () => {
    const server = new FakeServer({ ...startedRoom(), turn: 'guest' });
    const devices = [enter(server, 'host', 1), enter(server, 'guest', 2)];
    const [host, guest] = devices;
    // The guest (後手, team 1) has b0 to throw into the host's half.
    const rules = { ...newMatch(), turn: 1 as const, turnNumber: 2, batonsLeft: 4, inkast: ['b0'] };
    rules.kubbs = { ...rules.kubbs, b0: { half: 0, role: 'field' } };
    for (const d of devices) d.match.load({ rules, moved: {}, off: ['b0'] });
    const wide = { x: 0, yaw: 1.2, pitch: 0.6, power: 0.8 };
    async function out() {
      guest.game.throw(wide);
      while (guest.match.phase === 'flying') if (guest.match.world.step(DT)) guest.game.settled();
      await guest.game.flushed();
      server.deliver();
      while (host.match.phase === 'flying') if (host.match.world.step(DT)) host.game.settled();
    }
    await out();
    expect(guest.match.inkastTry).toBe(2);
    await out();
    expect(guest.match.phase).toBe('placing');
    expect(host.match.phase).toBe('placing');
    // The host places it: the guest waits.
    expect(server.room.turn).toBe('host');
    expect(host.game.myTurn).toBe(true);
    expect(guest.game.myTurn).toBe(false);

    host.game.place({ x: 0.5, z: -2 });
    await host.game.flushed();
    server.deliver();
    expect(server.refused).toEqual([]);
    expect(server.room.turn).toBe('guest');
    expect(guest.match.snapshot()).toEqual(host.match.snapshot());
    expect(guest.match.phase).toBe('aiming');
    expect(guest.match.throwing).toBe('baton');
    expect(guest.game.myTurn).toBe(true);
    // Nothing was thrown again for the placement.
    expect(host.replays).toBe(2);
  });

  test('a device that comes back carries on from the room\'s board', async () => {
    const server = new FakeServer(startedRoom());
    const host = enter(server, 'host', 1);
    enter(server, 'guest', 2);
    host.game.throw({ x: 0.5, yaw: 0, pitch: 0.6, power: 0.65 });
    while (host.match.phase === 'flying') if (host.match.world.step(DT)) host.game.settled();
    await host.game.flushed();
    server.deliver();

    // The guest reloads: a fresh match, from the room as it is now.
    const back = enter(server, 'guest', 3);
    server.deliver();
    expect(back.match.snapshot()).toEqual(host.match.snapshot());
    expect(back.replays).toBe(0);
  });

  /** The host throws and the guest's device starts showing it; the host's page goes before the throw lands. */
  async function hostGoesMidThrow(server: FakeServer) {
    const host = enter(server, 'host', 1);
    const guest = enter(server, 'guest', 2);
    const before = host.match.snapshot();
    host.game.throw({ x: 0.5, yaw: 0, pitch: 0.6, power: 0.65 });
    await host.game.flushed();
    server.deliver();
    expect(guest.game.replaying).toBe(true);
    host.game.stop();
    host.unwatch!();
    return { guest, before };
  }

  test('a thrower that reloads mid-throw undoes the throw, and both carry on from the board before it', async () => {
    const server = new FakeServer(startedRoom());
    const { guest, before } = await hostGoesMidThrow(server);
    while (!guest.match.world.step(DT));
    guest.game.settled();
    // The guest's replay has landed; it waits on a result that never comes from the page that went.
    expect(guest.game.replaying).toBe(true);

    const back = enter(server, 'host', 3);
    server.deliver();
    await back.game.flushed();
    server.deliver();
    expect(server.refused).toEqual([]);
    // The move is settled with the board from before it: the turn is still the host's, the baton not spent.
    expect(server.room).toMatchObject({ lastMoveSeq: 1, turn: 'host', board: { seq: 1 } });
    expect(back.match.snapshot()).toEqual(before);
    expect(guest.match.snapshot()).toEqual(before);
    expect(guest.game.replaying).toBe(false);
    expect(back.game.myTurn).toBe(true);
    expect(guest.game.myTurn).toBe(false);

    // And the match goes on to its end from there.
    await playOut(server, [back, guest], 3);
    expect(guest.match.rules).toEqual(back.match.rules);
    expect(server.refused).toEqual([]);
  }, 120_000);

  test('a write that drops is tried again, and the match goes on as if nothing happened', async () => {
    const server = new FakeServer(startedRoom());
    const host = enter(server, 'host', 1);
    const guest = enter(server, 'guest', 2);
    server.drops = 2;
    host.game.throw({ x: 0.5, yaw: 0, pitch: 0.6, power: 0.65 });
    await host.game.flushed();
    expect(server.moves.size).toBe(1);
    expect(host.game.failed).toBe(false);
    while (host.match.phase === 'flying') if (host.match.world.step(DT)) host.game.settled();
    await host.game.flushed();
    server.deliver();
    while (guest.match.phase === 'flying') if (guest.match.world.step(DT)) guest.game.settled();
    expect(guest.match.snapshot()).toEqual(host.match.snapshot());
  });

  test('a throw that never gets out is taken back, and the thrower stands where the other device does', async () => {
    const server = new FakeServer(startedRoom());
    const host = enter(server, 'host', 1);
    const guest = enter(server, 'guest', 2);
    const before = host.match.snapshot();
    server.drops = WRITE_TRIES;
    host.game.throw({ x: 0.5, yaw: 0, pitch: 0.6, power: 0.65 });
    // Still in the air when it gives up: the throw is dropped where it is, and the settle that would follow never goes.
    await host.game.flushed();
    expect(server.moves.size).toBe(0);
    expect(host.match.phase).toBe('aiming');
    expect(host.match.snapshot()).toEqual(before);
    expect(host.game.failed).toBe(false);
    expect(host.game.myTurn).toBe(true);
    server.deliver();
    expect(guest.match.snapshot()).toEqual(before);
  });

  test('a result whose answer is lost is written again from the room, never twice', async () => {
    const server = new FakeServer(startedRoom());
    const host = enter(server, 'host', 1);
    const guest = enter(server, 'guest', 2);
    host.game.throw({ x: 0.5, yaw: 0, pitch: 0.6, power: 0.65 });
    await host.game.flushed();
    server.deliver();
    while (host.match.phase === 'flying') if (host.match.world.step(DT)) host.game.settled();
    const landed = host.match.snapshot();
    // The settle lands, but the host hears it failed: its retries are refused (written already), and it goes back to
    // the room as it last read it, where its throw has no result yet; reading the room again puts the landed board back.
    server.lostAnswers = 1;
    await host.game.flushed();
    server.deliver();
    await host.game.flushed();
    expect(server.room.board!.match).toEqual(landed);
    expect(host.match.snapshot()).toEqual(landed);
    while (guest.match.phase === 'flying') if (guest.match.world.step(DT)) guest.game.settled();
    expect(guest.match.snapshot()).toEqual(landed);
    expect(host.game.failed).toBe(false);
  });

  test('a rematch in the same room plays a fresh match, numbered on from the last', async () => {
    const server = new FakeServer(startedRoom());
    const first = [enter(server, 'host', 10), enter(server, 'guest', 20)];
    await playOut(server, first, 5);
    // The finished match leaves the screen on both devices.
    for (const d of first) {
      d.game.stop();
      d.unwatch!();
    }
    const last = server.room.lastMoveSeq;
    server.change((r) => withRematch(r, 'guest', true));
    // The rematch's coin is pinned to 裏 here, so the guest throws first in the new match.
    server.change((r) => withRematch(r, 'host', true, () => 0.9));
    expect(server.room).toMatchObject({ status: 'teamSelect', first: 'guest', since: last, board: null, result: null });
    server.change((r) => withReady(r, 'host', true));
    server.change((r) => withReady(r, 'guest', true));
    expect(server.room).toMatchObject({ status: 'playing', turn: 'guest' });

    // Both devices enter the new match as the screen does: from the opening, the old moves left behind.
    const devices = [enter(server, 'host', 30), enter(server, 'guest', 40)];
    server.deliver();
    expect(devices.every((d) => d.match.phase === 'aiming' && d.match.rules.turnNumber === 1)).toBe(true);
    expect(devices[1].game.myTurn).toBe(true);
    expect(devices[0].game.myTurn).toBe(false);
    await playOut(server, devices, 6);
    expect(server.refused).toEqual([]);
    expect(devices[0].match.rules).toEqual(devices[1].match.rules);
    expect(server.room.lastMoveSeq).toBeGreaterThan(last);
  }, 120_000);

  test('a second tab of the same player waits on the first tab\'s throw rather than undoing it', async () => {
    const server = new FakeServer(startedRoom());
    const tab = enter(server, 'host', 1);
    const other = enter(server, 'host', 2);
    enter(server, 'guest', 3);
    tab.game.throw({ x: 0.5, yaw: 0, pitch: 0.6, power: 0.65 });
    await tab.game.flushed();
    server.deliver();
    await other.game.flushed();
    expect(server.room.board).toBeNull();
    while (tab.match.phase === 'flying') if (tab.match.world.step(DT)) tab.game.settled();
    await tab.game.flushed();
    server.deliver();
    expect(server.refused).toEqual([]);
    expect(other.match.snapshot()).toEqual(tab.match.snapshot());
  });
});
