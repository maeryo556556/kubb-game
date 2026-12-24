import { describe, expect, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { BATONS_PER_TURN, INITIAL_AIM, PLAYER_BASELINE_Z, PLAYER_SPREAD } from '../court';
import { planThrow } from '../cpu';
import { Match } from '../Match';
import { countIn } from '../rules';
import { INTRO_MOVE_MS, LESSONS, Lesson, anchorPoint, introAt, introDuration, lessonSpread, practiceMatch, progress, throwSpreads } from '../tutorial';
import { runToRest, seeded } from './headless';

const lesson = (title: string): Lesson => {
  const found = LESSONS.find((l) => l.title === title);
  if (!found) throw new Error(`no lesson ${title}`);
  return found;
};

function start(l: Lesson): Match {
  const m = practiceMatch();
  m.load(l.position());
  return m;
}

const tip = (m: Match, id: string) =>
  m.world.piece(id).body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);

/** Throws and settles without the physics; `effect` says what the throw did to the field. */
function throwWith(m: Match, effect: () => void = () => {}): void {
  m.throw(INITIAL_AIM);
  effect();
  m.settle();
}

describe('each lesson', () => {
  test.each(LESSONS.map((l) => [l.title, l] as const))('%s starts with the player to aim, not yet cleared', (_, l) => {
    const m = start(l);
    expect(m.rules.turn).toBe(0);
    expect(m.phase).toBe('aiming');
    expect(progress(l, m)).toEqual({ kind: 'playing' });
  });
});

describe('the first lessons are easy (issue #241)', () => {
  test('each says only its goal, in a few words with no sentence (issue #314)', () => {
    for (const l of LESSONS) {
      expect(l.goal.length).toBeLessThanOrEqual(12);
      expect(l.goal).not.toMatch(/[。、（）]/);
      expect(Object.keys(l)).not.toContain('line');
    }
  });

  test('the first lesson is one kubb alone on a courtless plaza', () => {
    const l = LESSONS[0];
    const m = start(l);
    for (const [id, at] of Object.entries({ b2: { x: 0, z: -0.6 } })) {
      expect(m.world.positionOf(id)).toEqual(at);
      expect(at.z).toBeLessThan(0);
      expect(at.z).toBeGreaterThan(-1);
      expect(Math.hypot(at.x, at.z)).toBeGreaterThan(0.5);
    }
    expect(l.columns).toBe(false); expect(l.courtless).toBe(true); expect(l.position().off).toHaveLength(10);
  });

  test('the first two lessons throw with less spread, and none with more than a match', () => {
    expect(lessonSpread(LESSONS[0], PLAYER_SPREAD).yaw).toBeLessThan(PLAYER_SPREAD.yaw / 2);
    expect(LESSONS[1].spread).toBeLessThan(1);
    for (const l of LESSONS) expect(l.spread).toBeLessThanOrEqual(1);
    expect(lessonSpread(LESSONS[0], PLAYER_SPREAD)).toEqual({
      yaw: PLAYER_SPREAD.yaw * 0.3,
      power: PLAYER_SPREAD.power * 0.3,
      pitch: PLAYER_SPREAD.pitch * 0.3,
    });
  });

  test('a lesson previews at the full spread but throws with its own share; a match does both alike', () => {
    const inLesson = throwSpreads(LESSONS[0], PLAYER_SPREAD);
    // The band drawn while aiming is the wide one a match shows...
    expect(inLesson.preview).toEqual(PLAYER_SPREAD);
    // ...while the baton itself strays by only the lesson's share.
    expect(inLesson.scatter).toEqual(lessonSpread(LESSONS[0], PLAYER_SPREAD));
    expect(inLesson.scatter.yaw).toBeLessThan(inLesson.preview.yaw);
    const inMatch = throwSpreads(null, PLAYER_SPREAD);
    expect(inMatch.preview).toEqual(PLAYER_SPREAD);
    expect(inMatch.scatter).toEqual(PLAYER_SPREAD);
  });

  // A throw aimed at a kubb, scattered with the lesson's spread, fells one at the first try nearly every time.
  test('the first throw of the first lesson almost always fells a kubb', () => {
    const l = LESSONS[0];
    const random = seeded(3);
    const m = new Match();
    let felled = 0;
    const tries = 10;
    for (let i = 0; i < tries; i++) {
      m.load(l.position());
      const aim = planThrow(m, lessonSpread(l, PLAYER_SPREAD), random).aim;
      m.world.standAt(aim.x);
      m.throw(aim);
      runToRest(m);
      if (progress(l, m).kind === 'cleared') felled++;
    }
    expect(felled).toBeGreaterThanOrEqual(8);
  }, 60_000);
});

describe('the practice never runs out of batons (issue #298)', () => {
  test('missing with every baton of a turn hands them all back, and the lesson goes on', () => {
    const l = lesson('Kubbってどんなゲーム？');
    const m = start(l);
    for (let i = 0; i < BATONS_PER_TURN * 2; i++) {
      if (m.phase === 'settled') m.nextThrow();
      throwWith(m);
      expect(m.phase).toBe('settled');
      expect(progress(l, m)).toEqual({ kind: 'playing' });
    }
    expect(m.rules.turn).toBe(0);
    m.nextThrow();
    throwWith(m, () => tip(m, 'b2'));
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('a match keeps its turn of batons: the last one ends the turn', () => {
    const m = new Match();
    m.load(lesson('奥の列を狙おう').position());
    for (let i = 0; i < BATONS_PER_TURN; i++) {
      if (m.phase === 'settled') m.nextThrow();
      throwWith(m);
    }
    expect(m.rules.batonsLeft).toBe(0);
    expect(m.phase).toBe('turnOver');
  });
});

describe('judging', () => {
  test('Kubbってどんなゲーム？ clears on a felled kubb', () => {
    const l = lesson('Kubbってどんなゲーム？');
    const m = start(l);
    throwWith(m);
    expect(progress(l, m)).toEqual({ kind: 'playing' });
    m.nextThrow();
    throwWith(m, () => tip(m, 'b2'));
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('felling the king with kubbs standing fails even a lesson whose goal it reached', () => {
    const l = lesson('奥の列を狙おう');
    const m = start(l);
    throwWith(m, () => {
      tip(m, 'b1');
      tip(m, 'king');
    });
    expect(progress(l, m).kind).toBe('failed');
  });

  test('インカスト holds two kubbs off the field, and clears once both are in', () => {
    const l = lesson('インカスト');
    const m = start(l);
    expect(m.throwing).toBe('inkast');
    expect(m.rules.inkast).toEqual(['a0', 'a1']);
    expect(m.world.projectile).toBe(m.world.piece('a0').body);
    for (const id of ['a0', 'a1']) {
      throwWith(m, () => m.world.piece(id).body.position.set(1, 0.075, -1.5));
    }
    expect(m.rules.inkast).toEqual([]);
    expect(countIn(m.rules, 1)).toEqual({ base: 5, field: 2 });
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('インカスト: a kubb thrown out is thrown again, however often, and the lesson goes on (issue #313)', () => {
    const l = lesson('インカスト');
    const m = start(l);
    for (let miss = 0; miss < 3; miss++) {
      throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
      expect(m.phase).toBe('aiming');
      expect(m.throwing).toBe('inkast');
      expect(m.rules.inkast).toEqual(['a0', 'a1']);
      expect(m.inkastPlacements).toBe(0);
      expect(progress(l, m)).toEqual({ kind: 'playing' });
    }
    for (const id of ['a0', 'a1']) {
      throwWith(m, () => m.world.piece(id).body.position.set(1, 0.075, -1.5));
    }
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('a match keeps its inkast rule: a kubb out twice is placed as a penalty kubb', () => {
    const m = new Match();
    m.load(lesson('インカスト').position());
    throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
    expect(m.phase).toBe('aiming');
    throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
    expect(m.phase).toBe('placing');
    expect(m.inkastPlacements).toBe(1);
  });

  test('フィールドクッブから倒す throws from the baseline; a base kubb felled first is stood back up', () => {
    const l = lesson('フィールドクッブから倒す');
    const m = start(l);
    // No advantage line in the lesson: one concept at a time, the field-before-base order.
    expect(m.world.throwLine).toBeCloseTo(PLAYER_BASELINE_Z);
    expect(m.world.positionOf('a2')).toEqual({ x: 1.2, z: -1.6 });

    throwWith(m, () => tip(m, 'b0'));
    expect(m.rules.down).toEqual([]);
    expect(m.world.knockedKubbs()).toEqual([]);
    expect(progress(l, m)).toEqual({ kind: 'playing' });

    m.nextThrow();
    throwWith(m, () => tip(m, 'a2'));
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('キングを倒して勝つ starts with the opponent half cleared, and clears on a legal king', () => {
    const l = lesson('キングを倒して勝つ');
    const m = start(l);
    expect(countIn(m.rules, 1)).toEqual({ base: 0, field: 0 });
    throwWith(m, () => tip(m, 'king'));
    expect(m.rules.winner).toEqual({ team: 0, by: 'king' });
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('loading a lesson again starts it over', () => {
    const l = lesson('インカスト');
    const m = start(l);
    throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
    throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
    m.load(l.position());
    expect(m.inkastPlacements).toBe(0);
    expect(m.rules.inkast).toEqual(['a0', 'a1']);
    expect(progress(l, m)).toEqual({ kind: 'playing' });
  });
});

// Every lesson can be cleared on the real physics: the CPU's throws, with its usual spread, get
// through each within a few tries.
test.each(LESSONS.map((l) => [l.title, l] as const))('%s can be cleared on the real physics', (_, l) => {
  const random = seeded(7);
  const m = practiceMatch();
  for (let tries = 0; tries < 5; tries++) {
    m.load(l.position());
    while (progress(l, m).kind === 'playing') {
      if (m.phase === 'settled') m.nextThrow();
      const aim = planThrow(m, undefined, random).aim;
      m.world.standAt(aim.x);
      m.throw(aim);
      runToRest(m);
    }
    if (progress(l, m).kind === 'cleared') return;
  }
  throw new Error(`${l.title} not cleared in 5 tries`);
}, 60_000);

describe('names are pointed at, not explained (issue #314)', () => {
  const named = LESSONS.flatMap((l) => l.names.map((c) => c.name));

  test('the things a player must know by name are each named by a bubble', () => {
    for (const name of ['クッブ', 'カストピンナ', 'フィールドクッブ', 'ベースクッブ', 'キング']) expect(named).toContain(name);
  });

  test.each(LESSONS.map((l) => [l.title, l] as const))('%s: each name points at something on the field', (_, l) => {
    const m = start(l);
    for (const c of l.names) {
      const at = anchorPoint(m.world, c.at);
      expect(at).not.toBeNull();
      expect(at!.y).toBeGreaterThanOrEqual(0);
    }
  });

  test('a name points at what it names: the kubb, the baton in hand, the king', () => {
    const first = start(LESSONS[0]);
    const kubb = anchorPoint(first.world, 'b2')!;
    expect({ x: kubb.x, z: kubb.z }).toEqual(first.world.positionOf('b2'));
    const held = anchorPoint(first.world, 'held')!;
    expect(held.x).toBeCloseTo(first.world.baton.position.x);
    expect(held.z).toBeCloseTo(first.world.baton.position.z);
    const last = start(lesson('キングを倒して勝つ'));
    const king = anchorPoint(last.world, 'king')!;
    expect({ x: king.x, z: king.z }).toEqual(last.world.positionOf('king'));
  });

  test('a piece out of play is not pointed at', () => {
    const m = start(LESSONS[0]);
    expect(anchorPoint(m.world, 'king')).toBeNull();
  });

  test('the first lessons show the move they are played with; the rest leave it to the player', () => {
    expect(LESSONS[0].gesture).toBe('pull');
    expect(LESSONS[1].gesture).toBe('slide');
    for (const l of LESSONS.slice(2)) expect(l.gesture).toBeUndefined();
  });
});

describe('opening close-ups (A′)', () => {
  test('every lesson opens by showing what it uses, name and role together', () => {
    for (const l of LESSONS) {
      expect(l.shots.length).toBeGreaterThanOrEqual(2);
      const m = start(l);
      for (const shot of l.shots) {
        expect(shot.name.length).toBeGreaterThan(0);
        expect(shot.role.length).toBeGreaterThan(0);
        expect(shot.role.length).toBeLessThanOrEqual(10);
        expect(anchorPoint(m.world, shot.at)).not.toBeNull();
        expect(shot.dist).toBeGreaterThan(0);
      }
    }
    // The king is warned about before it may be felled, and only there.
    const warned = LESSONS.flatMap((l) => l.shots.filter((shot) => shot.warn).map((shot) => shot.name));
    expect(warned).toEqual(['キング']);
    expect(LESSONS[1].goal).toBe('奥のクッブを倒す');
  });

  test('the timeline goes, stays, goes on, and comes back', () => {
    const shots = LESSONS[0].shots;
    expect(introAt(shots, 0)).toMatchObject({ index: 0, phase: 'move' });
    expect(introAt(shots, INTRO_MOVE_MS)).toMatchObject({ index: 0, phase: 'hold' });
    const second = INTRO_MOVE_MS + shots[0].holdMs;
    expect(introAt(shots, second)).toMatchObject({ index: 1, phase: 'move' });
    expect(introAt(shots, introDuration(shots) - 1)).toMatchObject({ shot: null, phase: 'return' });
    expect(introAt(shots, introDuration(shots))).toBeNull();
    // All five intros together stay near the promised dozen seconds, and each is skippable anyway.
    const total = LESSONS.reduce((sum, l) => sum + introDuration(l.shots), 0);
    expect(total).toBeLessThan(16_000);
  });
});
