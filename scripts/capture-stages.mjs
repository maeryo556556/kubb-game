// Shoots the picture on each stage's card in the stage select (issue #102): the 3D scene of a match on that
// stage, from the thrower's view, with every overlay hidden. The screens before a match show the random
// backdrop's landscape alone (issue #186), so each stage is reached by starting a match on it. Needs
// Playwright and the web build running (`npx expo start --web`); run it after changing a stage's scenery.
//
//   node scripts/capture-stages.mjs [http://localhost:8081/kubb-game/] [out-dir]

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:8081/kubb-game/';
const out = process.argv[3] ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'stages');
const STAGES = ['tachikawa', 'gotland', 'snowfield', 'garden'];
/** Drawn at 1280×720 and kept at half that; the top 16:7 is the scenery and the far end of the court. */
const VIEW = { width: 1280, height: 720 };
const CLIP = { x: 0, y: 0, width: 1280, height: 560 };

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  // Software WebGL, so it runs without a GPU.
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 0.5 });
await page.goto(url, { waitUntil: 'networkidle', timeout: 180_000 });

for (const id of STAGES) {
  // A match against the computer on this stage, with squads picked at random.
  await page.getByText('CPU対戦', { exact: true }).click();
  await page.getByTestId(`stage-${id}`).click();
  await page.getByText('決定', { exact: true }).click();
  while (!(await page.getByText('試合開始', { exact: true }).isVisible())) {
    await page.getByText(/おまかせ/).click();
    await page.getByText(/^(決定|メンバー確認へ)$/).click();
    await page.waitForTimeout(500);
  }
  await page.getByText('試合開始', { exact: true }).click();
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    for (const el of document.querySelectorAll('body *')) {
      if (!el.contains(canvas) && el.parentElement?.contains(canvas)) el.setAttribute('data-hidden-for-shot', el.style.visibility);
    }
    for (const el of document.querySelectorAll('[data-hidden-for-shot]')) el.style.visibility = 'hidden';
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, `${id}.jpg`), type: 'jpeg', quality: 82, clip: CLIP });
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('[data-hidden-for-shot]')) {
      el.style.visibility = el.getAttribute('data-hidden-for-shot');
      el.removeAttribute('data-hidden-for-shot');
    }
  });
  console.log(`${id}.jpg`);
  // Back to the title menu for the next stage.
  await page.getByLabel('メニュー', { exact: true }).click();
  await page.getByText('メニューに戻る', { exact: true }).click();
}
await browser.close();
