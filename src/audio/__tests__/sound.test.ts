// Issue #115: leaving the app pauses the music and silences the effects; coming back resumes the music.
import { beforeAll, beforeEach, expect, jest, test } from '@jest/globals';
import { AppState, AppStateStatus } from 'react-native';

import { DEFAULT_SOUND_SETTINGS } from '../settings';
import * as sound from '../sound';

interface FakePlayer {
  playing: boolean;
  loop: boolean;
  volume: number;
  play: () => void;
  pause: () => void;
  seekTo: () => Promise<void>;
}

const mockCreated: FakePlayer[] = [];
let appState: AppStateStatus = 'active';
const appStateListeners: ((s: AppStateStatus) => void)[] = [];

jest.mock('expo-audio', () => ({
  setAudioModeAsync: () => Promise.resolve(),
  createAudioPlayer: () => {
    const player: FakePlayer = {
      playing: false,
      loop: false,
      volume: 1,
      play() {
        this.playing = true;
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
  jest.spyOn(Date, 'now').mockImplementation(() => (now += 1000));
  sound.startAudio();
});

/** Each test starts in front, with the default settings and nothing playing. */
beforeEach(() => {
  moveTo('active');
  sound.setSoundSettings(DEFAULT_SOUND_SETTINGS);
  sound.playMusic(null);
  for (const player of mockCreated) player.pause();
});

/** The menu tune and the match tune are the only players that loop; the match tune is made second. */
const music = () => mockCreated.filter((p) => p.loop)[1];

function moveTo(state: AppStateStatus): void {
  appState = state;
  for (const listener of appStateListeners) listener(state);
}

test('the music pauses in the background and resumes in front', () => {
  sound.playMusic('match');
  expect(music().playing).toBe(true);
  moveTo('background');
  expect(music().playing).toBe(false);
  moveTo('active');
  expect(music().playing).toBe(true);
});

test('an inactive app is silent too', () => {
  sound.playMusic('match');
  moveTo('inactive');
  expect(music().playing).toBe(false);
});

test('coming back with the BGM off keeps the music off, and the settings are left as they were', () => {
  sound.playMusic('match');
  const musicOff = { ...DEFAULT_SOUND_SETTINGS, musicOn: false };
  sound.setSoundSettings(musicOff);
  expect(music().playing).toBe(false);
  moveTo('background');
  moveTo('active');
  expect(music().playing).toBe(false);
  expect(sound.getSoundSettings()).toEqual(musicOff);
});

test('the BGM and the effects switch off and on each on their own', () => {
  sound.playMusic('match');
  sound.setSoundSettings({ ...DEFAULT_SOUND_SETTINGS, effectsOn: false });
  expect(music().playing).toBe(true);
  sound.playEffect('applause');
  expect(playing()).toEqual([music()]);

  sound.setSoundSettings({ ...DEFAULT_SOUND_SETTINGS, musicOn: false });
  expect(music().playing).toBe(false);
  sound.playEffect('applause');
  expect(playing()).toHaveLength(1);

  sound.setSoundSettings(DEFAULT_SOUND_SETTINGS);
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
  sound.playMusic('match');
  moveTo('background');
  sound.setSoundSettings({ musicOn: true, music: 1, effectsOn: true, effects: 1 });
  expect(music().playing).toBe(false);
});
