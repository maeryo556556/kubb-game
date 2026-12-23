import { expect, test } from '@jest/globals';

import { DEFAULT_SETTINGS, parseSettings, serializeSettings } from '../settings';

test('settings saved come back as they were', () => {
  const settings = {
    musicOn: false,
    music: 0.3,
    effectsOn: true,
    effects: 1,
    hapticsOn: false,
    cpuAutoSkip: true,
    throwGuideDone: true,
    cpuDifficulty: 'strong' as const,
    turnLimit: 5 as const,
  };
  expect(parseSettings(serializeSettings(settings))).toEqual(settings);
});

test('nothing saved, or something unreadable, gives the defaults', () => {
  expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  expect(parseSettings('not json')).toEqual(DEFAULT_SETTINGS);
  expect(parseSettings('42')).toEqual(DEFAULT_SETTINGS);
});

test('each broken setting falls back on its own, and volumes snap into range', () => {
  expect(
    parseSettings('{"musicOn":"yes","music":7,"effectsOn":false,"effects":0.44,"hapticsOn":1,"cpuAutoSkip":"yes"}'),
  ).toEqual({
    ...DEFAULT_SETTINGS,
    musicOn: DEFAULT_SETTINGS.musicOn,
    music: 1,
    effectsOn: false,
    effects: 0.4,
  });
  expect(parseSettings('{"music":-1,"effects":null}')).toEqual({ ...DEFAULT_SETTINGS, music: 0 });
});

test('settings saved with the old mute for everything keep the sound off, and their volumes', () => {
  expect(parseSettings('{"muted":true,"music":0.3,"effects":0.6}')).toEqual({
    ...DEFAULT_SETTINGS,
    musicOn: false,
    music: 0.3,
    effectsOn: false,
    effects: 0.6,
  });
  expect(parseSettings('{"muted":false,"music":0.3,"effects":0.6}')).toEqual({
    ...DEFAULT_SETTINGS,
    musicOn: true,
    music: 0.3,
    effectsOn: true,
    effects: 0.6,
  });
});

test('settings saved before the buzz, the auto-skip and the guide take their defaults: buzz on, no auto-skip, guide unseen', () => {
  const saved = parseSettings('{"musicOn":true,"music":0.5,"effectsOn":true,"effects":0.8}');
  expect(saved.hapticsOn).toBe(true);
  expect(saved.cpuAutoSkip).toBe(false);
  expect(saved.throwGuideDone).toBe(false);
});

test('the CPU difficulty is kept, and a broken or missing one is normal (issue #377)', () => {
  expect(parseSettings('{"cpuDifficulty":"weak"}').cpuDifficulty).toBe('weak');
  expect(parseSettings('{"cpuDifficulty":"strong"}').cpuDifficulty).toBe('strong');
  expect(parseSettings('{"cpuDifficulty":"impossible"}').cpuDifficulty).toBe('normal');
  expect(parseSettings('{}').cpuDifficulty).toBe('normal');
});

test('the turn limit is kept, no limit included, and a broken or missing one is 10', () => {
  expect(parseSettings('{"turnLimit":5}').turnLimit).toBe(5);
  expect(parseSettings('{"turnLimit":10}').turnLimit).toBe(10);
  expect(parseSettings('{"turnLimit":null}').turnLimit).toBeNull();
  expect(parseSettings('{"turnLimit":7}').turnLimit).toBe(10);
  expect(parseSettings('{"turnLimit":"none"}').turnLimit).toBe(10);
  expect(parseSettings('{}').turnLimit).toBe(10);
});
