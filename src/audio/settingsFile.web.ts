// expo-file-system does not run on the web: the browser keeps the settings instead.
const KEY = 'kubb-game.sound-settings';

/** The sound settings as last saved, or null if they never were or cannot be read. */
export function readSettings(): string | null {
  try {
    return globalThis.localStorage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

/** Saves the sound settings; failing to keep them (private browsing) is not worth troubling the player with. */
export function writeSettings(text: string): void {
  try {
    globalThis.localStorage?.setItem(KEY, text);
  } catch {
    // The settings stay as set until the page closes.
  }
}
