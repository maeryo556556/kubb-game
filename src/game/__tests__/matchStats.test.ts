import { describe, expect, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { INITIAL_AIM } from '../court';
import { Match } from '../Match';
import { emptyMatchStats, hitRate, recordBaton } from '../matchStats';
import { newMatch } from '../rules';

/** Lays a piece on its side, so the world reports it as knocked down. */
function tip(match: Match, id: string): void {
  match.world.piece(id).body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
}

describe('the match record', () => {
  test('counts throws, hits, kubbs felled and the best throw, per team', () => {
    let s = emptyMatchStats();
    s = recordBaton(s, 0, 0, null);
    s = recordBaton(s, 0, 2, { kind: 'multi', count: 2, cleared: false });
    s = recordBaton(s, 0, 1, { kind: 'single' });
    s = recordBaton(s, 1, 3, { kind: 'multi', count: 3, cleared: false });
    expect(s[0]).toEqual({ kubbsFelled: 3, batonThrows: 3, batonHits: 2, bestThrow: 2 });
    expect(s[1]).toEqual({ kubbsFelled: 3, batonThrows: 1, batonHits: 1, bestThrow: 3 });
    expect(hitRate(s[0])).toBeCloseTo(2 / 3);
    expect(hitRate(emptyMatchStats()[0])).toBe(0);
  });

  test('a restand-only throw is no hit; felling the king is, without a kubb', () => {
    let s = emptyMatchStats();
    s = recordBaton(s, 0, 0, { kind: 'restand' });
    s = recordBaton(s, 0, 0, { kind: 'king', legal: true });
    expect(s[0]).toEqual({ kubbsFelled: 0, batonThrows: 2, batonHits: 1, bestThrow: 0 });
  });

  test('a match records its settled batons, and a new match starts the record over', () => {
    const m = new Match();
    m.throw(INITIAL_AIM);
    tip(m, 'b1');
    tip(m, 'b2');
    m.settle();
    expect(m.stats[0]).toEqual({ kubbsFelled: 2, batonThrows: 1, batonHits: 1, bestThrow: 2 });
    m.nextThrow();
    m.throw(INITIAL_AIM);
    m.settle();
    expect(m.stats[0]).toEqual({ kubbsFelled: 2, batonThrows: 2, batonHits: 1, bestThrow: 2 });
    expect(m.stats[1]).toEqual(emptyMatchStats()[1]);
    m.restart();
    expect(m.stats).toEqual(emptyMatchStats());
  });

  test('the record rides the snapshot, so a restored match keeps it', () => {
    const m = new Match();
    m.throw(INITIAL_AIM);
    tip(m, 'b1');
    m.settle();
    const snap = m.snapshot()!;
    const restored = new Match();
    restored.restore(JSON.parse(JSON.stringify(snap)));
    expect(restored.stats).toEqual(m.stats);
  });

  test('inkast throws are not baton throws', () => {
    const m = new Match();
    // Team 1 to move with a kubb to throw in, as after team 0 felled one.
    const rules = { ...newMatch(), turn: 1 as const, turnNumber: 2, inkast: ['b1'], batonsLeft: 4 };
    m.load({ rules, moved: {}, off: ['b1'] });
    expect(m.throwing).toBe('inkast');
    m.throw(INITIAL_AIM);
    m.settle();
    expect(m.stats[1].batonThrows).toBe(0);
  });
});
