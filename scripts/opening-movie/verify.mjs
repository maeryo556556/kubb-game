// Checks the finished movie, all of its frames, for what matters most in it: the same five kubbs from start to end,
// only two of them falling, and no other block of wood (a king, or a kubb out of nowhere) anywhere in the picture.
//
//   node scripts/opening-movie/verify.mjs [movie.mp4]
//
// The kubbs are counted in the MP4's own decoded pixels, as patches of their wood's colour. Each patch must then lie
// where the scene says a kubb is, so a kubb that moved, vanished or appeared in the film fails even if the count is
// right. Exits with 1 if any check fails.

import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

import { ROOT, shoot } from './stage.mjs';
import { FPS, FRAMES, HEIGHT, WIDTH } from './timeline.mjs';

const movie = process.argv[2] ?? join(ROOT, 'docs', 'opening-movie', 'kubb-3d-opening.mp4');

const KUBBS = 5;
const FALLING = [3, 4];
/** A patch of wood smaller than this (px) is a fleck of skin or of an edge; the smallest kubb covers over 2000. */
const MIN_PATCH = 500;
/** The title is drawn above this line and no kubb ever is; its gold is close to the wood's colour. */
const TITLE_BOTTOM = 270;
/** How far (px) a patch's edges may be from where the kubb is in the scene: soft edges and compression. */
const SLACK = 4;

const isWood = (r, g, b) => r > 120 && g < r * 0.87 && g > r * 0.72 && r > b * 1.93 && r < b * 2.9;

/** The boxes [left, top, right, bottom] of the patches of wood in a frame. */
function woodPatches(frame) {
  const seen = new Uint8Array(WIDTH * HEIGHT);
  const wood = (p) => !seen[p] && isWood(frame[p * 3], frame[p * 3 + 1], frame[p * 3 + 2]);
  const patches = [];
  for (let start = TITLE_BOTTOM * WIDTH; start < WIDTH * HEIGHT; start++) {
    if (!wood(start)) continue;
    const stack = [start];
    seen[start] = 1;
    const box = [WIDTH, HEIGHT, -1, -1];
    let size = 0;
    while (stack.length) {
      const p = stack.pop();
      const x = p % WIDTH;
      const y = (p - x) / WIDTH;
      size++;
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
      for (const [q, inside] of [[p - 1, x > 0], [p + 1, x < WIDTH - 1], [p - WIDTH, y > TITLE_BOTTOM], [p + WIDTH, y < HEIGHT - 1]]) {
        if (inside && wood(q)) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    if (size >= MIN_PATCH) patches.push(box);
  }
  return patches;
}

async function patchesOfMovie() {
  const ffmpeg = spawn('ffmpeg', ['-v', 'error', '-i', movie, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const size = WIDTH * HEIGHT * 3;
  const frame = Buffer.alloc(size);
  const found = [];
  let filled = 0;
  for await (const chunk of ffmpeg.stdout) {
    for (let at = 0; at < chunk.length; ) {
      const n = Math.min(size - filled, chunk.length - at);
      chunk.copy(frame, filled, at, at + n);
      filled += n;
      at += n;
      if (filled === size) {
        found.push(woodPatches(frame));
        filled = 0;
      }
    }
  }
  return found;
}

const join2 = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const matches = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= SLACK);

const scene = [];
const [film] = await Promise.all([
  patchesOfMovie(),
  shoot('inspect', Array.from({ length: FRAMES }, (_, i) => i / FPS), (kubbs, i) => void (scene[i] = kubbs)),
]);

const problems = [];
if (film.length !== FRAMES) problems.push(`the movie has ${film.length} frames, not ${FRAMES}`);
/** Frames in which the two falling kubbs touch on screen, and so make one patch. */
const touching = [];
film.forEach((patches, i) => {
  const left = [...patches];
  const take = (box) => {
    const at = left.findIndex((patch) => matches(patch, box));
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  };
  const boxes = scene[i].map(({ box }) => box);
  const missing = boxes.flatMap((box, k) => (take(box) ? [] : [k]));
  if (missing.join() === FALLING.join() && take(join2(boxes[FALLING[0]], boxes[FALLING[1]]))) {
    touching.push(i);
    missing.length = 0;
  }
  if (missing.length) problems.push(`frame ${i}: no kubb where #${missing.map((k) => k + 1)} should be ${JSON.stringify(missing.map((k) => boxes[k]))}`);
  if (left.length) problems.push(`frame ${i}: wood where no kubb is: ${JSON.stringify(left)}`);
});

for (let k = 0; k < KUBBS; k++) {
  const tilts = scene.map((kubbs) => kubbs[k].tilt);
  const moved = scene.some((kubbs) => kubbs[k].foot.some((v, i) => v !== scene[0][k].foot[i]));
  const falls = FALLING.includes(k);
  const [first, last, most] = [tilts[0], tilts.at(-1), Math.max(...tilts)];
  if (moved) problems.push(`kubb #${k + 1} leaves its place`);
  if (first > 0.01 || Math.abs(last - (falls ? 90 : 0)) > 0.01 || (!falls && most > 0.01)) problems.push(`kubb #${k + 1} tilts from ${first} to ${last} degrees`);
  const inView = Math.min(...scene.map((kubbs) => kubbs[k].inView));
  console.log(`kubb #${k + 1}: ${falls ? 'falls' : 'stands'}, tilt ${first.toFixed(0)} -> ${last.toFixed(0)} deg, never less than ${(inView * 100).toFixed(1)}% in view`);
}
if (scene.some((kubbs) => kubbs.length !== KUBBS)) problems.push(`the scene does not hold ${KUBBS} kubbs throughout`);

console.log(`${film.length} frames of the movie read; separate kubbs counted: ${film.length - touching.length} frames with ${KUBBS}`);
console.log(`frames where the two falling kubbs touch on screen, counted as one patch of both: ${touching.length ? touching.join(', ') : 'none'}`);
for (const problem of problems.slice(0, 20)) console.error(`FAILED ${problem}`);
console.log(problems.length ? `${problems.length} problems` : 'All checks passed');
process.exitCode = problems.length ? 1 : 0;
