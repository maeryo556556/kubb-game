// Issue #99: the physics reports what should be heard, and the app plays a sound for each.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

import { BATONS_PER_TURN, INITIAL_AIM } from '../court';
import { aimAtKubb } from '../cpu';
import { SoundEvent } from '../KubbWorld';
import { Match } from '../Match';
import { endTurn, newMatch, resolveBaton } from '../rules';
import { runToRest } from './headless';

/** Freezes cannon-es's clock so it never drops substeps: the same throw plays out the same on any machine. */
beforeEach(() => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Plays one throw by `throwIt` to rest and returns the sounds it made, in order. */
function heard(match: Match, throwIt: () => void): SoundEvent[] {
  const sounds: SoundEvent[] = [];
  const stop = match.world.onSound((e) => sounds.push(e));
  throwIt();
  runToRest(match);
  stop();
  return sounds;
}

const kinds = (sounds: SoundEvent[]) => sounds.map((s) => s.sound);

test('a baton that fells a kubb swishes, knocks on wood, thuds down, and lands', () => {
  const match = new Match();
  const sounds = heard(match, () => match.throw(aimAtKubb(match, 'b2')));
  expect(match.hit).not.toBeNull();
  expect(kinds(sounds)[0]).toBe('swish');
  expect(kinds(sounds)).toEqual(expect.arrayContaining(['knock', 'fall', 'land']));
  for (const { strength } of sounds) {
    expect(strength).toBeGreaterThanOrEqual(0);
    expect(strength).toBeLessThanOrEqual(1);
  }
});

/** Team 1 to move, with b0, felled last turn, to throw in. */
function toThrowIn(): Match {
  let s = resolveBaton(newMatch(), ['b0'], false).state;
  for (let i = 1; i < BATONS_PER_TURN; i++) s = resolveBaton(s, [], false).state;
  const match = new Match();
  match.load({ rules: endTurn(s), moved: {}, off: ['b0'] });
  return match;
}

test('a kubb thrown in swishes, lands and rolls on, and knocks on nothing', () => {
  const match = toThrowIn();
  expect(match.throwing).toBe('inkast');
  const sounds = heard(match, () => match.throw({ ...INITIAL_AIM, power: 0.8 }));
  expect(kinds(sounds)[0]).toBe('swish');
  expect(kinds(sounds)).toEqual(expect.arrayContaining(['land', 'roll']));
  expect(kinds(sounds)).not.toContain('knock');
});

test('no one listening, or stopped listening, hears nothing', () => {
  const match = new Match();
  const sounds: SoundEvent[] = [];
  match.world.onSound((e) => sounds.push(e))();
  match.throw(aimAtKubb(match, 'b2'));
  runToRest(match);
  expect(sounds).toEqual([]);
});
