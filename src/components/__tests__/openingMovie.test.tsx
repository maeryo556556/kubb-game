/**
 * @jest-environment jsdom
 */
// The opening movie: it shows full-screen with a skip mark, a tap skips it, it finishes by itself when
// the video ends (or errors, or stalls), and its sound follows the saved settings. expo-video is stood
// in for: the player it hands the component and the event listeners the component registers are recorded
// here, so the test can end the movie the way the native player would.

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

import { DEFAULT_SETTINGS } from '../../audio/settings';
import OpeningMovie, { openingSound } from '../OpeningMovie';

interface FakePlayer {
  loop: boolean;
  muted: boolean;
  volume: number;
  play: () => void;
  played: boolean;
}

const mockFake: {
  player: FakePlayer | null;
  listeners: Map<string, (payload?: unknown) => void>;
  savedSettings: string | null;
} = { player: null, listeners: new Map(), savedSettings: null };

jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none, Circle: none, Ellipse: none, Rect: none };
});
jest.mock('expo', () => ({
  useEventListener: (_player: unknown, event: string, handler: (payload?: unknown) => void) => {
    mockFake.listeners.set(event, handler);
  },
}));
jest.mock('expo-video', () => ({
  useVideoPlayer: (_source: unknown, setup?: (player: FakePlayer) => void) => {
    const player: FakePlayer = {
      loop: true,
      muted: false,
      volume: 1,
      played: false,
      play() {
        this.played = true;
      },
    };
    setup?.(player);
    mockFake.player = player;
    return player;
  },
  VideoView: () => null,
}));
jest.mock('../../audio/settingsFile', () => ({
  readSettings: () => mockFake.savedSettings,
  writeSettings: () => {},
}));


let root: Root;
let container: HTMLDivElement;
let done: number;

const open = () => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  done = 0;
  act(() => root.render(<OpeningMovie onDone={() => done++} />));
};

beforeEach(() => {
  jest.useFakeTimers();
  mockFake.player = null;
  mockFake.listeners.clear();
  mockFake.savedSettings = null;
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.useRealTimers();
});

describe('オープニングムービー', () => {
  it('全画面で再生が始まり、右下にスキップボタンが出る', () => {
    open();
    expect(mockFake.player?.played).toBe(true);
    expect(mockFake.player?.loop).toBe(false);
    expect(container.querySelector('[data-testid="opening-movie"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="スキップ"]')).not.toBeNull();
    expect(done).toBe(0);
  });

  it('タップでスキップしてタイトルへ進む', () => {
    open();
    const screen = container.querySelector('[data-testid="opening-movie"]') as HTMLElement;
    act(() => screen.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(done).toBe(1);
  });

  it('動画が終わると自動でタイトルへ進む', () => {
    open();
    act(() => mockFake.listeners.get('playToEnd')?.());
    expect(done).toBe(1);
  });

  it('再生エラーでもタイトルへ進む', () => {
    open();
    act(() => mockFake.listeners.get('statusChange')?.({ status: 'error' }));
    expect(done).toBe(1);
  });

  it('止まったままならウォッチドッグでタイトルへ進む', () => {
    open();
    act(() => jest.advanceTimersByTime(11_999));
    expect(done).toBe(0);
    act(() => jest.advanceTimersByTime(1));
    expect(done).toBe(1);
  });

  it('音の設定が両方OFFなら無音で再生する', () => {
    mockFake.savedSettings = JSON.stringify({ musicOn: false, effectsOn: false });
    open();
    expect(mockFake.player?.muted).toBe(true);
  });

  it('既定の設定では音ありで、音量は大きい方に合わせる（webでは自動再生のため無音）', () => {
    // This suite renders on the web, where the movie is muted so the browser lets it autoplay;
    // the native behaviour is openingSound's, checked directly.
    open();
    expect(mockFake.player?.muted).toBe(true);
    expect(mockFake.player?.volume).toBe(Math.max(DEFAULT_SETTINGS.music, DEFAULT_SETTINGS.effects));
    expect(openingSound(DEFAULT_SETTINGS, 'ios')).toEqual({
      muted: false,
      volume: Math.max(DEFAULT_SETTINGS.music, DEFAULT_SETTINGS.effects),
    });
    expect(openingSound({ ...DEFAULT_SETTINGS, musicOn: false }, 'ios')).toEqual({
      muted: false,
      volume: DEFAULT_SETTINGS.effects,
    });
    expect(openingSound({ ...DEFAULT_SETTINGS, musicOn: false, effectsOn: false }, 'ios').muted).toBe(true);
  });
});
