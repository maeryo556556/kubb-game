// Opens the movie's scene in headless browsers and shares the frames out among them.
//
// The scene imports the game's own TypeScript, so the page is served from here with each .ts file transpiled as it is
// asked for: no bundler, and nothing built is left behind. Needs Playwright, as the other scripts here do.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ts = require('typescript');

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const PAGE = `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
<script type="importmap">{"imports":{
  "three":"/node_modules/three/build/three.module.js",
  "three/examples/jsm/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module" src="/scripts/opening-movie/scene.js"></script>`;
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/javascript' };

async function serve(path) {
  if (path === '/') return { type: 'text/html', body: PAGE };
  let file = resolve(join(ROOT, path));
  if (!file.startsWith(resolve(ROOT) + sep)) throw new Error(`outside the repository: ${path}`);
  if (!extname(file)) file += '.ts';
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  if (extname(file) !== '.ts') return { type, body: await readFile(file) };
  const { outputText } = ts.transpileModule(await readFile(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  return { type, body: outputText };
}

/** Calls the scene's `method` (`draw` or `inspect`) at each of `times` and hands each result to `take(result, index)`. */
export async function shoot(method, times, take) {
  const server = createServer(async (request, response) => {
    try {
      const { type, body } = await serve(new URL(request.url, 'http://localhost').pathname);
      response.writeHead(200, { 'content-type': type }).end(body);
    } catch (error) {
      response.writeHead(404).end(String(error));
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  let next = 0;
  const work = async () => {
    // Software WebGL, so it runs without a GPU, and the same everywhere.
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
      const page = await browser.newPage();
      page.on('pageerror', (error) => console.error(error));
      page.on('console', (message) => message.type() === 'error' && console.error(message.text()));
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.waitForFunction(() => window.movie);
      while (next < times.length) {
        const i = next++;
        await take(await page.evaluate(async ([name, t]) => (await window.movie)[name](t), [method, times[i]]), i);
      }
    } finally {
      await browser.close();
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(times.length, availableParallelism()) }, work));
  } finally {
    server.close();
  }
}
