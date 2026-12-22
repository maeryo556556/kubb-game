/**
 * @jest-environment jsdom
 */
// Issues #330, #371: ⏭ skips the rest of the computer's turn outright; without it, the turn is played at its watched tempo.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import { Match } from '../../game/Match';
import { newMatch } from '../../game/rules';
import { CPU_MS, useCpuPlayer } from '../useCpuPlayer';

jest.mock('react-native', () => jest.requireActual('react-native-web'));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Cpu({ match, skip }: { match: Match; skip: boolean }) {
  useCpuPlayer(match, 1, skip);
  return null;
}

/** A match with the computer, team 1, to throw: the player's first turn is over. */
function cpuToMove(): Match {
  const m = new Match();
  m.load({ rules: { ...newMatch(), turn: 1 }, moved: {}, off: [] });
  return m;
}

let root: Root;
let host: HTMLElement;
beforeEach(() => {
  jest.useFakeTimers();
  host = document.createElement('div');
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  jest.useRealTimers();
});

/** Lets `ms` of the clock go by, effects and all. */
const pass = (ms: number) => {
  for (let t = 0; t < ms; t += 50) act(() => void jest.advanceTimersByTime(50));
};

describe('CPUのターンのスキップ (issues #330, #371)', () => {
  it('スキップしなければ、CPUは考えて狙いを見せてから投げる', () => {
    const m = cpuToMove();
    act(() => root.render(<Cpu match={m} skip={false} />));
    pass(CPU_MS.think + CPU_MS.showAim - 100);
    expect(m.phase).toBe('aiming');
    expect(m.rules.turn).toBe(1);
  });

  it('スキップすると、タイマーを進めなくてもその場でCPUのターンが終わり、自分の番になる', () => {
    const m = cpuToMove();
    act(() => root.render(<Cpu match={m} skip />));
    // No clock passes at all: a skip, not a fast-forward.
    expect(m.rules.turn === 0 || m.phase === 'over').toBe(true);
  });

  it('見ている途中でスキップしても、残りがその場で終わる', () => {
    const m = cpuToMove();
    act(() => root.render(<Cpu match={m} skip={false} />));
    pass(CPU_MS.think + CPU_MS.showAim + 100);
    expect(m.phase).toBe('flying');
    act(() => root.render(<Cpu match={m} skip />));
    expect(m.rules.turn === 0 || m.phase === 'over').toBe(true);
  });

  it('自分の番では何もしない', () => {
    const m = new Match();
    act(() => root.render(<Cpu match={m} skip />));
    pass(2000);
    expect(m.phase).toBe('aiming');
    expect(m.rules.turn).toBe(0);
  });
});
