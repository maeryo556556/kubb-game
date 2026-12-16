import { describe, expect, test } from '@jest/globals';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';

// Issue #345: rooms are joined by their code only. No share URL is made, and the page's address (`?room=`) is neither
// read to enter a room nor written to keep one. The jest build compiles `typeof window` away, so a scenario cannot see
// the web path run; this checks the app's source for it instead.

const ROOT = join(__dirname, '../../..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const APP_SOURCES = [join(ROOT, 'App.tsx'), ...sources(join(ROOT, 'src'))];

describe('no room share URL (issue #345)', () => {
  test('the app source is found', () => {
    expect(APP_SOURCES.length).toBeGreaterThan(20);
  });

  test('no app code reads or writes the page address, or makes a ?room= URL', () => {
    const offenders = APP_SOURCES.filter((path) =>
      /\blocation\.(href|search|origin|pathname)|searchParams|URLSearchParams|history\.(replaceState|pushState)|\?room=/.test(
        readFileSync(path, 'utf8'),
      ),
    ).map((path) => relative(ROOT, path));
    expect(offenders).toEqual([]);
  });
});
