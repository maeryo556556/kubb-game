// Issue #297: a baton tumbling or rattling on the ground lands once to the ear, not a dozen times.
import { describe, expect, it } from '@jest/globals';

import { INITIAL_AIM } from '../court';
import { aimAtKubb } from '../cpu';
import { LAND_SOUND, LandSounds } from '../landSound';
import { Match } from '../Match';
import { batonsForTurn, endTurn, newMatch, resolveBaton } from '../rules';
import { GROUNDS } from '../stages';
import { runToRest, seeded } from './headless';

describe('LandSounds', () => {
  it('最初の着地は弱くても鳴る', () => {
    expect(new LandSounds().hear(0.5, 0.15)).toBe(true);
  });

  it('クールダウン中の着地は強くても鳴らない', () => {
    const lands = new LandSounds();
    lands.hear(0.5, 0.8);
    expect(lands.hear(0.5 + LAND_SOUND.cooldown - 0.01, 1)).toBe(false);
  });

  it('クールダウン後は、バウンドと言える強さなら鳴り、小刻みな接触は鳴らない', () => {
    const lands = new LandSounds();
    lands.hear(0.5, 0.8);
    const later = 0.5 + LAND_SOUND.cooldown;
    expect(lands.hear(later, LAND_SOUND.rebound - 0.01)).toBe(false);
    expect(lands.hear(later, LAND_SOUND.rebound)).toBe(true);
    // The cooldown runs from the last landing heard.
    expect(lands.hear(later + LAND_SOUND.cooldown - 0.01, 1)).toBe(false);
  });

  it('reset で次の投擲の最初の着地はまた鳴る', () => {
    const lands = new LandSounds();
    lands.hear(0.5, 0.8);
    lands.reset();
    expect(lands.hear(0.51, 0.15)).toBe(true);
  });
});

/** The sounds of one throw played to rest, with the simulated time each was made at. */
function throwHeard(match: Match, throwIt: () => void) {
  const world = (match.world as unknown as { simTime: number });
  const sounds: { sound: string; strength: number; at: number }[] = [];
  const stop = match.world.onSound((e) => sounds.push({ ...e, at: world.simTime }));
  throwIt();
  runToRest(match);
  stop();
  return sounds;
}

describe('投げたカストピンナの着地音 (issue #297)', () => {
  it.each(Object.values(GROUNDS).map((g) => [g.id, g] as const))('%s: 着地は必ず1回鳴り、連打しない', (_, ground) => {
    const random = seeded(7);
    for (let i = 0; i < 12; i++) {
      const match = new Match();
      match.world.setGround(ground);
      match.world.standAt((random() - 0.5) * 2);
      const sounds = throwHeard(match, () =>
        match.throw({ ...INITIAL_AIM, power: 0.3 + random() * 0.7, yaw: (random() - 0.5) * 0.3 }),
      );
      const lands = sounds.filter((s) => s.sound === 'land');
      expect(lands.length).toBeGreaterThanOrEqual(1);
      for (let j = 1; j < lands.length; j++) {
        expect(lands[j].at - lands[j - 1].at).toBeGreaterThanOrEqual(LAND_SOUND.cooldown - 1e-9);
        expect(lands[j].strength).toBeGreaterThanOrEqual(LAND_SOUND.rebound);
      }
    }
  });

  it('クッブに当たった音（knock）と倒れる音（fall）は消さない', () => {
    const match = new Match();
    const kinds = throwHeard(match, () => match.throw(aimAtKubb(match, 'b2'))).map((s) => s.sound);
    expect(match.hit).not.toBeNull();
    expect(kinds).toEqual(expect.arrayContaining(['swish', 'knock', 'fall', 'land']));
  });
});

/** Team 1 to move, with b0, felled last turn, to throw in, on `ground`. */
function toThrowIn(ground: (typeof GROUNDS)[keyof typeof GROUNDS]): Match {
  let s = resolveBaton(newMatch(), ['b0'], false).state;
  for (let i = 1; i < batonsForTurn(1); i++) s = resolveBaton(s, [], false).state;
  const match = new Match();
  match.world.setGround(ground);
  match.load({ rules: endTurn(s), moved: {}, off: ['b0'] });
  return match;
}

describe('インカストしたクッブの着地音 (issue #308)', () => {
  it.each(Object.values(GROUNDS).map((g) => [g.id, g] as const))(
    '%s: 着地は必ず1回鳴り、連打せず、転がる音も1回残る',
    (_, ground) => {
      const random = seeded(3);
      let total = 0;
      for (let i = 0; i < 12; i++) {
        const match = toThrowIn(ground);
        expect(match.throwing).toBe('inkast');
        match.world.standAt((random() - 0.5) * 2);
        const sounds = throwHeard(match, () =>
          match.throw({ ...INITIAL_AIM, power: 0.4 + random() * 0.6, yaw: (random() - 0.5) * 0.3 }),
        );
        const lands = sounds.filter((s) => s.sound === 'land');
        expect(lands.length).toBeGreaterThanOrEqual(1);
        for (let j = 1; j < lands.length; j++) {
          expect(lands[j].at - lands[j - 1].at).toBeGreaterThanOrEqual(LAND_SOUND.cooldown - 1e-9);
          expect(lands[j].strength).toBeGreaterThanOrEqual(LAND_SOUND.rebound);
        }
        expect(sounds.filter((s) => s.sound === 'roll')).toHaveLength(1);
        total += lands.length;
      }
      // Snow rattled 8 landings a throw on average before (issue #308); a bounce or two at most is left now.
      expect(total / 12).toBeLessThanOrEqual(2.5);
    },
  );
});
