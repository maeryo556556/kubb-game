/// <reference types="node" />
// Renders every sound in src/audio/synth.ts to assets/sounds/<name>.wav (issue #99). Run it after changing
// a sound; src/audio/__tests__/synth.test.ts fails while the files and the code disagree.
//
//   npx tsc -p scripts/tsconfig.json && node scripts/out/scripts/make-sounds.js

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { SOUNDS, SoundFile, wav } from '../src/audio/synth';

const dir = join(__dirname, '..', '..', '..', 'assets', 'sounds');
mkdirSync(dir, { recursive: true });
for (const name of Object.keys(SOUNDS) as SoundFile[]) {
  const samples = SOUNDS[name]();
  writeFileSync(join(dir, `${name}.wav`), wav(samples));
  console.log(`${name}.wav  ${(samples.length / 22050).toFixed(2)} s`);
}
