import { useEffect, useSyncExternalStore } from 'react';

import type { KubbWorld } from '../game/KubbWorld';
import type { Hit } from '../game/rules';
import type { TurnStart } from '../game/turnStart';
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
  /** The turn under way, chimed once as it starts (issue #190); null when no turn is being played. */
  turn: TurnStart | null;
}

/** Plays the game's music and sounds as it goes (issue #99). */
export function useGameAudio({ world, cheered, outcome, music, turn }: GameAudio): void {
  useEffect(() => startAudio(), []);
  useEffect(() => world.onSound((e) => playEffect(e.sound, e.strength)), [world]);
  useEffect(() => {
    if (cheered) playEffect('applause');
  }, [cheered]);
  useEffect(() => {
    if (outcome) playEffect(outcome);
  }, [outcome]);
  useEffect(() => playMusic(music), [music]);
  // Keyed on the turn, not the object: a re-render, or the menu closing over the turn, does not chime again.
  const turnKey = turn?.key;
  const cue = turn?.cue;
  useEffect(() => {
    if (turnKey && cue) playEffect(cue);
  }, [turnKey, cue]);
}

/** The sound settings, re-rendering when they change. */
export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(subscribeSoundSettings, getSoundSettings);
}
