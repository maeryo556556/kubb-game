import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { LESSONS } from '../../game/tutorial';
import { PracticeGuide } from '../PracticeGuide';

// Render through react-native-web, as the web build does, to read the text the panel really shows.
jest.mock('react-native', () => jest.requireActual('react-native-web'));

/** All the text in `html`, tags stripped. */
const textOf = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '');

const panel = (step: number, kind: 'playing' | 'cleared' = 'playing') =>
  textOf(
    renderToStaticMarkup(
      <PracticeGuide
        lesson={LESSONS[step]}
        step={step}
        total={LESSONS.length}
        next={LESSONS[step + 1] ?? null}
        progress={{ kind }}
        onRetry={() => {}}
        onNext={() => {}}
        onClose={() => {}}
        panelAt={{}}
      />,
    ),
  );

describe('PracticeGuide (issue #314)', () => {
  it.each(LESSONS.map((l, i) => [l.title, i] as const))('%s: the panel says the goal and nothing more', (_, i) => {
    const l = LESSONS[i];
    expect(panel(i)).toBe(`${i + 1} / ${LESSONS.length}やり直すやめる🎯 ${l.goal}`);
  });

  it('shows no lesson title, explanation or tally while a lesson is played', () => {
    const text = panel(2);
    expect(text).not.toContain(LESSONS[2].title);
    expect(text).not.toContain('目標：');
    expect(text).not.toMatch(/\d\/\d/);
  });

  it('a cleared goal is ticked, and the next lesson is named as it comes', () => {
    const text = panel(0, 'cleared');
    expect(text).toContain(`✓ ${LESSONS[0].goal}`);
    expect(text).toContain(`次は「${LESSONS[1].title}」`);
  });
});
