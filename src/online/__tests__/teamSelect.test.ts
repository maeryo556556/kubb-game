import { describe, expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CHARACTER_IDS, SQUAD_SIZE, Squad } from '../../game/characters';
import { Room, abandoned, newRoom, withGuest } from '../room';
import { RoomCode } from '../roomCode';
import { bothReady, parseSquad, sideState, started, withHeartbeat, withReady, withSquad } from '../teamSelect';

const CODE = 'ABC234' as RoomCode;
const T0 = 1_800_000_000_000;
const A: Squad = ['papa', 'mama', 'kid', 'viking', 'lumberjack', 'robot'];
const B: Squad = ['witch', 'chef', 'rabbit', 'slugger', 'angel', 'macho'];

// The coin is pinned to 表 (the host first); the toss itself is tested in room.test.ts. Unpinned, the
// started-match assertions below failed whenever the toss came up 裏.
const waiting = () => newRoom(CODE, 'host-uid', T0, () => 0);
const joined = () => withGuest(waiting(), 'guest-uid', T0 + 1000);
/** Applies steps that must each be allowed. */
function after(room: Room, ...steps: ((r: Room) => Room | null)[]): Room {
  return steps.reduce((r, step) => {
    const next = step(r);
    if (!next) throw new Error('step refused');
    return next;
  }, room);
}
const bothPicked = () => after(joined(), (r) => withSquad(r, 'host', A), (r) => withSquad(r, 'guest', B));

describe('a squad', () => {
  test('is SQUAD_SIZE known characters, none twice', () => {
    expect(parseSquad(A)).toEqual(A);
    expect(parseSquad(A.slice(0, 5))).toBeNull();
    expect(parseSquad([...A, 'ninja'])).toBeNull();
    expect(parseSquad([...A.slice(0, 5), 'papa'])).toBeNull();
    expect(parseSquad([...A.slice(0, 5), 'ghost'])).toBeNull();
    expect(parseSquad([...A.slice(0, 5), 3])).toBeNull();
    expect(parseSquad(null)).toBeNull();
    expect(parseSquad('papa')).toBeNull();
  });

  test('may share characters with the other side', () => {
    const room = after(joined(), (r) => withSquad(r, 'host', A), (r) => withSquad(r, 'guest', A));
    expect(sideState(room, 'guest')).toBe('picked');
  });
});

describe('each side', () => {
  test('is absent before the guest joins, then picking', () => {
    expect(sideState(waiting(), 'guest')).toBe('absent');
    expect(sideState(waiting(), 'host')).toBe('picking');
    expect(sideState(joined(), 'guest')).toBe('picking');
  });

  test('goes picking → picked → ready, and only its own half changes', () => {
    const picked = after(joined(), (r) => withSquad(r, 'host', A));
    expect(sideState(picked, 'host')).toBe('picked');
    expect(sideState(picked, 'guest')).toBe('picking');
    expect(picked.teams.guest).toBeNull();
    const ready = after(picked, (r) => withReady(r, 'host', true));
    expect(sideState(ready, 'host')).toBe('ready');
    expect(ready.ready.guest).toBe(false);
    expect(ready.status).toBe('teamSelect');
  });

  test('cannot go ready without a full squad', () => {
    expect(withReady(joined(), 'guest', true)).toBeNull();
  });

  test('changing the squad clears ready', () => {
    const ready = after(joined(), (r) => withSquad(r, 'host', A), (r) => withReady(r, 'host', true));
    const changed = after(ready, (r) => withSquad(r, 'host', B));
    expect(sideState(changed, 'host')).toBe('picked');
    const editing = after(ready, (r) => withSquad(r, 'host', null));
    expect(sideState(editing, 'host')).toBe('picking');
    expect(editing.ready.host).toBe(false);
  });

  test('can take ready back', () => {
    const room = after(bothPicked(), (r) => withReady(r, 'guest', true), (r) => withReady(r, 'guest', false));
    expect(sideState(room, 'guest')).toBe('picked');
  });

  test('refuses a squad that is not a full one', () => {
    expect(withSquad(joined(), 'host', A.slice(0, 3))).toBeNull();
  });

  test('every write goes up the version by one', () => {
    const room = joined();
    expect(withSquad(room, 'host', A)!.version).toBe(room.version + 1);
    expect(withReady(withSquad(room, 'host', A)!, 'host', true)!.version).toBe(room.version + 2);
    expect(withHeartbeat(room, 'guest', T0 + 5)!.version).toBe(room.version + 1);
  });

  test('a ready write that changes nothing is not made', () => {
    expect(withReady(bothPicked(), 'host', false)).toBeNull();
  });
});

describe('starting the match', () => {
  test('the second ready starts it in the same write, whoever is second', () => {
    for (const [first, second] of [
      ['host', 'guest'],
      ['guest', 'host'],
    ] as const) {
      const one = after(bothPicked(), (r) => withReady(r, first, true));
      expect(one.status).toBe('teamSelect');
      expect(one.turn).toBeNull();
      const two = after(one, (r) => withReady(r, second, true));
      expect(two.status).toBe('playing');
      expect(two.turn).toBe(two.first);
      expect(two.version).toBe(one.version + 1);
      expect(two.teams).toEqual({ host: A, guest: B });
    }
  });

  test('needs both ready', () => {
    expect(bothReady(bothPicked())).toBe(false);
    expect(started(bothPicked())).toBeNull();
    expect(started(after(bothPicked(), (r) => withReady(r, 'host', true)))).toBeNull();
  });

  test('a room left with both ready but not started is started', () => {
    const stuck: Room = { ...bothPicked(), ready: { host: true, guest: true } };
    expect(bothReady(stuck)).toBe(true);
    expect(started(stuck)).toMatchObject({ status: 'playing', turn: stuck.first, version: stuck.version + 1 });
  });

  test('squads and ready are locked once it starts', () => {
    const playing = after(bothPicked(), (r) => withReady(r, 'host', true), (r) => withReady(r, 'guest', true));
    expect(withSquad(playing, 'host', B)).toBeNull();
    expect(withReady(playing, 'host', false)).toBeNull();
    expect(started(playing)).toBeNull();
  });
});

describe('a room someone left', () => {
  test('takes no squad, ready or heartbeat', () => {
    const left = abandoned(bothPicked());
    expect(withSquad(left, 'host', B)).toBeNull();
    expect(withReady(left, 'host', true)).toBeNull();
    expect(withHeartbeat(left, 'host', T0)).toBeNull();
  });
});

describe('firestore.rules', () => {
  const rules = readFileSync(join(__dirname, '..', '..', '..', 'firestore.rules'), 'utf8');

  test('knows the same roster and squad size as the game', () => {
    const body = rules.match(/function validSquad\(s\) \{([\s\S]*?)\n {4}\}/)?.[1] ?? '';
    const listed = body.match(/hasOnly\(\[([^\]]*)\]\)/)?.[1].match(/'([^']+)'/g)?.map((s) => s.slice(1, -1));
    expect(listed).toEqual([...CHARACTER_IDS]);
    const sizes = [...body.matchAll(/size\(\) == (\d+)/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(0);
    for (const n of sizes) expect(n).toBe(SQUAD_SIZE);
  });
});
