// Issue #145: on the web, the game asks for an 'ambient' Audio Session so it does not stop other audio.
import { afterEach, expect, jest, test } from '@jest/globals';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: () => Promise.resolve(),
  createAudioPlayer: () => ({ playing: false, loop: false, volume: 1, play() {}, pause() {}, seekTo: () => Promise.resolve() }),
}));
jest.mock('../settingsFile', () => ({ readSettings: () => null, writeSettings: () => {} }));

const nav = navigator as { audioSession?: unknown };

afterEach(() => {
  delete nav.audioSession;
});

/** Starts the audio of a freshly loaded copy of the sound module, as the app does when it first renders. */
function startFreshAudio(): void {
  jest.isolateModules(() => {
    jest.requireActual<typeof import('../sound')>('../sound').startAudio();
  });
}

test('the Audio Session is made ambient where the browser has one', () => {
  const session = { type: 'auto' };
  nav.audioSession = session;
  startFreshAudio();
  expect(session.type).toBe('ambient');
});

test('a browser without the Audio Session API starts its audio as before', () => {
  expect(startFreshAudio).not.toThrow();
});

test('a browser that refuses the type starts its audio as before', () => {
  nav.audioSession = {
    set type(_: string) {
      throw new TypeError('unsupported');
    },
  };
  expect(startFreshAudio).not.toThrow();
});
