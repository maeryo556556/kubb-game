// expo-file-system does not run on the web: the browser keeps the favorite team instead.
const KEY = 'kubb-game.favorite-team';

/** The favorite team as last saved, or null if it never was or cannot be read. */
export function readFavoriteFile(): string | null {
  try {
    return globalThis.localStorage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

/** Saves the favorite team; failing to keep it (private browsing) is not worth troubling the player with. */
export function writeFavoriteFile(text: string): void {
  try {
    globalThis.localStorage?.setItem(KEY, text);
  } catch {
    // The favorite stays as saved until the page closes.
  }
}
