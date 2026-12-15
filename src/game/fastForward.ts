// Skipping the computer's turn (issue #330): its throws played to rest at once instead of in view.

import { Aim } from './court';
import { Match } from './Match';

/** The frame the physics is stepped by: the same fixed substeps run whatever the frame, so the throw plays out the same. */
const FRAME = 1 / 60;
/** More frames than any throw can take: the world judges a throw after FRAME_TIMEOUT of frames at the latest. */
const MAX_FRAMES = 60 * 30;

/**
 * Plays the throw in the air to rest in an instant and settles the match on it, without a sound or an impact told: the
 * same throw, judged the same way, as when it is watched. Does nothing unless a throw is in the air.
 */
export function playToRest(match: Match): void {
  if (match.phase !== 'flying') return;
  match.world.quietly(() => {
    for (let i = 0; i < MAX_FRAMES; i++) if (match.world.step(FRAME)) break;
  });
  match.settle();
}

/** Throws `aim` and plays it to rest at once, without a sound: a throw of the computer's turn skipped. */
export function skipThrow(match: Match, aim: Aim): void {
  match.world.quietly(() => match.throw(aim));
  playToRest(match);
}
