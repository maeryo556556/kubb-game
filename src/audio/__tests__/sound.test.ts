// Issue #115: leaving the app pauses the music and silences the effects; coming back resumes the music.
import { beforeAll, beforeEach, expect, jest, test } from '@jest/globals';
import { AppState, AppStateStatus } from 'react-native';

import { DEFAULT_SETTINGS } from '../settings';
import * as sound from '../sound';

interface FakePlayer {
  playing: boolean;
  loop: boolean;
  volume: number;
  /** How many times play() was called on this player. */
  plays: number;
  play: () => void;
  pause: () => void;
  seekTo: () => Promise<void>;
}

const mockCreated: FakePlayer[] = [];
let appState: AppStateStatus = 'active';
const appStateListeners: ((s: AppStateStatus) => void)[] = [];
let nowMock: ReturnType<typeof jest.spyOn>;

jest.mock('expo-audio', () => ({
  setAudioModeAsync: () => Promise.resolve(),
  createAudioPlayer: () => {
    const player: FakePlayer = {
      playing: false,
      loop: false,
      volume: 1,
      plays: 0,
      play() {
        this.playing = true;
        this.plays += 1;
      },
      pause() {
        this.playing = false;
      },
      seekTo: () => Promise.resolve(),
    };
    mockCreated.push(player);
    return player;
  },
}));

jest.mock('../settingsFile', () => ({ readSettings: () => null, writeSettings: () => {} }));

beforeAll(() => {
  jest.spyOn(AppState as { currentState: AppStateStatus }, 'currentState', 'get').mockImplementation(() => appState);
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: 'change', listener: (s: AppStateStatus) => void) => {
    appStateListeners.push(listener);
    return { remove: () => {} };
  }) as typeof AppState.addEventListener);
  // Each effect played is well apart from the last, so none is taken for a repeat.
  let now = 0;
  nowMock = jest.spyOn(Date, 'now').mockImplementation(() => (now += 1000));
  sound.startAudio();
});

/** Each test starts in front, with the default settings and nothing playing. */
beforeEach(() => {
  moveTo('active');
  sound.setSettings(DEFAULT_SETTINGS);
  sound.playMusic(null);
  for (const player of mockCreated) player.pause();
});

/** The menu tune and the stage tunes are the only players that loop; Tachikawa's is made second. */
const music = () => mockCreated.filter((p) => p.loop)[1];

function moveTo(state: AppStateStatus): void {
  appState = state;
  for (const listener of appStateListeners) listener(state);
}

test('the music pauses in the background and resumes in front', () => {
  sound.playMusic('tachikawa');
  expect(music().playing).toBe(true);
  moveTo('background');
  expect(music().playing).toBe(false);
  moveTo('active');
  expect(music().playing).toBe(true);
});

test('an inactive app is silent too', () => {
  sound.playMusic('tachikawa');
  moveTo('inactive');
  expect(music().playing).toBe(false);
});

test('coming back with the BGM off keeps the music off, and the settings are left as they were', () => {
  sound.playMusic('tachikawa');
  const musicOff = { ...DEFAULT_SETTINGS, musicOn: false };
  sound.setSettings(musicOff);
  expect(music().playing).toBe(false);
  moveTo('background');
  moveTo('active');
  expect(music().playing).toBe(false);
  expect(sound.getSettings()).toEqual(musicOff);
});

test('the BGM and the effects switch off and on each on their own', () => {
  sound.playMusic('tachikawa');
  sound.setSettings({ ...DEFAULT_SETTINGS, effectsOn: false });
  expect(music().playing).toBe(true);
  sound.playEffect('applause');
  expect(playing()).toEqual([music()]);

  sound.setSettings({ ...DEFAULT_SETTINGS, musicOn: false });
  expect(music().playing).toBe(false);
  sound.playEffect('applause');
  expect(playing()).toHaveLength(1);

  sound.setSettings(DEFAULT_SETTINGS);
  expect(music().playing).toBe(true);
});

const playing = () => mockCreated.filter((p) => p.playing);

test('no effect plays while away, and one already playing stops', () => {
  sound.playEffect('applause');
  expect(playing()).toHaveLength(1);
  moveTo('background');
  expect(playing()).toHaveLength(0);
  sound.playEffect('applause');
  expect(playing()).toHaveLength(0);
  moveTo('active');
  sound.playEffect('applause');
  expect(playing()).toHaveLength(1);
});

test('changing the settings while away does not start the music', () => {
  sound.playMusic('tachikawa');
  moveTo('background');
  sound.setSettings({ ...DEFAULT_SETTINGS, music: 1, effects: 1 });
  expect(music().playing).toBe(false);
});

/** Players are made effect by effect in EFFECTS order: swish (3 voices) first, then knock (4). */
const swishPlayers = () => mockCreated.slice(0, 3);
const knockPlayers = () => mockCreated.slice(3, 7);
const playsOf = (players: FakePlayer[]) => players.reduce((n, p) => n + p.plays, 0);

test('a knock is heard once a throw, however often the physics reports the contact', () => {
  const knocks = playsOf(knockPlayers());
  sound.playEffect('swish');
  for (let i = 0; i < 5; i++) sound.playEffect('knock', 0.9);
  expect(playsOf(knockPlayers())).toBe(knocks + 1);
  // The next throw opens the gate again: its first knock sounds, the rest do not.
  sound.playEffect('swish');
  for (let i = 0; i < 3; i++) sound.playEffect('knock', 0.9);
  expect(playsOf(knockPlayers())).toBe(knocks + 2);
});

test('every throw sounds, even one straight after the last, and a soft throw is not near-silent', () => {
  const swishes = playsOf(swishPlayers());
  // Throws at the very same moment: none is thinned out as a repeat of the last.
  nowMock.mockImplementation(() => 5000);
  try {
    sound.playEffect('swish', 0);
    sound.playEffect('swish', 0);
    sound.playEffect('swish', 0);
  } finally {
    let now = 10_000;
    nowMock.mockImplementation(() => (now += 1000));
  }
  expect(playsOf(swishPlayers())).toBe(swishes + 3);
  // Even at no strength the throw plays at a clearly audible share of its level.
  const sounding = swishPlayers().filter((p) => p.playing);
  expect(sounding.length).toBeGreaterThan(0);
  for (const p of sounding) expect(p.volume).toBeGreaterThan(0.25);
});

test('each stage plays its own tune, and switching stage stops the last one', () => {
  const tunes = mockCreated.filter((p) => p.loop);
  expect(tunes).toHaveLength(5);
  sound.playMusic('gotland');
  expect(playing()).toEqual([tunes[2]]);
  sound.playMusic('garden');
  expect(playing()).toEqual([tunes[4]]);
  sound.playMusic('menu');
  expect(playing()).toEqual([tunes[0]]);
});
