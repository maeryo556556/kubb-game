import type { Character } from '../game/characters';

/** Mix a hex colour toward white by `amount` (0..1), keeping its hue. */
export function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v + (255 - v) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Colours for the disc behind a face icon. The roster panel is near-black, so
 * dark hair, hoods and masks used to melt into it at icon size. Each head now
 * sits on a disc in the character's own body colour, lightened so even the
 * darkest outfit separates from the panel, with a trim-coloured ring: the
 * silhouette reads first, and the colour itself becomes a name tag.
 */
export function faceBackdrop(character: Character): { disc: string; ring: string } {
  return {
    disc: lighten(character.colors.body, 0.45),
    ring: lighten(character.colors.trim, 0.15),
  };
}
