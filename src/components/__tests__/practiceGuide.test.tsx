import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { LESSONS } from '../../game/tutorial';
import { PracticeGuide } from '../PracticeGuide';

// Render through react-native-web, as the web build does, to read the text the panel really shows.
jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none, Circle: none, Ellipse: none, Rect: none };
});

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
    expect(panel(i)).toBe(`${i + 1} / ${LESSONS.length}やり直すやめる${l.goal}`);
  });

  it('shows no lesson title, explanation or tally while a lesson is played', () => {
    const text = panel(2);
    expect(text).not.toContain(LESSONS[2].title);
    expect(text).not.toContain('目標：');
    expect(text).not.toMatch(/\d\/\d/);
  });

  it('a cleared goal is ticked, and the next lesson is named as it comes', () => {
    const text = panel(0, 'cleared');
    expect(text).toContain(`✓${LESSONS[0].goal}`);
    expect(text).toContain(`次は「${LESSONS[1].title}」`);
  });
});

describe('PracticeGuide opening close-up (A′)', () => {
  it('folds the panel to step and やめる, and says the name with its role', () => {
    const shot = LESSONS[0].shots[0];
    const text = textOf(
      renderToStaticMarkup(
        <PracticeGuide
          lesson={LESSONS[0]}
          step={0}
          total={LESSONS.length}
          next={LESSONS[1]}
          progress={{ kind: 'playing' }}
          onRetry={() => {}}
          intro={shot}
          onAdvanceIntro={() => {}}
          onReplay={() => {}}
          onNext={() => {}}
          onClose={() => {}}
          panelAt={{}}
        />,
      ),
    );
    expect(text).toContain(`1 / ${LESSONS.length}`);
    expect(text).toContain('やめる');
    expect(text).not.toContain('やり直す');
    expect(text).not.toContain(LESSONS[0].goal);
    expect(text).toContain(shot.name);
    expect(text).toContain(shot.role);
    // No 「タップで次へ」 written on it: the tap still advances, the words are gone.
    expect(text).not.toContain('タップで次へ');
  });
});
