// Makes the opening movie: draws every frame of scene.js in headless Chromium, mixes the game's own music and sound
// effects under them, and writes docs/opening-movie/kubb-3d-opening.mp4. The same input draws the same frames.
//
//   npm ci && node scripts/opening-movie/render.mjs [out.mp4]
//
// Needs Playwright (with its Chromium) and ffmpeg. Run verify.mjs on the result after any change.

import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { ROOT, shoot } from './stage.mjs';
import { DURATION, FPS, FRAMES, TIMES } from './timeline.mjs';

const out = process.argv[2] ?? join(ROOT, 'docs', 'opening-movie', 'kubb-3d-opening.mp4');

/** [file in assets/sounds, when it starts (s), its level]. */
const SOUNDS = [
  ['bgm-menu.mp3', 0, 0.5],
  ['swish.wav', TIMES.release - 0.08, 1],
  ['knock.wav', TIMES.hits[0], 1.7],
  ['knock.wav', TIMES.hits[1], 1.5],
  ['fall.wav', TIMES.hits[0] + TIMES.fallS, 0.6],
  ['fall.wav', TIMES.hits[1] + TIMES.fallS, 0.6],
  ['land.wav', TIMES.batonLands, 0.35],
  ['applause.wav', TIMES.cheer + 0.1, 0.9],
];

const work = mkdtempSync(join(tmpdir(), 'kubb-opening-'));
try {
  const times = Array.from({ length: FRAMES }, (_, i) => i / FPS);
  await shoot('draw', times, (url, i) => {
    writeFileSync(join(work, `${String(i).padStart(4, '0')}.png`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  });

  const mix = SOUNDS.map(([, at, gain], i) => {
    const delay = Math.round(at * 1000);
    return `[${i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${gain},adelay=${delay}:all=1[a${i}]`;
  });
  const all = SOUNDS.map((_, i) => `[a${i}]`).join('');
  const filter = [
    '[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]',
    ...mix,
    `${all}amix=inputs=${SOUNDS.length}:normalize=0,alimiter=limit=0.8:level=0,atrim=0:${DURATION},afade=t=out:st=${DURATION - 1}:d=1[a]`,
  ].join(';');
  mkdirSync(dirname(out), { recursive: true });
  const { status } = spawnSync(
    'ffmpeg',
    [
      '-y', '-v', 'error',
      '-framerate', String(FPS), '-i', join(work, '%04d.png'),
      ...SOUNDS.flatMap(([file]) => ['-i', join(ROOT, 'assets', 'sounds', file)]),
      '-filter_complex', filter, '-map', '[v]', '-map', '[a]',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '20',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:a', 'aac', '-b:a', '192k', '-map_metadata', '-1', '-movflags', '+faststart',
      '-t', String(DURATION), out,
    ],
    { stdio: 'inherit' },
  );
  if (status !== 0) throw new Error('ffmpeg failed');
  console.log(out);
} finally {
  rmSync(work, { recursive: true, force: true });
}
