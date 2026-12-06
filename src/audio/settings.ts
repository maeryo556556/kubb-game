// Issue #99: how loud the music and the sound effects play, and whether everything is muted. Kept between
// launches by settingsFile.

/** `music` and `effects` are volumes from 0 to 1, in steps of 1 / VOLUME_STEPS. */
export interface SoundSettings {
  muted: boolean;
  music: number;
  effects: number;
}

export const VOLUME_STEPS = 10;

/** The music sits under the effects, so it never gets in the way of the game. */
export const DEFAULT_SOUND_SETTINGS: SoundSettings = { muted: false, music: 0.5, effects: 0.8 };

/** `volume` snapped to the nearest step between 0 and 1. */
export function stepVolume(volume: number): number {
  return Math.round(Math.min(1, Math.max(0, volume)) * VOLUME_STEPS) / VOLUME_STEPS;
}

/** The settings saved as `text`, each one missing or broken falling back to its default. */
export function parseSoundSettings(text: string | null): SoundSettings {
  let saved: unknown = null;
  try {
    saved = text === null ? null : JSON.parse(text);
  } catch {
    saved = null;
  }
  const o = typeof saved === 'object' && saved !== null ? (saved as Record<string, unknown>) : {};
  const volume = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? stepVolume(v) : fallback);
  return {
    muted: typeof o.muted === 'boolean' ? o.muted : DEFAULT_SOUND_SETTINGS.muted,
    music: volume(o.music, DEFAULT_SOUND_SETTINGS.music),
    effects: volume(o.effects, DEFAULT_SOUND_SETTINGS.effects),
  };
}

export function serializeSoundSettings(settings: SoundSettings): string {
  return JSON.stringify(settings);
}
