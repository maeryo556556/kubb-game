import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { ConfirmDialog } from '../ConfirmDialog';
import { MatchSetup } from '../MatchSetup';
import { SkipSummary } from '../SkipSummary';

jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none, Circle: none, Ellipse: none, Rect: none };
});

const noop = () => {};

describe('試合開始時の選択', () => {
  it('CPU対戦では強さとターン数を選べ、最後の選択が初期値', () => {
    const html = renderToStaticMarkup(
      <MatchSetup difficulty="strong" onDifficulty={noop} turnLimit={5} onTurnLimit={noop} onStart={noop} onBack={noop} />,
    );
    expect(html).toContain('CPUの強さ');
    expect(html).toContain('aria-label="CPUの強さ 弱い"');
    expect(html).toContain('aria-label="CPUの強さ 普通"');
    expect(html).toContain('aria-label="CPUの強さ 強い"');
    expect(html).toContain('ターン数');
    expect(html).toContain('aria-label="ターン数 5ターン"');
    expect(html).toContain('aria-label="ターン数 10ターン"');
    expect(html).toContain('aria-label="ターン数 無制限"');
    expect(html).toContain('∞');
    // The chosen ones (strong, 5) are the checked radios.
    expect(html.match(/aria-checked="true"/g)).toHaveLength(2);
    // The panel's fill is opaque in MatchSetup's styles (rgb(20,20,20)): the lineup and scenery
    // behind it must not show through the labels. (react-native-web hashes the colour into a
    // class name, so it cannot be read back from the markup here.)
  });

  it('ランダム対戦では強さを出さず、ターン数だけ', () => {
    const html = renderToStaticMarkup(
      <MatchSetup difficulty={null} onDifficulty={noop} turnLimit={null} onTurnLimit={noop} onStart={noop} onBack={noop} />,
    );
    expect(html).not.toContain('CPUの強さ');
    expect(html).toContain('ターン数');
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
  });
});

describe('確認ダイアログとスキップサマリ', () => {
  it('確認は質問と2ボタンだけ', () => {
    const html = renderToStaticMarkup(
      <ConfirmDialog title="CPUのターンをスキップ？" confirm="スキップ" onConfirm={noop} onCancel={noop} />,
    );
    expect(html).toContain('CPUのターンをスキップ？');
    expect(html).toContain('スキップ');
    expect(html).toContain('やめる');
  });

  it('サマリは倒した数・キング・ペナルティ・残りを示す', () => {
    const html = renderToStaticMarkup(
      <SkipSummary
        summary={{ felled: 3, king: 'foul', limit: false, penaltyPlacement: true, standing: 2 }}
        onClose={noop}
      />,
    );
    expect(html).toContain('倒したクッブ');
    expect(html).toContain('3');
    expect(html).toContain('キングに当たってファウル');
    expect(html).toContain('ペナルティクッブを置く番です');
    expect(html).toContain('自陣クッブ残り');
    expect(html).toContain('2');
  });
});
