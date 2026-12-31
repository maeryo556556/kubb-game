import { describe, expect, it } from '@jest/globals';

import { emptyMatchStats, recordBaton } from '../matchStats';
import {
  HISTORY_LIMIT,
  MatchRecord,
  addRecord,
  makeRecord,
  parseHistory,
  serializeHistory,
  tally,
} from '../matchHistory';

const record = (n: number): MatchRecord =>
  makeRecord({
    at: new Date(2026, 11, 31, 12, n),
    kind: 'cpu',
    difficulty: 'normal',
    stage: 'tachikawa',
    player: 0,
    winner: { team: 0, by: 'king' },
    turns: 7,
    stats: recordBaton(emptyMatchStats(), 0, 2, { kind: 'multi', count: 2, cleared: false }),
    squads: [['パパ'], ['ロボ']],
  });

describe('試合履歴', () => {
  it('結果をこの端末の選手の側から記録する', () => {
    const r = makeRecord({
      at: new Date('2026-12-31T12:00:00+09:00'),
      kind: 'online',
      difficulty: null,
      stage: 'garden',
      player: 1,
      winner: { team: 0, by: 'limit' },
      turns: 10,
      stats: { 0: { kubbsFelled: 9, batonThrows: 20, batonHits: 10, bestThrow: 3 }, 1: { kubbsFelled: 5, batonThrows: 18, batonHits: 6, bestThrow: 2 } },
      squads: [['ママ'], ['忍者']],
    });
    expect(r.outcome).toBe('lose');
    expect(r.kubbs).toEqual([5, 9]);
    expect(r.throws).toBe(18);
    expect(r.hits).toBe(6);
    expect(r.bestThrow).toBe(2);
  });

  it('引き分けは draw', () => {
    const r = makeRecord({
      at: new Date(),
      kind: 'random',
      difficulty: 'weak',
      stage: 'gotland',
      player: 0,
      winner: { team: null, by: 'limit' },
      turns: 10,
      stats: emptyMatchStats(),
      squads: [[], []],
    });
    expect(r.outcome).toBe('draw');
  });

  it('直近30戦だけ残し、古いものから落ちる', () => {
    let history: MatchRecord[] = [];
    for (let n = 0; n < HISTORY_LIMIT + 5; n += 1) history = addRecord(history, record(n));
    expect(history).toHaveLength(HISTORY_LIMIT);
    // Newest first: the last added heads the list, the first five are gone.
    expect(history[0].at).toBe(record(HISTORY_LIMIT + 4).at);
    expect(history[HISTORY_LIMIT - 1].at).toBe(record(5).at);
  });

  it('保存と読み戻しで変わらない', () => {
    const history = [record(2), record(1)];
    expect(parseHistory(serializeHistory(history))).toEqual(history);
  });

  it('壊れた保存は捨てる', () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory('not json')).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
    expect(parseHistory(JSON.stringify([{ at: 'x' }, record(1)]))).toEqual([record(1)]);
  });

  it('勝敗を数える', () => {
    const win = record(1);
    const lose = { ...record(2), outcome: 'lose' as const };
    const draw = { ...record(3), outcome: 'draw' as const };
    expect(tally([win, win, lose, draw])).toEqual({ win: 2, lose: 1, draw: 1 });
  });
});
