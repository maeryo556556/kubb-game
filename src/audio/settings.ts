// Issue #99: how loud the music and the sound effects play. Issue #139: each can be switched off on its own.
// Kept between launches by settingsFile.

/** `music` and `effects` are volumes from 0 to 1, in steps of 1 / VOLUME_STEPS; each plays only while it is on. */
export interface SoundSettings {
  musicOn: boolean;
  music: number;
  effectsOn: boolean;
  effects: number;
}

export const VOLUME_STEPS = 10;

/** The music sits under the effects, so it never gets in the way of the game. */
export const DEFAULT_SOUND_SETTINGS: SoundSettings = { musicOn: true, music: 0.5, effectsOn: true, effects: 0.8 };

/** `volume` snapped to the nearest step between 0 and 1. */
export function stepVolume(volume: number): number {
  return Math.round(Math.min(1, Math.max(0, volume)) * VOLUME_STEPS) / VOLUME_STEPS;
}

/**
 * The settings saved as `text`, each one missing or broken falling back to its default. Settings saved before
 * issue #139 carry one `muted` for everything: it switches both off.
 */
export function parseSoundSettings(text: string | null): SoundSettings {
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
  return {
    musicOn: on(o.musicOn, DEFAULT_SOUND_SETTINGS.musicOn),
    music: volume(o.music, DEFAULT_SOUND_SETTINGS.music),
    effectsOn: on(o.effectsOn, DEFAULT_SOUND_SETTINGS.effectsOn),
    effects: volume(o.effects, DEFAULT_SOUND_SETTINGS.effects),
  };
}

export function serializeSoundSettings(settings: SoundSettings): string {
  return JSON.stringify(settings);
}
