import { describe, expect, jest, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import {
  Aim,
  BATONS_PER_TURN,
  BATON,
  COURT,
  INITIAL_AIM,
  PIECES,
  PLAYER_BASELINE_Z,
  TARGET_BASELINE_SPOTS,
  handSpot,
} from '../court';
import { Match } from '../Match';
import { PENALTY_CLEARANCE, other } from '../rules';
import { Rating, STANDARD_STATS, Stats } from '../stats';

/** Lays a piece on its side, so the world reports it as knocked down. */
function tip(match: Match, id: string): void {
  match.world.piece(id).body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
}

/** Moves a piece, upright, to `x`, `z` in the frame of the team to throw. */
function moveTo(match: Match, id: string, x: number, z: number): void {
  match.world.piece(id).body.position.set(x, 0.075, z);
}

/**
 * Throws, lets `effect` say what the throw did to the field, and settles without stepping the physics:
 * the state machine is tested on its own, against a field set up by hand.
 */
function throwWith(match: Match, effect: () => void = () => {}, aim: Aim = INITIAL_AIM): void {
  match.throw(aim);
  expect(match.phase).toBe('flying');
  effect();
  match.settle();
}

/** Throws the rest of the turn's batons without felling anything. */
function missOut(match: Match): void {
  while (match.phase === 'aiming' || match.phase === 'settled') {
    if (match.phase === 'settled') match.nextThrow();
    throwWith(match);
  }
}

describe('a turn of batons', () => {
  test('starts aiming a baton from the baseline', () => {
    const m = new Match();
    expect(m.phase).toBe('aiming');
    expect(m.throwing).toBe('baton');
    expect(m.thrower).toBe(0);
    expect(m.world.throwLine).toBe(PLAYER_BASELINE_Z);
    expect(m.world.projectile).toBe(m.world.baton);
  });

  test('aiming → flying → settled → aiming, one member per baton, then turnOver after the turn\'s batons', () => {
    const m = new Match();
    // Turn 3, the first full turn of 6 after the 2-4 opening.
    for (let t = 0; t < 2; t++) {
      missOut(m);
      m.nextTurn();
    }
    expect(m.rules.turnNumber).toBe(3);
    expect(m.batonsThisTurn).toBe(BATONS_PER_TURN);
    for (let i = 0; i < BATONS_PER_TURN; i++) {
      expect(m.phase).toBe('aiming');
      expect(m.thrower).toBe(i);
      m.throw(INITIAL_AIM);
      expect(m.phase).toBe('flying');
      expect(m.thrower).toBe(i);
      m.settle();
      expect(m.thrower).toBe(i);
      expect(m.rules.batonsLeft).toBe(BATONS_PER_TURN - 1 - i);
      if (i < BATONS_PER_TURN - 1) {
        expect(m.phase).toBe('settled');
        m.nextThrow();
      }
    }
    expect(m.phase).toBe('turnOver');
  });

  test('2-4-6 (issue #169): 先手 throws 2 on turn 1, 後手 4 on turn 2, then 6 a turn, members one baton each in order', () => {
    const m = new Match();
    const turns: { turn: number; total: number; throwers: number[] }[] = [];
    for (let t = 0; t < 4; t++) {
      const total = m.batonsThisTurn;
      const throwers: number[] = [];
      while (m.phase === 'aiming' || m.phase === 'settled') {
        if (m.phase === 'settled') m.nextThrow();
        throwers.push(m.thrower);
        throwWith(m);
      }
      expect(m.phase).toBe('turnOver');
      expect(m.rules.batonsLeft).toBe(0);
      turns.push({ turn: m.rules.turn, total, throwers });
      m.nextTurn();
    }
    expect(turns).toEqual([
      { turn: 0, total: 2, throwers: [0, 1] },
      { turn: 1, total: 4, throwers: [0, 1, 2, 3] },
      { turn: 0, total: 6, throwers: [0, 1, 2, 3, 4, 5] },
      { turn: 1, total: 6, throwers: [0, 1, 2, 3, 4, 5] },
    ]);
  });

  test('restart goes back to the 2-baton opening turn', () => {
    const m = new Match();
    for (let t = 0; t < 2; t++) {
      missOut(m);
      m.nextTurn();
    }
    expect(m.rules.batonsLeft).toBe(BATONS_PER_TURN);
    m.restart();
    expect(m.rules.turnNumber).toBe(1);
    expect(m.batonsThisTurn).toBe(2);
    expect(m.rules.batonsLeft).toBe(2);
  });

  test('ignores calls out of order', () => {
    const m = new Match();
    m.settle();
    m.nextThrow();
    m.nextTurn();
    expect(m.phase).toBe('aiming');
    m.throw(INITIAL_AIM);
    m.throw(INITIAL_AIM);
    expect(m.rules.batonsLeft).toBe(2);
    m.nextThrow();
    expect(m.phase).toBe('flying');
  });

  test('notifies subscribers and bumps the version on every change', () => {
    const m = new Match();
    const listener = jest.fn();
    const unsubscribe = m.subscribe(listener);
    const v = m.version;
    throwWith(m);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(m.version).toBe(v + 2);
    unsubscribe();
    m.nextThrow();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  test('a felled opponent kubb counts and is reported as a hit', () => {
    const m = new Match();
    throwWith(m, () => tip(m, 'b1'));
    expect(m.rules.down).toEqual(['b1']);
    expect(m.hit).toEqual({ kind: 'single' });
    expect(m.notice).toBeNull();
    // It stays down: the next baton does not count it again.
    m.nextThrow();
    expect(m.hit).toBeNull();
    throwWith(m);
    expect(m.rules.down).toEqual(['b1']);
    expect(m.hit).toBeNull();
  });

  test('a felled own kubb is stood back up where it stood', () => {
    const m = new Match();
    const before = m.world.positionOf('a2');
    throwWith(m, () => {
      tip(m, 'a2');
      moveTo(m, 'a2', before.x + 0.2, before.z - 0.1);
    });
    expect(m.rules.down).toEqual([]);
    expect(m.world.knockedKubbs()).not.toContain('a2');
    expect(m.world.positionOf('a2')).toEqual(before);
    expect(m.hit).toEqual({ kind: 'restand' });
  });

  test('a standing kubb pushed out of the half counts as felled', () => {
    const m = new Match();
    throwWith(m, () => moveTo(m, 'b0', -2, -4 - BATON.length - 0.5));
    expect(m.rules.down).toEqual(['b0']);
    expect(m.notice).toBeNull();
  });

  test('a kubb nudged just behind its baseline stays in play', () => {
    const m = new Match();
    throwWith(m, () => moveTo(m, 'b0', -2, -4 - BATON.length / 2));
    expect(m.rules.down).toEqual([]);
    expect(m.notice).toBeNull();
  });
});

describe('the king', () => {
  test('felled first: the thrower loses by foul and the match is over', () => {
    const m = new Match();
    throwWith(m, () => tip(m, 'king'));
    expect(m.phase).toBe('over');
    expect(m.rules.winner).toEqual({ team: 1, by: 'foul' });
    expect(m.hit).toEqual({ kind: 'king', legal: false });
  });

  test('felled after every opponent kubb: the thrower wins', () => {
    const m = new Match();
    throwWith(m, () => ['b0', 'b1', 'b2', 'b3', 'b4'].forEach((id) => tip(m, id)));
    expect(m.hit).toEqual({ kind: 'multi', count: 5, cleared: true });
    m.nextThrow();
    throwWith(m, () => tip(m, 'king'));
    expect(m.phase).toBe('over');
    expect(m.rules.winner).toEqual({ team: 0, by: 'king' });
  });

  test('restart sets up a new match', () => {
    const m = new Match();
    throwWith(m, () => tip(m, 'king'));
    m.restart();
    expect(m.phase).toBe('aiming');
    expect(m.rules.winner).toBeNull();
    expect(m.rules.turn).toBe(0);
    expect(m.world.kingKnocked()).toBe(false);
    for (const p of PIECES) expect(m.world.positionOf(p.id)).toEqual({ x: p.x, z: p.z });
  });
});

describe('handing the turn over', () => {
  test('turns the field round into the other team’s frame', () => {
    const m = new Match();
    missOut(m);
    m.nextTurn();
    expect(m.rules.turn).toBe(1);
    expect(m.rules.turnNumber).toBe(2);
    expect(m.phase).toBe('aiming');
    for (const p of PIECES) {
      const at = m.world.positionOf(p.id);
      expect(at.x).toBeCloseTo(-p.x);
      expect(at.z).toBeCloseTo(-p.z);
    }
    // Team 1's own kubbs are now on the near baseline, team 0's on the far one.
    expect(m.world.positionOf('b0').z).toBeCloseTo(PLAYER_BASELINE_Z);
    expect(m.world.positionOf('a0').z).toBeCloseTo(-PLAYER_BASELINE_Z);
    missOut(m);
    m.nextTurn();
    expect(m.rules.turn).toBe(0);
    for (const p of PIECES) {
      expect(m.world.positionOf(p.id).x).toBeCloseTo(p.x);
      expect(m.world.positionOf(p.id).z).toBeCloseTo(p.z);
    }
  });

  test('the baseline column guides sit where the opponent’s kubbs started, for either team', () => {
    const m = new Match();
    const sorted = (spots: readonly { x: number; z: number }[]) =>
      [...spots].sort((a, b) => a.x - b.x).map(({ x, z }) => ({ x: Number(x.toFixed(6)), z: Number(z.toFixed(6)) }));
    const startOf = (team: 0 | 1) =>
      sorted(PIECES.filter((p) => p.kind === 'kubb' && p.team === team).map((p) => m.world.positionOf(p.id)));
    expect(sorted(TARGET_BASELINE_SPOTS)).toEqual(startOf(1));
    missOut(m);
    m.nextTurn();
    expect(sorted(TARGET_BASELINE_SPOTS)).toEqual(startOf(0));
  });

  test('team 1 throws at team 0’s kubbs: they count for it', () => {
    const m = new Match();
    missOut(m);
    m.nextTurn();
    throwWith(m, () => tip(m, 'a4'));
    expect(m.rules.down).toEqual(['a4']);
    expect(m.hit).toEqual({ kind: 'single' });
  });

  describe('inkast', () => {
    /** Team 0 fells b0 and b3, then hands over: team 1 has them to throw in. */
    function toInkast(): Match {
      const m = new Match();
      throwWith(m, () => {
        tip(m, 'b0');
        tip(m, 'b3');
      });
      m.nextThrow();
      missOut(m);
      m.nextTurn();
      return m;
    }

    test('the felled kubbs come off the field and are thrown in first, from the baseline', () => {
      const m = toInkast();
      expect(m.rules.turn).toBe(1);
      expect(m.throwing).toBe('inkast');
      expect(m.rules.inkast).toEqual(['b0', 'b3']);
      expect(m.world.projectile).toBe(m.world.piece('b0').body);
      expect(m.world.throwLine).toBe(PLAYER_BASELINE_Z);
      expect(m.world.knockedKubbs()).not.toContain('b3');
      expect(m.thrower).toBe(0);
    });

    test('in: stood where it landed, then the next kubb; then the batons', () => {
      const m = toInkast();
      throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
      expect(m.world.positionOf('b0')).toEqual({ x: 1, z: -1.5 });
      expect(m.world.knockedKubbs()).not.toContain('b0');
      expect(m.rules.inkast).toEqual(['b3']);
      expect(m.phase).toBe('aiming');
      expect(m.thrower).toBe(0);
      expect(m.world.projectile).toBe(m.world.piece('b3').body);
      throwWith(m, () => moveTo(m, 'b3', -1, -2));
      expect(m.throwing).toBe('baton');
      expect(m.thrower).toBe(0);
      expect(m.rules.kubbs.b0).toEqual({ half: 0, role: 'field' });
      // 後手's first turn: 4 batons (2-4-6).
      expect(m.rules.batonsLeft).toBe(4);
    });

    describe('thrown in by the team\'s best at inkast (issue #95)', () => {
      const withInkast = (inkast: Rating): Stats => ({ ...STANDARD_STATS, inkast });
      /** Team 1 (to throw in) has its best inkast rating, 10, on its 4th member; team 0 on its 2nd. */
      function withTeams(): Match {
        const m = toInkast();
        m.setTeams({
          0: ([4, 10, 6, 6, 6, 4] as const).map(withInkast),
          1: ([6, 8, 4, 10, 6, 2] as const).map(withInkast),
        });
        return m;
      }

      test('every kubb, in or out, is thrown by the same member; the batons then go round from the first', () => {
        const m = withTeams();
        expect(m.inkaster).toBe(3);
        expect(m.thrower).toBe(3);
        expect(m.throwerStats.inkast).toBe(10);
        throwWith(m);
        expect(m.inkastTry).toBe(2);
        expect(m.thrower).toBe(3);
        throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
        expect(m.rules.inkast).toEqual(['b3']);
        expect(m.thrower).toBe(3);
        throwWith(m, () => moveTo(m, 'b3', -1, -2));
        expect(m.throwing).toBe('baton');
        expect(m.thrower).toBe(0);
        expect(m.inkaster).toBe(3);
        throwWith(m);
        m.nextThrow();
        expect(m.thrower).toBe(1);
      });

      test('the other team throws in with its own specialist', () => {
        const m = withTeams();
        throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
        throwWith(m, () => moveTo(m, 'b3', -1, -2));
        throwWith(m, () => tip(m, 'b0'));
        m.nextThrow();
        missOut(m);
        m.nextTurn();
        expect(m.rules.turn).toBe(0);
        expect(m.throwing).toBe('inkast');
        expect(m.inkaster).toBe(1);
        expect(m.thrower).toBe(1);
      });
    });

    test('out once: thrown again', () => {
      const m = toInkast();
      // Not moved: the kubb is still in hand behind the baseline, well out of the opponent half.
      throwWith(m);
      expect(m.inkastTry).toBe(2);
      expect(m.notice).toBe('場外！ もう一度投げ直し');
      expect(m.rules.inkast).toEqual(['b0', 'b3']);
      expect(m.phase).toBe('aiming');
      expect(m.thrower).toBe(0);
    });

    test('out twice in a row: a penalty kubb, placed in their own half by the defending team', () => {
      const m = toInkast();
      throwWith(m);
      throwWith(m, () => moveTo(m, 'b0', 0.5, 3));
      expect(m.phase).toBe('placing');
      expect(m.notice).toBe('2回続けて場外');
      expect(m.placer).toBe(other(m.rules.turn));
      expect(m.inkastPlacements).toBe(1);
      // Still to be placed: not stood anywhere yet, and no throw can be made meanwhile.
      expect(m.rules.inkast).toEqual(['b0', 'b3']);
      expect(m.world.occupiedSpots()).not.toContainEqual(m.world.positionOf('b0'));
      m.throw(INITIAL_AIM);
      expect(m.phase).toBe('placing');

      m.place({ x: -1.7, z: -3.2 });
      expect(m.world.positionOf('b0')).toEqual({ x: -1.7, z: -3.2 });
      expect(m.world.knockedKubbs()).not.toContain('b0');
      expect(m.rules.inkast).toEqual(['b3']);
      expect(m.notice).toBeNull();
      expect(m.phase).toBe('aiming');
      expect(m.inkastTry).toBe(1);
      expect(m.thrower).toBe(0);
      expect(m.world.projectile).toBe(m.world.piece('b3').body);
    });

    test('a spot picked within 30 cm of the king is moved to the edge of its circle', () => {
      const m = toInkast();
      throwWith(m);
      throwWith(m);
      expect(m.penaltySpot({ x: 0.05, z: -0.1 }).clamped).toBe(true);
      m.place({ x: 0.05, z: -0.1 });
      const at = m.world.positionOf('b0');
      expect(Math.hypot(at.x - m.king.x, at.z - m.king.z)).toBeGreaterThanOrEqual(PENALTY_CLEARANCE);
      expect(m.rules.inkast).toEqual(['b3']);
    });

    test('a spot picked within 30 cm of a stake is moved clear of it', () => {
      const m = toInkast();
      throwWith(m);
      throwWith(m);
      m.place({ x: -COURT.width / 2 + 0.1, z: -COURT.length / 2 + 0.1 });
      const at = m.world.positionOf('b0');
      expect(Math.hypot(at.x + COURT.width / 2, at.z + COURT.length / 2)).toBeGreaterThanOrEqual(PENALTY_CLEARANCE);
    });

    test('a spot picked outside the opponent half is pulled inside it', () => {
      const m = toInkast();
      throwWith(m);
      throwWith(m);
      m.place({ x: 0.4, z: 2 });
      const at = m.world.positionOf('b0');
      expect(at.x).toBeCloseTo(0.4);
      expect(at.z).toBeLessThan(0);
      expect(m.rules.inkast).toEqual(['b3']);
    });

    test('place does nothing unless a kubb is waiting to be placed', () => {
      const m = toInkast();
      const before = m.world.positionOf('b0');
      m.place({ x: 1, z: -1 });
      expect(m.phase).toBe('aiming');
      expect(m.rules.inkast).toEqual(['b0', 'b3']);
      expect(m.world.positionOf('b0')).toEqual(before);
    });

    test('the misses are counted per kubb: one landed in resets the count for the next', () => {
      const m = toInkast();
      throwWith(m);
      throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
      expect(m.rules.inkast).toEqual(['b3']);
      // b3's first miss is its first, not the second in a row.
      throwWith(m);
      expect(m.phase).toBe('aiming');
      expect(m.inkastTry).toBe(2);
      expect(m.inkastPlacements).toBe(0);
    });

    test('a kubb placed by hand does not carry its misses over to the next kubb', () => {
      const m = toInkast();
      throwWith(m);
      throwWith(m);
      m.place({ x: 1, z: -1.5 });
      throwWith(m);
      expect(m.phase).toBe('aiming');
      expect(m.inkastTry).toBe(2);
      throwWith(m, () => moveTo(m, 'b3', -1, -2));
      expect(m.throwing).toBe('baton');
      expect(m.inkastPlacements).toBe(1);
    });

    test('the count of kubbs placed by hand starts again each turn', () => {
      const m = toInkast();
      throwWith(m);
      throwWith(m);
      m.place({ x: 1, z: -1.5 });
      throwWith(m, () => moveTo(m, 'b3', -1, -2));
      expect(m.inkastPlacements).toBe(1);
      missOut(m);
      m.nextTurn();
      expect(m.inkastPlacements).toBe(0);
      expect(m.inkastTry).toBe(1);
    });

    test('a field kubb left standing: base kubbs felled behind it are stood back up', () => {
      const m = toInkast();
      throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
      throwWith(m, () => moveTo(m, 'b3', -1, -2));
      const before = m.world.positionOf('a2');
      throwWith(m, () => tip(m, 'a2'));
      expect(m.rules.down).toEqual([]);
      expect(m.world.positionOf('a2')).toEqual(before);
      expect(m.world.knockedKubbs()).toEqual([]);
      expect(m.hit).toEqual({ kind: 'restand' });
      expect(m.notice).toBeNull();
      m.nextThrow();
      throwWith(m, () => tip(m, 'b0'));
      expect(m.rules.down).toEqual(['b0']);
    });

    test('advantage line: the team throws its batons from its field kubb nearest the centre line', () => {
      const m = toInkast();
      // Team 1 throws b0 and b3 into team 0's half and leaves them standing.
      throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
      throwWith(m, () => moveTo(m, 'b3', -1, -2.5));
      missOut(m);
      m.nextTurn();
      expect(m.rules.turn).toBe(0);
      expect(m.throwing).toBe('baton');
      // In team 0's frame those kubbs are now at z = 1.5 and 2.5.
      expect(m.world.throwLine).toBeCloseTo(1.5);
    });

    test('advantage line: once every opponent kubb is down, the batons at the king go from the baseline (issue #166)', () => {
      const m = toInkast();
      throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
      throwWith(m, () => moveTo(m, 'b3', -1, -2.5));
      missOut(m);
      m.nextTurn();
      expect(m.world.throwLine).toBeCloseTo(1.5);
      // Team 0 fells the base kubbs left in team 1's half, so only the king is left to throw at.
      throwWith(m, () => ['b1', 'b2', 'b4'].forEach((id) => tip(m, id)));
      expect(m.hit).toEqual({ kind: 'multi', count: 3, cleared: true });
      m.nextThrow();
      expect(m.world.throwLine).toBe(PLAYER_BASELINE_Z);
      // The baton in hand and the thrower dragged along the line stay on the baseline.
      m.world.standAt(0.5);
      const hand = handSpot(0.5, PLAYER_BASELINE_Z);
      expect(m.world.projectile.position.x).toBeCloseTo(hand.x);
      expect(m.world.projectile.position.z).toBeCloseTo(hand.z);
      throwWith(m, () => tip(m, 'king'));
      expect(m.rules.winner).toEqual({ team: 0, by: 'king' });
    });
  });
});

describe('the targets that glow (issue #199)', () => {
  test('while batons are thrown: the base kubbs, then the king once they are down; none once the match is over', () => {
    const m = new Match();
    expect([...m.targets].sort()).toEqual(['b0', 'b1', 'b2', 'b3', 'b4']);
    m.throw(INITIAL_AIM);
    expect(m.phase).toBe('flying');
    expect(m.targets).toHaveLength(5);
    tip(m, 'b1');
    m.settle();
    expect([...m.targets].sort()).toEqual(['b0', 'b2', 'b3', 'b4']);
    m.nextThrow();
    throwWith(m, () => ['b0', 'b2', 'b3', 'b4'].forEach((id) => tip(m, id)));
    expect(m.phase).toBe('turnOver');
    expect(m.targets).toEqual([]);
  });

  test('none while kubbs are thrown in; the field kubbs once they stand; then the base kubbs behind them', () => {
    const m = new Match();
    throwWith(m, () => tip(m, 'b1'));
    m.nextThrow();
    throwWith(m);
    m.nextTurn();
    // Team 1 throws b1 in: nothing glows.
    expect(m.throwing).toBe('inkast');
    expect(m.targets).toEqual([]);
    throwWith(m, () => moveTo(m, 'b1', 0, -2));
    // b1 now stands in team 0's half as a field kubb: team 1 must fell it before team 0's base kubbs.
    expect(m.throwing).toBe('baton');
    expect(m.targets).toEqual(['b1']);
    throwWith(m, () => tip(m, 'b1'));
    expect([...m.targets].sort()).toEqual(['a0', 'a1', 'a2', 'a3', 'a4']);
  });
});
