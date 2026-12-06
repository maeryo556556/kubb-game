import { File, Paths } from 'expo-file-system';

const file = () => new File(Paths.document, 'sound-settings.json');

/** The sound settings as last saved, or null if they never were or cannot be read. */
export function readSettings(): string | null {
  try {
    const f = file();
    return f.exists ? f.textSync() : null;
  } catch {
    return null;
  }
}

/** Saves the sound settings; failing to keep them is not worth troubling the player with. */
export function writeSettings(text: string): void {
  try {
    const f = file();
    if (!f.exists) f.create();
    f.write(text).catch(() => {});
  } catch {
    // The settings stay as set until the app closes.
  }
}
