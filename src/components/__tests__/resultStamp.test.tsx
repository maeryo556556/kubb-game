import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { ResultStamp, resultStamp } from '../ResultStamp';

// Render through react-native-web, as the web build does.
jest.mock('react-native', () => jest.requireActual('react-native-web'));

describe('結果ポストカードの判子', () => {
  it('勝ちは勝利（朱）、負けは敗北（藍）、引き分けは引分（灰）', () => {
    expect(resultStamp(0, 0)).toEqual({ label: '勝利', color: '#c73e2e' });
    expect(resultStamp(1, 1)).toEqual({ label: '勝利', color: '#c73e2e' });
    expect(resultStamp(1, 0)).toEqual({ label: '敗北', color: '#33526e' });
    expect(resultStamp(0, 1)).toEqual({ label: '敗北', color: '#33526e' });
    expect(resultStamp(null, 0).label).toBe('引分');
    expect(resultStamp(null, 1).label).toBe('引分');
  });

  it('判子の文言がそのまま出て読み上げられる', () => {
    for (const [winner, player, word] of [
      [0, 0, '勝利'],
      [1, 0, '敗北'],
      [null, 0, '引分'],
    ] as const) {
      const html = renderToStaticMarkup(<ResultStamp winner={winner} player={player} />);
      expect(html).toContain('data-testid="result-stamp"');
      expect(html).toContain(`aria-label="${word}"`);
      expect(html.replace(/<[^>]+>/g, '')).toContain(word);
    }
  });
});
