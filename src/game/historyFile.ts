import { File, Paths } from 'expo-file-system';

const file = () => new File(Paths.document, 'match-history.json');

/** The match history as last saved, or null if it never was or cannot be read. */
export function readHistory(): string | null {
  try {
    const f = file();
    return f.exists ? f.textSync() : null;
  } catch {
    return null;
  }
}

/** Saves the match history; failing to keep it is not worth troubling the player with. */
export function writeHistory(text: string): void {
  try {
    const f = file();
    if (!f.exists) f.create();
    f.write(text).catch(() => {});
  } catch {
    // The history stays as shown until the app closes.
  }
}
