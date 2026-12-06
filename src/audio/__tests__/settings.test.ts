import { expect, test } from '@jest/globals';

import { DEFAULT_SOUND_SETTINGS, parseSoundSettings, serializeSoundSettings } from '../settings';

test('settings saved come back as they were', () => {
  const settings = { musicOn: false, music: 0.3, effectsOn: true, effects: 1 };
  expect(parseSoundSettings(serializeSoundSettings(settings))).toEqual(settings);
});

test('nothing saved, or something unreadable, gives the defaults', () => {
  expect(parseSoundSettings(null)).toEqual(DEFAULT_SOUND_SETTINGS);
  expect(parseSoundSettings('not json')).toEqual(DEFAULT_SOUND_SETTINGS);
  expect(parseSoundSettings('42')).toEqual(DEFAULT_SOUND_SETTINGS);
});

test('each broken setting falls back on its own, and volumes snap into range', () => {
  expect(parseSoundSettings('{"musicOn":"yes","music":7,"effectsOn":false,"effects":0.44}')).toEqual({
    musicOn: DEFAULT_SOUND_SETTINGS.musicOn,
    music: 1,
    effectsOn: false,
    effects: 0.4,
  });
  expect(parseSoundSettings('{"music":-1,"effects":null}')).toEqual({ ...DEFAULT_SOUND_SETTINGS, music: 0 });
});

test('settings saved with the old mute for everything keep the sound off, and their volumes', () => {
  expect(parseSoundSettings('{"muted":true,"music":0.3,"effects":0.6}')).toEqual({
    musicOn: false,
    music: 0.3,
    effectsOn: false,
    effects: 0.6,
  });
  expect(parseSoundSettings('{"muted":false,"music":0.3,"effects":0.6}')).toEqual({
    musicOn: true,
    music: 0.3,
    effectsOn: true,
    effects: 0.6,
  });
});
