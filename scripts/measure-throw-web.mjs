// Measures the main-thread cost of a baton throw in the web build (issue #134): starts a CPU match, pulls and
// throws several times, and prints how long the release takes to handle, how long each frame's work runs while
// pulling and in flight, and how many draw calls a frame makes. Needs Playwright and the web build served at
// `url` (`npx expo export --platform web`, then serve `dist` under /kubb-game/).
//
// The CPU is slowed `throttle` times, like a phone. Chromium here draws with software WebGL, whose fill cost would
// swamp everything else, so the canvas is drawn at a quarter of its CSS size: what is left is the CPU's share.
//
//   node scripts/measure-throw-web.mjs [url] [throws] [throttle]

import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:8081/kubb-game/';
const throws = Number(process.argv[3] ?? 6);
const throttle = Number(process.argv[4] ?? 4);
/** Where the pull starts: open grass right of the thrower, below the court. */
const PULL = { x: 290, y: 560, steps: 30, stepY: 6, stepX: -0.5 };

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 0.25 });
await page.addInitScript(() => {
  const log = { work: [], draws: [], release: [], marks: {} };
  window.__throwLog = log;
  // How long each animation-frame callback runs: the scene's frame loop is one.
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const start = performance.now();
      cb(t);
      log.work.push([start, performance.now() - start]);
    });
  let draws = 0;
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const name of ['drawElements', 'drawArrays']) {
      const draw = C.prototype[name];
      C.prototype[name] = function (...args) {
        draws++;
        return draw.apply(this, args);
      };
    }
  }
  const countDraws = () => {
    if (draws > 0) log.draws.push([performance.now(), draws]);
    draws = 0;
    raf(countDraws);
  };
  raf(countDraws);
  // The release: the handler and the re-render it sets off.
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.name === 'mouseup') log.release.push([e.startTime, e.processingEnd - e.processingStart]);
    }
  }).observe({ type: 'event', durationThreshold: 16, buffered: true });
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

const mark = (name) => page.evaluate((name) => (window.__throwLog.marks[name] = performance.now()), name);
const runs = [];
for (let n = 0; n < throws; n++) {
  await mark('aim');
  await page.waitForTimeout(1000);
  await mark('pull');
  await page.mouse.move(PULL.x, PULL.y);
  await page.mouse.down();
  for (let i = 1; i <= PULL.steps; i++) {
    await page.mouse.move(PULL.x + i * PULL.stepX, PULL.y - i * PULL.stepY);
    await page.waitForTimeout(33);
  }
  await page.waitForTimeout(1500);
  await mark('release');
  await page.mouse.up();
  await page.waitForTimeout(4000);
  runs.push(await page.evaluate(() => structuredClone(window.__throwLog)));
  await page.getByText(/次の/).first().click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1500);
}
await browser.close();

const between = (entries, from, to) => entries.filter(([t]) => t >= from && t < to).map(([, v]) => v);
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const p95 = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
const all = { release: [], aimDraws: [], pullDraws: [], pullWork: [], flightWork: [] };
for (const { work, draws, release, marks } of runs) {
  all.release.push(Math.max(0, ...between(release, marks.release - 50, marks.release + 500)));
  all.aimDraws.push(...between(draws, marks.aim, marks.pull));
  all.pullDraws.push(...between(draws, marks.pull, marks.release));
  all.pullWork.push(...between(work, marks.pull, marks.release));
  all.flightWork.push(...between(work, marks.release, marks.release + 1000));
}
const ms = (v) => `${v.toFixed(1)} ms`;
console.log(`throws: ${runs.length}, CPU ${throttle}x slower`);
console.log(`release handling:     mean ${ms(mean(all.release))}, max ${ms(Math.max(...all.release))}`);
console.log(`frame work, pulling:  mean ${ms(mean(all.pullWork))}, p95 ${ms(p95(all.pullWork))}`);
console.log(`frame work, 1 s after release: mean ${ms(mean(all.flightWork))}, p95 ${ms(p95(all.flightWork))}`);
console.log(`draw calls per frame: aiming ${mean(all.aimDraws).toFixed(0)}, pulling ${mean(all.pullDraws).toFixed(0)}`);
