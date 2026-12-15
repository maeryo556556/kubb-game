import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { ResumeButton } from '../ResumeButton';

jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none };
});

describe('ResumeButton (issue #332)', () => {
  it('▶ と、一時停止メニューと同じ「ゲーム再開」だけ', () => {
    const html = renderToStaticMarkup(<ResumeButton onPress={() => {}} />);
    expect(html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '')).toBe('ゲーム再開');
    expect(html).toContain('data-testid="resume-kept"');
    expect(html).toContain('role="button"');
  });
});
