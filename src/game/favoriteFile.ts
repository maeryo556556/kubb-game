import { File, Paths } from 'expo-file-system';

const file = () => new File(Paths.document, 'favorite-team.json');

/** The favorite team as last saved, or null if it never was or cannot be read. */
export function readFavoriteFile(): string | null {
  try {
    const f = file();
    return f.exists ? f.textSync() : null;
  } catch {
    return null;
  }
}

/** Saves the favorite team; failing to keep it is not worth troubling the player with. */
export function writeFavoriteFile(text: string): void {
  try {
    const f = file();
    if (!f.exists) f.create();
    f.write(text).catch(() => {});
  } catch {
    // The favorite stays as saved until the app closes.
  }
}
