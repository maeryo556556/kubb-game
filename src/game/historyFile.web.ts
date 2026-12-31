// expo-file-system does not run on the web: the browser keeps the match history instead.
const KEY = 'kubb-game.match-history';

/** The match history as last saved, or null if it never was or cannot be read. */
export function readHistory(): string | null {
  try {
    return globalThis.localStorage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

/** Saves the match history; failing to keep it (private browsing) is not worth troubling the player with. */
export function writeHistory(text: string): void {
  try {
    globalThis.localStorage?.setItem(KEY, text);
  } catch {
    // The history stays as shown until the page closes.
  }
}
