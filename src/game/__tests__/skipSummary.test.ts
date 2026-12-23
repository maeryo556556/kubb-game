import { describe, expect, test } from '@jest/globals';

import { emptyMatchStats, recordBaton } from '../matchStats';
import { newMatch } from '../rules';
import { SkipSnapshot, cpuTurnSummary } from '../skipSummary';

const snap = (over: Partial<SkipSnapshot> = {}): SkipSnapshot => ({
  rules: { ...newMatch(), turn: 1, turnNumber: 2 },
  stats: emptyMatchStats(),
  phase: 'aiming',
  ...over,
});

describe('スキップしたCPUターンのサマリ', () => {
  test('倒したクッブ数と自陣の残りを数える', () => {
    const before = snap();
    let stats = recordBaton(emptyMatchStats(), 1, 2, { kind: 'multi', count: 2, cleared: false });
    stats = recordBaton(stats, 1, 1, { kind: 'single' });
    // Two of the player's five base kubbs are down this turn, three still stand.
    const rules = { ...newMatch(), turn: 0 as const, turnNumber: 3, down: ['a0', 'a1'] };
    const summary = cpuTurnSummary(before, snap({ rules, stats, phase: 'aiming' }), 1);
    expect(summary.felled).toBe(3);
    expect(summary.standing).toBe(3);
    expect(summary.king).toBeNull();
    expect(summary.limit).toBe(false);
    expect(summary.penaltyPlacement).toBe(false);
  });

  test('キング決着とファウルとターン制限を伝える', () => {
    const before = snap();
    const win = cpuTurnSummary(
      before,
      snap({ rules: { ...newMatch(), winner: { team: 1, by: 'king' } }, phase: 'over' }),
      1,
    );
    expect(win.king).toBe('win');
    const foul = cpuTurnSummary(
      before,
      snap({ rules: { ...newMatch(), winner: { team: 0, by: 'foul' } }, phase: 'over' }),
      1,
    );
    expect(foul.king).toBe('foul');
    const limit = cpuTurnSummary(
      before,
      snap({ rules: { ...newMatch(), winner: { team: 0, by: 'limit' } }, phase: 'over' }),
      1,
    );
    expect(limit.limit).toBe(true);
    expect(limit.king).toBeNull();
  });

  test('ペナルティ配置で止まったらそれを伝える', () => {
    const summary = cpuTurnSummary(snap(), snap({ phase: 'placing' }), 1);
    expect(summary.penaltyPlacement).toBe(true);
  });

  test('何も倒さなかったターンは0', () => {
    const summary = cpuTurnSummary(snap(), snap({ rules: { ...newMatch(), turn: 0, turnNumber: 3 } }), 1);
    expect(summary.felled).toBe(0);
    expect(summary.standing).toBe(5);
  });
});
