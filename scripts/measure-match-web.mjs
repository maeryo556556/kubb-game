// Measures how smoothly a match runs in the web build on a phone (issue #218): starts a CPU match as an iPhone
// would (mobile user agent, 390×844 at a device pixel ratio of `dpr`, the CPU slowed `throttle` times), then aims,
// pulls and throws several times, and prints:
//
// - frame interval: the time from one frame to the next, mean and worst, and the frames per second. Chromium here
//   draws with software WebGL in its GPU process, so this includes the cost of filling every pixel: it says how the
//   canvas' size weighs, not how fast a phone's GPU is.
// - frame work: how long each frame's animation-frame callbacks run on the main thread, mean and worst.
// - where the main thread's time goes over the whole run, from a CPU profile: the physics (cannon-es), three's
//   rendering (the scene graph, culling, draw calls), React, the game's own per-frame code, and the rest.
// - the canvas' size in pixels, and the draw calls and triangles of a frame.
//
// The characters, pebbles and CPU play come from a fixed seed, so runs before and after a change that makes no new
// objects compare. Needs
// Playwright and the web build served at `url` (`npx expo export --platform web --no-minify`, then serve `dist`
// under /kubb-game/): the profile is split by function name.
//
//   node scripts/measure-match-web.mjs [url] [throws] [throttle] [dpr]

import { createRequire } from 'node:module';

const { chromium, devices } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:8081/kubb-game/';
const throws = Number(process.argv[3] ?? 4);
const throttle = Number(process.argv[4] ?? 4);
const dpr = Number(process.argv[5] ?? 3);
/** Where the pull starts: open grass right of the thrower, below the court. */
const PULL = { x: 290, y: 560, steps: 30, stepY: 6, stepX: -0.5 };

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const iphone = devices['iPhone 13'];
const page = await browser.newPage({
  userAgent: iphone.userAgent,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: dpr,
  isMobile: true,
});
await page.addInitScript(() => {
  // Every draw comes from the seed, three's object ids too: telling those apart by the call stack, as the other
  // measure scripts do, costs more than the frame it is measuring. The changes this compares make no objects.
  let seed = 218;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const log = { frames: [], draws: [], triangles: [], canvas: null, on: false };
  window.__matchLog = log;
  const raf = window.requestAnimationFrame.bind(window);
  let frame = null;
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const start = performance.now();
      cb(t);
      queueMicrotask(() => {
        if (!log.on) return;
        const ms = performance.now() - start;
        if (frame?.t === t) frame.entry[1] += ms;
        else {
          frame = { t, entry: [start, ms] };
          log.frames.push(frame.entry);
        }
      });
    });
  let draws = 0;
  let triangles = 0;
  const TRIANGLES = 4;
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const [name, countAt] of [
      ['drawElements', 1],
      ['drawArrays', 2],
    ]) {
      const draw = C.prototype[name];
      C.prototype[name] = function (...args) {
        draws++;
        if (args[0] === TRIANGLES) triangles += args[countAt] / 3;
        log.canvas = `${this.canvas.width}x${this.canvas.height}`;
        return draw.apply(this, args);
      };
    }
  }
  const count = () => {
    if (log.on && draws > 0) {
      log.draws.push(draws);
      log.triangles.push(triangles);
    }
    draws = 0;
    triangles = 0;
    raf(count);
  };
  raf(count);
});

await page.goto(url, { waitUntil: 'networkidle', timeout: 180_000 });
await page.getByText('CPU対戦', { exact: true }).click();
await page.getByText('決定', { exact: true }).click();
await page.getByText(/おまかせ/).click();
await page.getByText('メンバー確認へ', { exact: true }).click();
await page.getByText('試合開始', { exact: true }).click();
await page.waitForTimeout(4000);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
await page.waitForTimeout(1500);

await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Profiler.start');
await page.evaluate(() => (window.__matchLog.on = true));
for (let n = 0; n < throws; n++) {
  // Aiming: most of a match is spent looking at the court before a pull.
  await page.waitForTimeout(2000);
  await page.mouse.move(PULL.x, PULL.y);
  await page.mouse.down();
  for (let i = 1; i <= PULL.steps; i++) {
    await page.mouse.move(PULL.x + i * PULL.stepX, PULL.y - i * PULL.stepY);
    await page.waitForTimeout(33);
  }
  await page.waitForTimeout(800);
  await page.mouse.up();
  await page.waitForFunction(() => /次の投擲へ|のターンへ/.test(document.body.textContent ?? ''), null, {
    timeout: 20_000,
  }).catch(() => {});
  await page.waitForTimeout(800);
  await page.getByText(/次の/).first().click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1000);
}
const log = await page.evaluate(() => {
  window.__matchLog.on = false;
  return structuredClone(window.__matchLog);
});
const { profile } = await cdp.send('Profiler.stop');
await browser.close();

/** Profile categories, by the name of the innermost function on the stack that marks one. */
const CATEGORY = new Map([
  ['internalStep', 'physics (cannon-es)'],
  ['renderScene', 'render (three)'],
  ['projectObject', 'render (three)'],
  ['updateMatrixWorld', 'render (three)'],
  ['setProgram', 'render (three)'],
  ['performWorkOnRoot', 'React'],
  ['performWorkOnRootViaSchedulerTask', 'React'],
  ['flushSyncWorkAcrossRoots_impl', 'React'],
  ['commitRoot', 'React'],
  ['(garbage collector)', 'garbage collection'],
  ['(idle)', 'idle'],
  ['(program)', 'browser (not JS)'],
]);
const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const categoryOf = new Map();
const classify = (id) => {
  if (categoryOf.has(id)) return categoryOf.get(id);
  const name = nodes.get(id).callFrame.functionName;
  const own = CATEGORY.get(name);
  const up = parent.get(id);
  const found = own ?? (up === undefined ? null : classify(up));
  categoryOf.set(id, found);
  return found;
};
/** Whether a frame-loop callback is on the stack: what is not physics, rendering or React there is the game's. */
const inFrame = new Map();
const framed = (id) => {
  if (inFrame.has(id)) return inFrame.get(id);
  const name = nodes.get(id).callFrame.functionName;
  const up = parent.get(id);
  const found = name === 'loop' || (up !== undefined && framed(up));
  inFrame.set(id, found);
  return found;
};
const spent = new Map();
for (let i = 0; i < profile.samples.length; i++) {
  const id = profile.samples[i];
  const ms = (profile.timeDeltas[i + 1] ?? 0) / 1000;
  const category = classify(id) ?? (framed(id) ? 'game per-frame code (useFrame)' : 'other JS');
  spent.set(category, (spent.get(category) ?? 0) + ms);
}

const intervals = log.frames.slice(1).map(([t], i) => t - log.frames[i][0]);
const work = log.frames.map(([, ms]) => ms);
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const pct = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const ms = (v) => `${v.toFixed(1)} ms`;
const seconds = (log.frames.at(-1)[0] - log.frames[0][0]) / 1000;
console.log(`throws: ${throws}, CPU ${throttle}x slower, dpr ${dpr}, canvas ${log.canvas}, ${seconds.toFixed(0)} s`);
console.log(
  `frame interval: mean ${ms(mean(intervals))}, p95 ${ms(pct(intervals, 0.95))}, worst ${ms(Math.max(...intervals))}, ` +
    `${(intervals.length / seconds).toFixed(1)} fps, over 33 ms ${((100 * intervals.filter((v) => v > 33.4).length) / intervals.length).toFixed(0)}%`,
);
console.log(`frame work:     mean ${ms(mean(work))}, p95 ${ms(pct(work, 0.95))}, worst ${ms(Math.max(...work))}`);
console.log(`draw calls per frame ${mean(log.draws).toFixed(0)}, triangles ${mean(log.triangles).toFixed(0)}`);
const busy = [...spent].filter(([c]) => c !== 'idle').reduce((s, [, v]) => s + v, 0);
console.log(`main thread, busy ${(busy / 1000).toFixed(1)} s of ${seconds.toFixed(0)} s:`);
for (const [c, v] of [...spent].sort((a, b) => b[1] - a[1])) {
  if (c === 'idle') continue;
  console.log(`  ${c.padEnd(32)} ${(v / 1000).toFixed(2)} s  ${((100 * v) / busy).toFixed(0)}%`);
}
