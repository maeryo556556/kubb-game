/// <reference types="node" />
// Issue #99: the sound effects and jingles in assets/sounds/*.wav are rendered by src/audio/synth.ts, and nothing else.
import { expect, test } from '@jest/globals';
import { readFileSync } from 'fs';
import { join } from 'path';

import { APPLAUSE } from '../../game/applause';
import { RATE, SOUNDS, SoundFile, wav } from '../synth';

const names = Object.keys(SOUNDS) as SoundFile[];
const rendered = Object.fromEntries(names.map((n) => [n, SOUNDS[n]()])) as Record<SoundFile, Float32Array>;

test.each(names)('assets/sounds/%s.wav is what synth.ts renders (run scripts/make-sounds.ts after a change)', (name) => {
  const file = readFileSync(join(__dirname, '..', '..', '..', 'assets', 'sounds', `${name}.wav`));
  expect(Buffer.from(wav(rendered[name])).equals(file)).toBe(true);
});

test.each(names)('%s is heard, and never clips', (name) => {
  const s = rendered[name];
  const peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  expect(peak).toBeGreaterThan(0.5);
  expect(peak).toBeLessThanOrEqual(1);
  expect(s.every(Number.isFinite)).toBe(true);
});

test('the applause lasts as long as the spectators clap', () => {
  expect(rendered.applause.length / RATE).toBeGreaterThanOrEqual(APPLAUSE.seconds);
});

test('a WAV file is mono 16-bit PCM at the given rate, clamped', () => {
  const bytes = wav(new Float32Array([0, 1, -1, 2]), 8000);
  const view = new DataView(bytes.buffer);
  const text = (at: number) => String.fromCharCode(...bytes.slice(at, at + 4));
  expect([text(0), text(8), text(12), text(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
  expect(view.getUint32(4, true)).toBe(bytes.length - 8);
  expect(view.getUint16(20, true)).toBe(1);
  expect(view.getUint16(22, true)).toBe(1);
  expect(view.getUint32(24, true)).toBe(8000);
  expect(view.getUint16(34, true)).toBe(16);
  expect(view.getUint32(40, true)).toBe(8);
  expect([0, 1, 2, 3].map((i) => view.getInt16(44 + 2 * i, true))).toEqual([0, 32767, -32767, 32767]);
});

// Issue #233: the impacts start hard and ring on only briefly, as loud as before in their first moments.
test.each(['knock', 'fall', 'land'] as const)('%s hits at once and does not ring on', (name) => {
  const s = rendered[name];
  const peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const halfPeakAt = s.findIndex((v) => Math.abs(v) >= peak / 2) / RATE;
  expect(halfPeakAt).toBeLessThan(0.001);
  const quietFrom = s.length - [...s].reverse().findIndex((v) => Math.abs(v) > peak * 10 ** (-30 / 20));
  expect(quietFrom / RATE).toBeLessThan(0.3);
});
