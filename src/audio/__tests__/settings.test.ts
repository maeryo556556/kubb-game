import { expect, test } from '@jest/globals';

import { DEFAULT_SOUND_SETTINGS, parseSoundSettings, serializeSoundSettings } from '../settings';

test('settings saved come back as they were', () => {
  const settings = { muted: true, music: 0.3, effects: 1 };
  expect(parseSoundSettings(serializeSoundSettings(settings))).toEqual(settings);
});

test('nothing saved, or something unreadable, gives the defaults', () => {
  expect(parseSoundSettings(null)).toEqual(DEFAULT_SOUND_SETTINGS);
  expect(parseSoundSettings('not json')).toEqual(DEFAULT_SOUND_SETTINGS);
  expect(parseSoundSettings('42')).toEqual(DEFAULT_SOUND_SETTINGS);
});

test('each broken setting falls back on its own, and volumes snap into range', () => {
  expect(parseSoundSettings('{"muted":"yes","music":7,"effects":0.44}')).toEqual({
    muted: DEFAULT_SOUND_SETTINGS.muted,
    music: 1,
    effects: 0.4,
  });
  expect(parseSoundSettings('{"music":-1,"effects":null}')).toEqual({ ...DEFAULT_SOUND_SETTINGS, music: 0 });
});
