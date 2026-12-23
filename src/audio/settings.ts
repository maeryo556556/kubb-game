// The player's settings, kept between launches by settingsFile: how loud the music and the sound effects play
// (issues #99, #139), whether the device buzzes in the hand, whether the computer's turns are skipped without
// being asked, and whether the first throw's guide has done its work.

import type { CpuDifficulty } from '../game/cpu';

/**
 * `music` and `effects` are volumes from 0 to 1, in steps of 1 / VOLUME_STEPS; each plays only while it is on.
 * `hapticsOn` buzzes on taps, throws and hits. `cpuAutoSkip` skips every CPU turn outright, as ⏭ does for one.
 * `throwGuideDone` is set by the player's first baton throw, after which the pull guide never shows again.
 * `cpuDifficulty` is how strong the computer opponent is, chosen as a CPU match starts, not in the
 * settings panel; it is kept here so the next match starts from the last choice.
 * `turnLimit` is the turns each team gets, chosen as a match starts (5, 10, or null for no limit),
 * likewise kept for the next match.
 */
export type TurnLimitChoice = 5 | 10 | null;
export interface GameSettings {
  musicOn: boolean;
  music: number;
  effectsOn: boolean;
  effects: number;
  hapticsOn: boolean;
  cpuAutoSkip: boolean;
  throwGuideDone: boolean;
  cpuDifficulty: CpuDifficulty;
  turnLimit: TurnLimitChoice;
}

export const VOLUME_STEPS = 10;

/** The music sits under the effects, so it never gets in the way of the game. */
export const DEFAULT_SETTINGS: GameSettings = {
  musicOn: true,
  music: 0.5,
  effectsOn: true,
  effects: 0.8,
  hapticsOn: true,
  cpuAutoSkip: false,
  throwGuideDone: false,
  cpuDifficulty: 'normal',
  turnLimit: 10,
};

/** `volume` snapped to the nearest step between 0 and 1. */
export function stepVolume(volume: number): number {
  return Math.round(Math.min(1, Math.max(0, volume)) * VOLUME_STEPS) / VOLUME_STEPS;
}

/**
 * The settings saved as `text`, each one missing or broken falling back to its default. Settings saved before
 * issue #139 carry one `muted` for everything: it switches both sounds off. Settings saved before the buzz, the
 * auto-skip and the guide existed simply take their defaults.
 */
export function parseSettings(text: string | null): GameSettings {
  let saved: unknown = null;
  try {
    saved = text === null ? null : JSON.parse(text);
  } catch {
    saved = null;
  }
  const o = typeof saved === 'object' && saved !== null ? (saved as Record<string, unknown>) : {};
  const volume = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? stepVolume(v) : fallback);
  const legacyOn = typeof o.muted === 'boolean' ? !o.muted : undefined;
  const on = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : (legacyOn ?? fallback));
  const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  return {
    musicOn: on(o.musicOn, DEFAULT_SETTINGS.musicOn),
    music: volume(o.music, DEFAULT_SETTINGS.music),
    effectsOn: on(o.effectsOn, DEFAULT_SETTINGS.effectsOn),
    effects: volume(o.effects, DEFAULT_SETTINGS.effects),
    hapticsOn: flag(o.hapticsOn, DEFAULT_SETTINGS.hapticsOn),
    cpuAutoSkip: flag(o.cpuAutoSkip, DEFAULT_SETTINGS.cpuAutoSkip),
    throwGuideDone: flag(o.throwGuideDone, DEFAULT_SETTINGS.throwGuideDone),
    cpuDifficulty:
      o.cpuDifficulty === 'weak' || o.cpuDifficulty === 'strong' ? o.cpuDifficulty : DEFAULT_SETTINGS.cpuDifficulty,
    // null is a choice (no limit), not a missing value: only 5, 10 and null are kept.
    turnLimit: o.turnLimit === 5 || o.turnLimit === null ? o.turnLimit : DEFAULT_SETTINGS.turnLimit,
  };
}

export function serializeSettings(settings: GameSettings): string {
  return JSON.stringify(settings);
}
