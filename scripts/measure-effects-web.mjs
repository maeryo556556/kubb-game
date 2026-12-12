// Measures the moments the match measure (`measure-match-web.mjs`) never reaches (issue #243), on a phone as that one
// has it (mobile user agent, 390×844 at a device pixel ratio of `dpr`, the CPU slowed `throttle` times):
//
// - the title menu standing still;
// - the first seconds of a match started from ランダム対戦, with where the main thread's time went, from a CPU profile:
//   the cast is mounted and baked and the shaders of what the court first shows are compiled then;
// - the first lesson of 「ルールを学ぶ」, thrown at its near row until a baton fells a kubb: the throw that hits plays
//   the hit stop, the hit marks, the view's shake, the hit headline and the confetti of a cleared lesson.
//
// For each moment it prints the frame interval (mean, p95, worst), the main thread's work per frame (all the
// animation-frame callbacks of a frame: three, the game's per-frame code, react-native-web's JS animations) and the
// draw calls of a frame. As in the match measure, the frame interval includes software WebGL's fill and says how the
// canvas' size weighs, not how fast a phone's GPU is; the main thread's work is what compares across changes to the JS.
// Where a baton lands is not fixed from run to run (the physics steps with the frame time), so the lesson throws
// again after a miss.
//
// Needs Playwright and the web build served at `url` (`npx expo export --platform web --no-minify`, then serve `dist`
// under /kubb-game/).
//
//   node scripts/measure-effects-web.mjs [url] [throttle] [dpr]

import { createRequire } from 'node:module';

const { chromium, devices } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:8081/kubb-game/';
const throttle = Number(process.argv[3] ?? 4);
const dpr = Number(process.argv[4] ?? 3);
/**
 * The pull of the first lesson: from open grass right of the thrower, as in the match measure, short of its row. Each
 * throw after a miss pulls a little longer or shorter than the one before, `steps` in turn.
 */
const PULL = { x: 290, y: 560, steps: [21, 20, 22, 19, 23, 21], stepY: 6, stepX: -0.5 };
/** A lesson's batons: past these the lesson starts over. */
const THROWS = PULL.steps.length;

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
  let seed = 243;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Frames of the moment being measured: when each started and the work of its callbacks, ms; and its draw calls. */
  const log = { moment: null, frames: [], draws: [], canvases: new Set() };
  window.__effects = log;
  const raf = window.requestAnimationFrame.bind(window);
  let frame = null;
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const start = performance.now();
      cb(t);
      queueMicrotask(() => {
        if (log.moment === null) return;
        const ms = performance.now() - start;
        if (frame?.t === t) frame.entry.work += ms;
        else {
          frame = { t, entry: { moment: log.moment, start, work: ms } };
          log.frames.push(frame.entry);
        }
      });
    });
  let draws = 0;
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const draw = C.prototype[name];
      if (!draw) continue;
      C.prototype[name] = function (...args) {
        draws++;
        log.canvases.add(`${this.canvas.width}x${this.canvas.height}`);
        return draw.apply(this, args);
      };
    }
  }
  // Draws are counted between two ticks of a loop of our own: one tick per frame drawn.
  const count = () => {
    if (log.moment !== null && draws > 0) log.draws.push({ moment: log.moment, draws });
    draws = 0;
    raf(count);
  };
  raf(count);
});

const moment = (name) => page.evaluate((n) => (window.__effects.moment = n), name);
const rename = (from, to) =>
  page.evaluate(
    ([a, b]) => {
      for (const list of [window.__effects.frames, window.__effects.draws])
        for (const f of list) if (f.moment === a) f.moment = b;
    },
    [from, to],
  );

/** Where the main thread's time went, by the innermost function on the stack that marks one. */
const CATEGORY = new Map([
  ['internalStep', 'physics (cannon-es)'],
  ['WebGLProgram', 'shader compile'],
  ['onFirstUse', 'shader compile'],
  ['bake', 'bake (parts merged)'],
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
const cdp = await page.context().newCDPSession(page);
const profiled = async (during) => {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  const result = await during();
  const { profile } = await cdp.send('Profiler.stop');
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const known = new Map();
  const classify = (id) => {
    if (known.has(id)) return known.get(id);
    const name = nodes.get(id).callFrame.functionName;
    const up = parent.get(id);
    const found = CATEGORY.get(name) ?? (name === 'loop' ? 'game per-frame code (useFrame)' : null) ?? (up === undefined ? 'other JS' : classify(up));
    known.set(id, found);
    return found;
  };
  const spent = new Map();
  for (let i = 0; i < profile.samples.length; i++) {
    const c = classify(profile.samples[i]);
    spent.set(c, (spent.get(c) ?? 0) + (profile.timeDeltas[i + 1] ?? 0) / 1000);
  }
  return { result, spent };
};

await page.goto(url, { waitUntil: 'networkidle', timeout: 180_000 });
await page.waitForTimeout(3000);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
await page.waitForTimeout(1500);

await moment('title menu, standing still (5 s)');
await page.waitForTimeout(5000);

const START = 'ランダム対戦: the first 6 s of the match';
await moment(START);
const start = await profiled(async () => {
  // すぐ遊ぶ is the button's name before issue #243, so builds from before it measure too.
  await page.getByText(/^(ランダム対戦|すぐ遊ぶ)$/).click();
  await page.waitForTimeout(6000);
});
await moment(null);

// Back to the title menu, abandoning the match, and into the first lesson.
await page.getByLabel('メニュー', { exact: true }).click();
await page.getByText('メニューに戻る', { exact: true }).click();
await page.waitForTimeout(2000);
await page.getByLabel('遊び方', { exact: true }).click();
await page.waitForTimeout(4000);

const HIT = 'lesson 1: the throw that hit, 6 s (hit stop, marks, shake, headline, confetti)';
const lesson = await profiled(async () => {
  for (let n = 1; n <= THROWS; n++) {
    await moment('lesson 1: aiming and pulling');
    await page.mouse.move(PULL.x, PULL.y);
    await page.mouse.down();
    for (let i = 1; i <= PULL.steps[n - 1]; i++) {
      await page.mouse.move(PULL.x + i * PULL.stepX, PULL.y - i * PULL.stepY);
      await page.waitForTimeout(33);
    }
    await page.waitForTimeout(800);
    await moment(`throw ${n}`);
    await page.mouse.up();
    // What played within the 6 s: the hit's headline and the cleared lesson's cheer, each seen on the page.
    const played = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const seen = { hit: false, cleared: false };
          const look = () => {
            const text = document.body.textContent ?? '';
            seen.hit ||= /TRÄFF|ヒット/.test(text);
            seen.cleared ||= text.includes('クリア！');
          };
          const timer = setInterval(look, 50);
          setTimeout(() => {
            clearInterval(timer);
            resolve(seen);
          }, 6000);
        }),
    );
    await moment(null);
    await rename(`throw ${n}`, played.hit ? HIT : 'lesson 1: a throw that missed, 6 s');
    if (played.hit) return { ...played, throws: n };
  }
  return { hit: false, cleared: false, throws: THROWS };
});
const log = await page.evaluate(() => ({
  frames: window.__effects.frames,
  draws: window.__effects.draws,
  canvases: [...window.__effects.canvases],
}));
await browser.close();

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const pct = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const ms = (v) => `${v.toFixed(1)} ms`;
const played = lesson.result;
console.log(
  `CPU ${throttle}x slower, dpr ${dpr}, canvases drawn ${log.canvases.join(', ')}; lesson 1: ` +
    `${played.hit ? `hit on throw ${played.throws}` : `no hit in ${played.throws} throws`}, confetti ${played.cleared}`,
);
for (const name of [...new Set(log.frames.map((f) => f.moment))]) {
  const frames = log.frames.filter((f) => f.moment === name);
  // A moment met more than once (aiming, a miss) runs on from one time to the next: intervals across them are left out.
  const intervals = frames
    .slice(1)
    .map((f, i) => f.start - frames[i].start)
    .filter((v) => v < 2000);
  const work = frames.map((f) => f.work);
  console.log(`${name}: ${frames.length} frames`);
  console.log(
    `  frame interval mean ${ms(mean(intervals))}, p95 ${ms(pct(intervals, 0.95))}, worst ${ms(Math.max(...intervals))}`,
  );
  console.log(`  frame work     mean ${ms(mean(work))}, p95 ${ms(pct(work, 0.95))}, worst ${ms(Math.max(...work))}`);
  console.log(`  draw calls per frame ${mean(log.draws.filter((d) => d.moment === name).map((d) => d.draws)).toFixed(0)}`);
}
for (const [name, { spent }] of [
  [START, start],
  ['lesson 1, all of it', lesson],
]) {
  const busy = [...spent].filter(([c]) => c !== 'idle').reduce((s, [, v]) => s + v, 0);
  console.log(`main thread over ${name}, busy ${(busy / 1000).toFixed(2)} s:`);
  for (const [c, v] of [...spent].sort((a, b) => b[1] - a[1])) {
    if (c !== 'idle') console.log(`  ${c.padEnd(32)} ${(v / 1000).toFixed(3)} s  ${((100 * v) / busy).toFixed(0)}%`);
  }
}
