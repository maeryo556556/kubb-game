import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { MatchHistory } from '../MatchHistory';
import { MatchRecord } from '../../game/matchHistory';

jest.mock('react-native', () => jest.requireActual('react-native-web'));

const noop = () => {};
const record: MatchRecord = {
  at: '2026-12-31T12:00:00+09:00',
  kind: 'cpu',
  difficulty: 'strong',
  stage: 'garden',
  outcome: 'win',
  by: 'king',
  turns: 7,
  kubbs: [10, 4],
  throws: 20,
  hits: 12,
  bestThrow: 3,
  squads: [['パパ', 'ママ'], ['ロボ', '忍者']],
};

describe('戦績', () => {
  it('直近の試合を勝敗・形式・ステージ・スコア付きで並べる', () => {
    const html = renderToStaticMarkup(<MatchHistory history={[record, { ...record, outcome: 'lose' }]} onClose={noop} />);
    expect(html).toContain('戦績');
    expect(html).toContain('直近2戦 1勝1敗');
    expect(html).toContain('CPU対戦（強い）・金沢・兼六園');
    expect(html).toContain('パパ・ママ 対 ロボ・忍者');
    expect(html).toContain('10 - 4');
    expect(html).toContain('キング・7ターン・命中60%');
  });

  it('記録がなければその旨だけ', () => {
    const html = renderToStaticMarkup(<MatchHistory history={[]} onClose={noop} />);
    expect(html).toContain('まだ試合の記録がありません');
  });
});
