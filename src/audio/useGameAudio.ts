import { useEffect, useSyncExternalStore } from 'react';

import type { KubbWorld } from '../game/KubbWorld';
import type { Hit } from '../game/rules';
import { Effect, Music, getSoundSettings, playEffect, playMusic, startAudio, subscribeSoundSettings } from './sound';
import { SoundSettings } from './settings';

interface GameAudio {
  /** The world being played: every sound its physics makes is played. */
  world: KubbWorld;
  /** A hit the watching team is applauding, or null; each new one is applauded aloud. */
  cheered: Hit | null;
  /** The jingle for how the match just ended, or null while it goes on. */
  outcome: Extract<Effect, 'win' | 'lose'> | null;
  /** The tune to loop, or null for none. */
  music: Music | null;
}

/** Plays the game's music and sounds as it goes (issue #99). */
export function useGameAudio({ world, cheered, outcome, music }: GameAudio): void {
  useEffect(() => startAudio(), []);
  useEffect(() => world.onSound((e) => playEffect(e.sound, e.strength)), [world]);
  useEffect(() => {
    if (cheered) playEffect('applause');
  }, [cheered]);
  useEffect(() => {
    if (outcome) playEffect(outcome);
  }, [outcome]);
  useEffect(() => playMusic(music), [music]);
}

/** The sound settings, re-rendering when they change. */
export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(subscribeSoundSettings, getSoundSettings);
}
