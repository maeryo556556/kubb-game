import { describe, expect, test } from '@jest/globals';

import { BATON, BATONS_PER_TURN, COURT, KUBB_SIZE, PLAYER_BASELINE_Z, STAKES } from '../court';
import {
  MatchState,
  OPENING_BATONS,
  OUT_MARGIN,
  batonsForTurn,
  countIn,
  endTurn,
  inTargetHalf,
  judgeInkast,
  STANDING_KUBB_R,
  landInkast,
  newMatch,
  nextTargets,
  other,
  PENALTY_CLEARANCE,
  penaltyAllowed,
  placePenaltyKubb,
  resolveBaton,
  standingIn,
  throwLine,
} from '../rules';

const A = ['a0', 'a1', 'a2', 'a3', 'a4'];
const B = ['b0', 'b1', 'b2', 'b3', 'b4'];

/** Team 0 fells `felled` with its first baton and passes the turn: team 1 must throw them in. */
function afterTurnFelling(felled: string[]): MatchState {
  let s = resolveBaton(newMatch(), felled, false).state;
  for (let i = 1; i < batonsForTurn(1); i++) s = resolveBaton(s, [], false).state;
  return endTurn(s);
}

/** Lands every kubb waiting to be thrown in. */
function landAll(s: MatchState): MatchState {
  while (s.inkast.length > 0) s = landInkast(s);
  return s;
}

describe('newMatch', () => {
  test('starts with team 0 to throw two batons at five base kubbs a side', () => {
    const s = newMatch();
    expect(s).toMatchObject({ turn: 0, turnNumber: 1, inkast: [], down: [], batonsLeft: 2, winner: null });
    expect(standingIn(s, 0).sort()).toEqual(A);
    expect(standingIn(s, 1).sort()).toEqual(B);
    expect(countIn(s, 0)).toEqual({ base: 5, field: 0 });
    expect(countIn(s, 1)).toEqual({ base: 5, field: 0 });
  });

  test('other swaps the teams', () => {
    expect(other(0)).toBe(1);
    expect(other(1)).toBe(0);
  });
});

describe('the 2-4-6 opening (issue #169)', () => {
  /** Plays out the turn of the team to move without felling anything, counting its batons. */
  function playOut(s: MatchState): { batons: number; next: MatchState } {
    let batons = 0;
    while (s.batonsLeft > 0) {
      s = resolveBaton(s, [], false).state;
      batons += 1;
    }
    return { batons, next: endTurn(s) };
  }

  test('先手 throws 2 on its first turn, 後手 4 on its first, then both 6 every turn', () => {
    let s = newMatch();
    const turns: { turn: number; batons: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const { batons, next } = playOut(s);
      turns.push({ turn: s.turn, batons });
      s = next;
    }
    expect(turns).toEqual([
      { turn: 0, batons: 2 },
      { turn: 1, batons: 4 },
      { turn: 0, batons: BATONS_PER_TURN },
      { turn: 1, batons: BATONS_PER_TURN },
      { turn: 0, batons: BATONS_PER_TURN },
      { turn: 1, batons: BATONS_PER_TURN },
    ]);
  });

  test('batonsForTurn gives 2, 4, then BATONS_PER_TURN', () => {
    expect(OPENING_BATONS).toEqual([2, 4]);
    expect([1, 2, 3, 4, 10].map(batonsForTurn)).toEqual([2, 4, 6, 6, 6]);
    expect(BATONS_PER_TURN).toBe(6);
  });

  test('先手 felling kubbs on its 2 batons still hands 後手 its 4', () => {
    const one = resolveBaton(newMatch(), ['b0'], false).state;
    const two = resolveBaton(one, ['b1'], false).state;
    expect(two.batonsLeft).toBe(0);
    expect(endTurn(two)).toMatchObject({ turn: 1, turnNumber: 2, inkast: ['b0', 'b1'], batonsLeft: 4 });
  });
});

describe('resolveBaton', () => {
  test('counts a felled base kubb in the opponent half and uses up a baton', () => {
    const { state, restand } = resolveBaton(newMatch(), ['b2'], false);
    expect(state.down).toEqual(['b2']);
    expect(state.batonsLeft).toBe(1);
    expect(restand).toEqual([]);
    expect(standingIn(state, 1)).not.toContain('b2');
    expect(countIn(state, 1)).toEqual({ base: 4, field: 0 });
  });

  test('a kubb of the thrower’s own half does not count and is stood back up', () => {
    const { state, restand } = resolveBaton(newMatch(), ['a0'], false);
    expect(state.down).toEqual([]);
    expect(restand).toEqual(['a0']);
  });

  test('a kubb already felled earlier this turn is not counted twice', () => {
    const first = resolveBaton(newMatch(), ['b0'], false).state;
    const { state, restand } = resolveBaton(first, ['b0'], false);
    expect(state.down).toEqual(['b0']);
    expect(restand).toEqual(['b0']);
  });

  test('does not mutate the state it was given', () => {
    const s = newMatch();
    const before = JSON.stringify(s);
    resolveBaton(s, ['b0', 'b1'], false);
    expect(JSON.stringify(s)).toBe(before);
  });

  describe('field kubbs first', () => {
    // Team 0 felled b0 and b1; team 1 threw them into team 0's half, where they are now field kubbs.
    const withField = landAll(afterTurnFelling(['b0', 'b1']));

    test('felled kubbs become field kubbs of the team that felled them', () => {
      expect(withField.turn).toBe(1);
      expect(withField.kubbs.b0).toEqual({ half: 0, role: 'field' });
      expect(withField.kubbs.b1).toEqual({ half: 0, role: 'field' });
      expect(countIn(withField, 0)).toEqual({ base: 5, field: 2 });
      expect(countIn(withField, 1)).toEqual({ base: 3, field: 0 });
    });

    test('a base kubb felled while a field kubb stands is stood back up', () => {
      const { state, restand, hit } = resolveBaton(withField, ['a0'], false);
      expect(state.down).toEqual([]);
      expect(restand).toEqual(['a0']);
      expect(hit).toEqual({ kind: 'restand' });
    });

    test('felling a field and a base kubb with one baton counts only the field kubb', () => {
      const { state, restand } = resolveBaton(withField, ['b0', 'a0'], false);
      expect(state.down).toEqual(['b0']);
      expect(restand).toEqual(['a0']);
    });

    test('the last field kubb falls first, then a base kubb: the base kubb stays down and counts', () => {
      const { state, restand, hit } = resolveBaton(withField, ['b0', 'b1', 'a0'], false);
      expect(state.down).toEqual(['b0', 'b1', 'a0']);
      expect(restand).toEqual([]);
      expect(hit).toEqual({ kind: 'multi', count: 3, cleared: false });
      expect(countIn(state, 0)).toEqual({ base: 4, field: 0 });
    });

    test('a base kubb falls first, then the last field kubb: the base kubb is stood back up', () => {
      const { state, restand } = resolveBaton(withField, ['a0', 'b0', 'b1'], false);
      expect(state.down).toEqual(['b0', 'b1']);
      expect(restand).toEqual(['a0']);
      expect(countIn(state, 0)).toEqual({ base: 5, field: 0 });
    });

    test('a base kubb falling between two field kubbs is stood back up: one still stood when it fell', () => {
      const { state, restand } = resolveBaton(withField, ['b0', 'a0', 'b1', 'a1'], false);
      expect(state.down).toEqual(['b0', 'b1', 'a1']);
      expect(restand).toEqual(['a0']);
    });

    test('a base kubb falling at the same moment as the last field kubb is stood back up', () => {
      const { state, restand } = resolveBaton(withField, ['b0', ['b1', 'a0']], false);
      expect(state.down).toEqual(['b0', 'b1']);
      expect(restand).toEqual(['a0']);
    });

    test('everything falling at one moment is judged against the field before it', () => {
      const { state, restand } = resolveBaton(withField, [['b0', 'b1', 'a0']], false);
      expect(state.down).toEqual(['b0', 'b1']);
      expect(restand).toEqual(['a0']);
    });

    test('the throw that clears the field leaves the king for a later baton', () => {
      const { state } = resolveBaton(withField, ['b0', 'b1', 'a0', 'a1', 'a2', 'a3', 'a4'], true);
      expect(state.winner).toEqual({ team: 0, by: 'foul' });
    });

    test('once every field kubb is down, base kubbs count again', () => {
      const cleared = resolveBaton(withField, ['b0', 'b1'], false).state;
      const { state, restand } = resolveBaton(cleared, ['a3'], false);
      expect(state.down).toEqual(['b0', 'b1', 'a3']);
      expect(restand).toEqual([]);
    });
  });

  describe('the king', () => {
    test('felled before the opponent half is cleared: the thrower loses by foul', () => {
      const { state, hit } = resolveBaton(newMatch(), [], true);
      expect(state.winner).toEqual({ team: 1, by: 'foul' });
      expect(hit).toEqual({ kind: 'king', legal: false });
    });

    test('felled together with the last kubb: still a foul', () => {
      const s = resolveBaton(newMatch(), ['b0', 'b1', 'b2', 'b3'], false).state;
      const { state, hit } = resolveBaton(s, ['b4'], true);
      expect(state.winner).toEqual({ team: 1, by: 'foul' });
      expect(hit).toEqual({ kind: 'king', legal: false });
    });

    test('felled after every kubb in the opponent half is down: the thrower wins', () => {
      const s = resolveBaton(newMatch(), B, false).state;
      expect(standingIn(s, 1)).toEqual([]);
      const { state, hit } = resolveBaton(s, [], true);
      expect(state.winner).toEqual({ team: 0, by: 'king' });
      expect(hit).toEqual({ kind: 'king', legal: true });
    });

    test('team 1 wins or fouls the same way', () => {
      const t1 = endTurn(resolveBaton(newMatch(), [], false).state);
      expect(resolveBaton(t1, [], true).state.winner).toEqual({ team: 0, by: 'foul' });
      const cleared = resolveBaton(t1, A, false).state;
      expect(resolveBaton(cleared, [], true).state.winner).toEqual({ team: 1, by: 'king' });
    });
  });
});

describe('endTurn and landInkast', () => {
  test('hands the turn over with fresh batons and the felled kubbs to throw in, in order', () => {
    const s = endTurn(resolveBaton(resolveBaton(newMatch(), ['b3'], false).state, ['b1'], false).state);
    expect(s).toMatchObject({ turn: 1, turnNumber: 2, inkast: ['b3', 'b1'], down: [], batonsLeft: 4, winner: null });
    // Kubbs waiting to be thrown in stand nowhere.
    expect(standingIn(s, 0)).not.toContain('b3');
    expect(standingIn(s, 1)).not.toContain('b3');
    const one = landInkast(s);
    expect(one.inkast).toEqual(['b1']);
    expect(standingIn(one, 0)).toContain('b3');
    expect(landInkast(one).inkast).toEqual([]);
  });

  test('a turn with nothing felled leaves nothing to throw in', () => {
    const s = endTurn(newMatch());
    expect(s.turn).toBe(1);
    expect(s.inkast).toEqual([]);
    expect(endTurn(s).turn).toBe(0);
    expect(endTurn(s).turnNumber).toBe(3);
  });

  test('field kubbs felled again go back to the other half', () => {
    // b0 ends up a field kubb in team 0's half; team 1 fells it, so it is thrown into team 1's half.
    const t1 = landAll(afterTurnFelling(['b0']));
    const t2 = endTurn(resolveBaton(t1, ['b0'], false).state);
    expect(t2.turn).toBe(0);
    expect(t2.kubbs.b0).toEqual({ half: 1, role: 'field' });
    expect(t2.inkast).toEqual(['b0']);
  });

  test('ten kubbs are always accounted for', () => {
    const s = afterTurnFelling(['b0', 'b2']);
    const placed = standingIn(s, 0).length + standingIn(s, 1).length + s.inkast.length + s.down.length;
    expect(placed).toBe(10);
  });
});

describe('inTargetHalf', () => {
  const W = COURT.width / 2;
  const L = COURT.length / 2;

  test.each([
    [{ x: 0, z: -2 }, true],
    [{ x: W, z: 0 }, true], // corner of side and centre line: lines count as in
    [{ x: -W, z: -L }, true],
    [{ x: W + 0.01, z: -1 }, false],
    [{ x: 0, z: 0.01 }, false], // across the centre line, in the thrower's own half
    [{ x: 0, z: -L - 0.01 }, false],
  ])('%o without margin -> %s', (spot, inside) => {
    expect(inTargetHalf(spot)).toBe(inside);
  });

  test('a margin widens every side by that much', () => {
    expect(OUT_MARGIN).toBe(BATON.length);
    expect(inTargetHalf({ x: W + OUT_MARGIN, z: -1 }, OUT_MARGIN)).toBe(true);
    expect(inTargetHalf({ x: -W - OUT_MARGIN, z: -1 }, OUT_MARGIN)).toBe(true);
    expect(inTargetHalf({ x: 0, z: OUT_MARGIN }, OUT_MARGIN)).toBe(true);
    expect(inTargetHalf({ x: 0, z: -L - OUT_MARGIN }, OUT_MARGIN)).toBe(true);
    expect(inTargetHalf({ x: W + OUT_MARGIN + 0.01, z: -1 }, OUT_MARGIN)).toBe(false);
    expect(inTargetHalf({ x: 0, z: -L - OUT_MARGIN - 0.01 }, OUT_MARGIN)).toBe(false);
    expect(inTargetHalf({ x: 0, z: OUT_MARGIN + 0.01 }, OUT_MARGIN)).toBe(false);
  });

  test('a base kubb nudged just behind its baseline is still in play with the baton margin', () => {
    const nudged = { x: 2, z: -L - 0.1 };
    expect(inTargetHalf(nudged)).toBe(false);
    expect(inTargetHalf(nudged, OUT_MARGIN)).toBe(true);
  });
});

describe('judgeInkast', () => {
  test('in: stood up where it came to rest', () => {
    expect(judgeInkast({ x: 1, z: -1.5 }, 1, [])).toEqual({ kind: 'in', at: { x: 1, z: -1.5 } });
    expect(judgeInkast({ x: -1, z: -2 }, 2, [])).toEqual({ kind: 'in', at: { x: -1, z: -2 } });
  });

  test('in on a line: the kubb’s footprint is pulled onto the court', () => {
    const v = judgeInkast({ x: COURT.width / 2, z: 0 }, 1, []);
    expect(v).toEqual({ kind: 'in', at: { x: COURT.width / 2 - KUBB_SIZE.w / 2, z: -KUBB_SIZE.d / 2 } });
    const back = judgeInkast({ x: 0, z: -COURT.length / 2 }, 1, []);
    expect(back).toEqual({ kind: 'in', at: { x: 0, z: -COURT.length / 2 + KUBB_SIZE.d / 2 } });
  });

  // Issue #331: stood where it fell unless that would overlap something, and then moved no further than needed.
  const STANDING = { r: STANDING_KUBB_R };
  const LYING = { r: Math.hypot(KUBB_SIZE.h, KUBB_SIZE.w) / 2 };
  const room = (o: { r: number }) => o.r + STANDING_KUBB_R;

  test('in beside another piece it does not touch: stood right where it fell', () => {
    // 12 cm from a standing kubb: the old rule (15 cm from every centre, sideways only) moved it 15 cm.
    const occupied = [{ x: 1.12, z: -1.5, ...STANDING }];
    expect(judgeInkast({ x: 1, z: -1.5 }, 1, occupied)).toEqual({ kind: 'in', at: { x: 1, z: -1.5 } });
  });

  test('in on top of another piece: moved just clear of it, a few centimetres, not 15', () => {
    const occupied = [{ x: 1, z: -1.5, ...STANDING }];
    const v = judgeInkast({ x: 1, z: -1.5 }, 1, occupied);
    if (v.kind !== 'in') throw new Error(v.kind);
    const moved = Math.hypot(v.at.x - 1, v.at.z + 1.5);
    expect(moved).toBeGreaterThanOrEqual(room(STANDING) - 1e-9);
    expect(moved).toBeLessThanOrEqual(room(STANDING) + 0.02);
  });

  test('half over another piece: moved the short way off it, not across it', () => {
    const occupied = [{ x: 1, z: -1.5, ...STANDING }];
    const v = judgeInkast({ x: 1.06, z: -1.5 }, 1, occupied);
    if (v.kind !== 'in') throw new Error(v.kind);
    expect(v.at.x).toBeGreaterThan(1.06);
    expect(Math.hypot(v.at.x - 1.06, v.at.z + 1.5)).toBeLessThan(0.06);
  });

  test('a lying kubb takes more room than a standing one', () => {
    const v = judgeInkast({ x: 1.12, z: -1.5 }, 1, [{ x: 1, z: -1.5, ...LYING }]);
    if (v.kind !== 'in') throw new Error(v.kind);
    expect(Math.hypot(v.at.x - 1, v.at.z + 1.5)).toBeGreaterThanOrEqual(room(LYING) - 1e-9);
  });

  test('nudged clear of several pieces in a row, by the least it can', () => {
    const occupied = [-0.1, 0, 0.1].map((x) => ({ x: 1 + x, z: -2, ...STANDING }));
    const v = judgeInkast({ x: 1, z: -2 }, 1, occupied);
    if (v.kind !== 'in') throw new Error(v.kind);
    for (const o of occupied) expect(Math.hypot(o.x - v.at.x, o.z - v.at.z)).toBeGreaterThanOrEqual(room(o) - 1e-9);
    // In front of or behind the row, not round its end 15 cm or more away.
    expect(Math.hypot(v.at.x - 1, v.at.z + 2)).toBeLessThan(0.13);
  });

  test('never moved off the court to clear a piece on the line', () => {
    const occupied = [{ x: 0, z: -COURT.length / 2 + KUBB_SIZE.d / 2, ...STANDING }];
    const v = judgeInkast({ x: 0, z: -COURT.length / 2 }, 1, occupied);
    if (v.kind !== 'in') throw new Error(v.kind);
    expect(v.at.z).toBeGreaterThanOrEqual(-COURT.length / 2 + KUBB_SIZE.d / 2 - 1e-9);
    expect(Math.hypot(v.at.x, v.at.z - occupied[0].z)).toBeGreaterThanOrEqual(room(STANDING) - 1e-9);
  });

  test.each([
    { x: 0, z: 0.5 }, // fell short, in the thrower's own half
    { x: 0, z: -4.5 }, // past the far baseline
    { x: 2.7, z: -2 }, // over a sideline
  ])('out on the first try (%o): throw it again', (rest) => {
    expect(judgeInkast(rest, 1, [])).toEqual({ kind: 'retry' });
  });

  test.each([
    { x: 1.2, z: -4.6 },
    { x: -3.5, z: -2 },
    { x: 0.5, z: 1 },
  ])('out twice in a row (%o): a penalty kubb, placed by hand', (rest) => {
    expect(judgeInkast(rest, 2, [])).toEqual({ kind: 'place' });
  });
});

describe('placePenaltyKubb (issue #114)', () => {
  const HALF_W = COURT.width / 2;
  const HALF_L = COURT.length / 2;
  const KING = { x: 0, z: 0 };
  const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

  test('the clearance is one baton length, 30 cm', () => {
    expect(PENALTY_CLEARANCE).toBe(BATON.length);
    expect(PENALTY_CLEARANCE).toBeCloseTo(0.3);
  });

  test('the stakes: four corners and both ends of the centre line', () => {
    expect(STAKES).toHaveLength(6);
    for (const z of [-HALF_L, 0, HALF_L]) {
      for (const x of [-HALF_W, HALF_W]) expect(STAKES).toContainEqual({ x, z });
    }
  });

  test('a spot inside the opponent half, clear of the king and the stakes: stood exactly there', () => {
    expect(placePenaltyKubb({ x: 1.3, z: -2.4 }, [], KING)).toEqual({ at: { x: 1.3, z: -2.4 }, clamped: false });
  });

  test.each([
    ['in the thrower’s own half', { x: 0.8, z: 1.5 }, { x: 0.8, z: -KUBB_SIZE.d / 2 }],
    ['past the far baseline', { x: -1, z: -6 }, { x: -1, z: -HALF_L + KUBB_SIZE.d / 2 }],
    ['over a sideline', { x: 4, z: -2 }, { x: HALF_W - KUBB_SIZE.w / 2, z: -2 }],
  ])('a spot %s: moved to the nearest allowed spot inside it', (_, spot, at) => {
    expect(placePenaltyKubb(spot, [], KING)).toEqual({ at, clamped: true });
  });

  test.each([
    ['the king', { x: 0.1, z: -0.15 }, KING],
    ['a centre-line stake', { x: 2.4, z: -0.1 }, { x: HALF_W, z: 0 }],
    ['a corner stake', { x: -2.35, z: -3.9 }, { x: -HALF_W, z: -HALF_L }],
  ])('a spot within 30 cm of %s: pushed straight out to the edge of its circle', (_, spot, from) => {
    const { at, clamped } = placePenaltyKubb(spot, [], KING);
    expect(clamped).toBe(true);
    expect(dist(at, from)).toBeGreaterThanOrEqual(PENALTY_CLEARANCE);
    expect(dist(at, from)).toBeCloseTo(PENALTY_CLEARANCE, 3);
    expect(penaltyAllowed(at, KING)).toBe(true);
    // Pushed away from the point, along the line through it.
    const dir = (a: { x: number; z: number }) => Math.atan2(a.z - from.z, a.x - from.x);
    expect(dir(at)).toBeCloseTo(dir(spot), 5);
  });

  test('right on the king: moved off it into the half', () => {
    const { at } = placePenaltyKubb(KING, [], KING);
    expect(penaltyAllowed(at, KING)).toBe(true);
    expect(dist(at, KING)).toBeCloseTo(PENALTY_CLEARANCE, 3);
  });

  test('keeps clear of the king wherever it stands', () => {
    const king = { x: 0.4, z: 0.05 };
    const { at } = placePenaltyKubb({ x: 0.45, z: -0.1 }, [], king);
    expect(dist(at, king)).toBeGreaterThanOrEqual(PENALTY_CLEARANCE);
  });

  test('a spot on top of another piece: nudged sideways until clear', () => {
    const { at } = placePenaltyKubb({ x: 0.5, z: -1 }, [{ x: 0.5, z: -1, r: STANDING_KUBB_R }], KING);
    const moved = dist(at, { x: 0.5, z: -1 });
    expect(moved).toBeGreaterThanOrEqual(2 * STANDING_KUBB_R - 1e-9);
    expect(moved).toBeLessThanOrEqual(2 * STANDING_KUBB_R + 0.02);
  });

  test('nudged off another piece, it never steps into the king’s circle', () => {
    // Just clear of the king, with a kubb on it: the sideways step toward the king is not allowed.
    const spot = { x: 0.31, z: -0.05 };
    const { at } = placePenaltyKubb(spot, [{ ...spot, r: STANDING_KUBB_R }], KING);
    expect(penaltyAllowed(at, KING)).toBe(true);
    expect(dist(at, spot)).toBeGreaterThanOrEqual(2 * STANDING_KUBB_R - 1e-9);
  });

  test('any spot at all ends up allowed', () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 2000; i++) {
      const spot = { x: (random() - 0.5) * 8, z: (random() - 0.5) * 12 };
      const king = { x: (random() - 0.5) * 0.2, z: (random() - 0.5) * 0.2 };
      expect(penaltyAllowed(placePenaltyKubb(spot, [], king).at, king)).toBe(true);
    }
  });

  test.each([
    [{ x: 1.3, z: -2.4 }, true],
    [{ x: 0, z: -0.31 }, true],
    [{ x: 0, z: -0.29 }, false],
    [{ x: HALF_W - 0.29, z: -0.04 }, false],
    [{ x: -HALF_W + 0.22, z: -HALF_L + 0.22 }, true],
    [{ x: -HALF_W + 0.2, z: -HALF_L + 0.2 }, false],
    [{ x: 1, z: 0.5 }, false],
  ])('penaltyAllowed(%o) is %s', (spot, allowed) => {
    expect(penaltyAllowed(spot, KING)).toBe(allowed);
  });
});

describe('throwLine (advantage line)', () => {
  test('no field kubbs left in the own half: throw from the baseline', () => {
    expect(throwLine([])).toBe(PLAYER_BASELINE_Z);
  });

  test('throws from the field kubb nearest the centre line', () => {
    expect(throwLine([2.5, 1.2, 3.4])).toBe(1.2);
  });

  test('never in front of the centre line nor behind the baseline', () => {
    expect(throwLine([-0.2])).toBe(0);
    expect(throwLine([PLAYER_BASELINE_Z + 0.2])).toBe(PLAYER_BASELINE_Z);
  });
});

describe('nextTargets (issue #199)', () => {
  test('the opening: every base kubb of the opponent, for either team', () => {
    expect(nextTargets(newMatch()).sort()).toEqual(B);
    expect(nextTargets(afterTurnFelling([])).sort()).toEqual(A);
  });

  test('field kubbs first while any stand, then the base kubbs, then the king', () => {
    // Team 0 felled b0 and b1; team 1 threw them into team 0's half, where they stand as field kubbs.
    const s = landAll(afterTurnFelling(['b0', 'b1']));
    expect(s.turn).toBe(1);
    expect(nextTargets(s).sort()).toEqual(['b0', 'b1']);
    let r = resolveBaton(s, ['b0'], false);
    expect(nextTargets(r.state)).toEqual(['b1']);
    // A base kubb felled together with the last field kubb is stood back up and stays a target.
    r = resolveBaton(r.state, [['b1', 'a2']], false);
    expect(r.restand).toEqual(['a2']);
    expect(nextTargets(r.state).sort()).toEqual(A);
    r = resolveBaton(r.state, A, false);
    expect(nextTargets(r.state)).toEqual(['king']);
  });

  test('agrees with resolveBaton: each target counts when felled, a base kubb behind a field one does not', () => {
    const s = landAll(afterTurnFelling(['b0']));
    expect(nextTargets(s)).toEqual(['b0']);
    expect(resolveBaton(s, ['b0'], false).state.down).toEqual(['b0']);
    expect(resolveBaton(s, ['a1'], false).restand).toEqual(['a1']);
    expect(resolveBaton(s, [], true).hit).toEqual({ kind: 'king', legal: false });
  });
});
