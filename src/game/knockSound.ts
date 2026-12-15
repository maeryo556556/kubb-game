/**
 * Which knocks of wood on wood are heard in a throw (issue #329). A baton that comes to rest against a kubb or the king
 * touches it again and again as it rattles and rolls: each touch is a new contact, a few hundredths of a second
 * apart, so one hit knocked four to seven times in half a second. A pair's first knock is always heard; it knocks
 * again only as a hit of its own, long enough after and hard enough. Different pairs are different hits, each heard,
 * up to `perThrow` in one throw.
 */
export const KNOCK_SOUND = {
  /** Seconds after a pair's knock is heard before the same two can knock again: longer than a rattle. */
  cooldown: 0.35,
  /** Strength, 0 to 1, a pair's later knock needs to be heard: 0.4 is a 3.2 m/s contact, a hit rather than a rattle. */
  rebound: 0.4,
  /** The most knocks heard in one throw: a whole row scattering is heard, never a clatter. */
  perThrow: 6,
} as const;

/** Decides, knock by knock within one throw, which are heard. `reset` as each throw leaves the hand. */
export class KnockSounds {
  private readonly lastHeard = new Map<string, number>();
  private heard = 0;

  reset(): void {
    this.lastHeard.clear();
    this.heard = 0;
  }

  /**
   * Whether a knock between the bodies numbered `a` and `b` at `time` s with `strength` 0 to 1 is heard; if so, it
   * counts as that pair's last one heard.
   */
  hear(a: number, b: number, time: number, strength: number): boolean {
    if (this.heard >= KNOCK_SOUND.perThrow) return false;
    const pair = a < b ? `${a}-${b}` : `${b}-${a}`;
    const last = this.lastHeard.get(pair);
    if (last !== undefined && (time - last < KNOCK_SOUND.cooldown || strength < KNOCK_SOUND.rebound)) return false;
    this.lastHeard.set(pair, time);
    this.heard += 1;
    return true;
  }
}
