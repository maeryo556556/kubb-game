/**
 * When an inkast kubb rolling on after landing is heard. A tumbling kubb meets the ground again and
 * again as it rolls, and a turn throws several in one after another, so heard at every contact the
 * rolling rattled on and on. It is heard once a throw, on the first landing that is still travelling,
 * and the audio layer keeps a minimum gap between throws (see sound.ts).
 */
export class RollSounds {
  private heard = false;

  reset(): void {
    this.heard = false;
  }

  /** Whether this landing's rolling is heard; only the first one of a throw is. */
  hear(): boolean {
    if (this.heard) return false;
    this.heard = true;
    return true;
  }
}
