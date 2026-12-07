// Counts what each canvas draws per frame in the web build (issue #173): draw calls and triangles, from a hook on
// WebGL's draw calls, on the team select (the face icons' canvas and the scene behind it) and in a match with the viking throwing. The
// characters, pebbles and CPU play come from a fixed seed, so runs before and after a change compare. Needs
// Playwright and the web build running (`npx expo start --web`). Frame times here are software WebGL's and say
// nothing about a phone's GPU: only the counts are worth comparing.
//
//   node scripts/measure-render-web.mjs [url] [shots dir]

import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:8081/kubb-game/';
const shots = process.argv[3];

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.addInitScript(() => {
  let seed = 173;
  const random = Math.random;
  Math.random = () => {
    if (new Error().stack?.includes('generateUUID')) return random();
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Per canvas: the draw calls and triangles of the frame being drawn, and of each frame drawn. */
  const counts = new Map();
  window.__render = { counts, frames: [] };
  const TRIANGLES = 4;
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const hook = (name, countAt, instancesAt) => {
      const draw = C.prototype[name];
      if (!draw) return;
      C.prototype[name] = function (...args) {
        const c = counts.get(this.canvas) ?? { draws: 0, triangles: 0 };
        counts.set(this.canvas, c);
        c.draws++;
        if (args[0] === TRIANGLES) c.triangles += (args[countAt] / 3) * (instancesAt === null ? 1 : args[instancesAt]);
        return draw.apply(this, args);
      };
    };
    hook('drawElements', 1, null);
    hook('drawArrays', 2, null);
    hook('drawElementsInstanced', 1, 4);
    hook('drawArraysInstanced', 2, 3);
  }
  const raf = window.requestAnimationFrame.bind(window);
  const tick = () => {
    const frame = [];
    for (const [canvas, c] of counts) {
      if (c.draws > 0) frame.push({ size: `${canvas.width}x${canvas.height}`, ...c });
      c.draws = 0;
      c.triangles = 0;
    }
    if (frame.length > 0) window.__render.frames.push(frame);
    raf(tick);
  };
  raf(tick);
});

/** The largest frame each canvas drew over the last `ms`. */
async function sample(label, ms = 1500) {
  await page.evaluate(() => (window.__render.frames = []));
  await page.waitForTimeout(ms);
  const frames = await page.evaluate(() => window.__render.frames);
  const most = new Map();
  for (const frame of frames) {
    for (const c of frame) {
      const was = most.get(c.size);
      if (!was || c.draws > was.draws) most.set(c.size, c);
    }
  }
  console.log(label);
  for (const c of most.values()) console.log(`  canvas ${c.size}: ${c.draws} draw calls, ${Math.round(c.triangles)} triangles`);
  return [...most.values()];
}

await page.goto(url, { waitUntil: 'networkidle', timeout: 180_000 });
await page.getByText('CPU対戦', { exact: true }).click();
await page.getByText('決定', { exact: true }).click();
await page.waitForTimeout(2500);
await sample('team select');
if (shots) await page.screenshot({ path: `${shots}/select.png` });
// The viking throws first: picked first, the rest of the team filled at random.
await page.getByLabel('ヴァイキング', { exact: true }).click();
await page.getByText(/おまかせ/).click();
await page.getByText('メンバー確認へ', { exact: true }).click();
await page.getByText('試合開始', { exact: true }).click();
await page.waitForTimeout(5000);
await sample('match');
if (shots) await page.screenshot({ path: `${shots}/match.png` });
await browser.close();
