/**
 * When what was thrown, a baton (issue #297) or a kubb thrown in (issue #308), is heard landing again after the first
 * time in a throw. Every time an end of it comes down as it tumbles is a new contact with the ground, so without this
 * one throw could thud a dozen times in half a second on snow. The first landing is always heard; later ones only when they are a bounce of their own: long enough
 * after the last one heard, and hard enough.
 */
export const LAND_SOUND = {
  /** Seconds after a landing is heard before the next can be: shorter than a real bounce, longer than a rattle. */
  cooldown: 0.3,
  /** Strength, 0 to 1, a later landing needs to be heard: 0.4 is a 4 m/s contact, a bounce rather than a settle. */
  rebound: 0.4,
} as const;

/** Decides, landing by landing within one throw, which are heard. `reset` as each throw leaves the hand. */
export class LandSounds {
  private lastHeard: number | null = null;

  reset(): void {
    this.lastHeard = null;
  }

  /** Whether a landing at `time` s with `strength` 0 to 1 is heard; if so, it counts as the last one heard. */
  hear(time: number, strength: number): boolean {
    const heard =
      this.lastHeard === null || (time - this.lastHeard >= LAND_SOUND.cooldown && strength >= LAND_SOUND.rebound);
    if (heard) this.lastHeard = time;
    return heard;
  }
}
