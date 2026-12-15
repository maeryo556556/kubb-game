// Online match screens end to end (issue #283, stage 3): two browsers against the Auth + Firestore emulators. Both go
// ready and land in the match; the host throws while the guest's input stays shut, the guest is shown the host's
// throw flying, and both stand on the board the host's device wrote; the turn passes and the guest throws while the
// host watches. Then the guest's page closes, the host shows it away, the guest reloads back into the match on the
// same board, and leaves, which closes the room for the host. The whole match to a result is played by
// scripts/online-match-e2e.ts. Not part of `npm test`.
//
//   EXPO_PUBLIC_FIREBASE_API_KEY=demo-key EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-kubb.firebaseapp.com \
//     EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-kubb EXPO_PUBLIC_FIREBASE_APP_ID=demo-app \
//     EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1 npx expo export --platform web
//   serve `dist` under /kubb-game/ (e.g. at http://127.0.0.1:8765/kubb-game/), then, with the tools from
//   scripts/firestore-rules-test.cjs:
//   firebase emulators:exec --only auth,firestore --project demo-kubb "node scripts/online-match-web-e2e.mjs [url] [screenshot dir]"
//
// The demo- project id and keys above are the emulators' placeholders, not a real Firebase project.

import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.argv[2] ?? 'http://127.0.0.1:8765/kubb-game/';
const shots = process.argv[3];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = () => browser.newContext({ viewport: { width: 390, height: 844 } });
const hostCtx = await ctx(), guestCtx = await ctx();
const host = await hostCtx.newPage(), guest = await guestCtx.newPage();
for (const [n, p] of [['host', host], ['guest', guest]]) p.on('pageerror', (e) => console.log(`[${n} pageerror]`, e.message));

const T = 60_000;
const step = (msg) => console.log('✓', msg);
const shot = (p, name) => shots && p.screenshot({ path: `${shots}/${name}.png` });

async function doc(code) {
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/demo-kubb/databases/(default)/documents/rooms/${code}`, { headers: { Authorization: 'Bearer owner' } });
  const f = (await r.json()).fields;
  return {
    status: f.status.stringValue,
    turn: f.turn.stringValue ?? null,
    lastMoveSeq: Number(f.lastMoveSeq.integerValue),
    boardSeq: f.board.mapValue ? Number(f.board.mapValue.fields.seq.integerValue) : null,
  };
}
async function waitDoc(code, ok, what) {
  const until = Date.now() + T;
  for (;;) {
    const d = await doc(code);
    if (ok(d)) return d;
    if (Date.now() > until) throw new Error(`${what}: ${JSON.stringify(d)}`);
    await new Promise((r) => setTimeout(r, 300));
  }
}
async function pick(p) {
  await p.getByRole('button', { name: '編成', exact: true }).click();
  await p.getByText(/おまかせ/).click();
  await p.getByText('決定', { exact: true }).click();
}
/** Pulls back from the open court and lets go, as a player throws. */
async function pullAndThrow(p) {
  await p.mouse.move(290, 560);
  await p.mouse.down();
  for (let i = 1; i <= 30; i++) {
    await p.mouse.move(290 - i * 0.5, 560 - i * 6);
    await p.waitForTimeout(33);
  }
  await p.waitForTimeout(800);
  await p.mouse.up();
}
const theirMove = (p) => p.getByTestId('online-their-move');

await host.goto(BASE);
await host.getByText('オンライン対戦', { exact: true }).click();
await host.getByLabel('部屋を作る').click();
const code = (await host.getByLabel(/^部屋番号 [A-Z0-9]{6}$/).getAttribute('aria-label')).slice(-6);
await guest.goto(`${BASE}?room=${code}`);
await pick(host);
await host.getByRole('button', { name: 'READY', exact: true }).click();
await pick(guest);
await guest.getByRole('button', { name: 'READY', exact: true }).click();
await host.getByText('あなたの番', { exact: true }).waitFor({ timeout: T });
await guest.getByText('相手の番', { exact: true }).first().waitFor({ timeout: T });
await theirMove(guest).waitFor({ timeout: T });
step(`room ${code}: both ready → both in the match; host to throw, guest waits`);
await host.waitForTimeout(4000);
await shot(guest, '1-guest-waits');

await pullAndThrow(guest);
await guest.waitForTimeout(1500);
let d = await doc(code);
if (d.lastMoveSeq !== 0) throw new Error('the guest threw out of turn: ' + JSON.stringify(d));
step('a pull on the guest during the host\'s turn throws nothing');

await pullAndThrow(host);
await guest.getByText('相手の投擲…', { exact: true }).waitFor({ timeout: T });
await shot(guest, '2-guest-sees-host-throw');
step("the host's throw is shown flying on the guest's screen");
d = await waitDoc(code, (x) => x.boardSeq === 1, 'the host never wrote its board');
await theirMove(guest).filter({ hasText: /^相手の番$/ }).waitFor({ timeout: T });
step(`the host's board is in (${JSON.stringify(d)}); the guest's replay landed and took it`);
await shot(host, '3-host-after-throw');

// The opening turn is 2 batons: the second hands the turn over.
await host.getByText('次の投擲へ', { exact: true }).waitFor({ timeout: T });
await pullAndThrow(host);
await guest.getByText('相手の投擲…', { exact: true }).waitFor({ timeout: T });
d = await waitDoc(code, (x) => x.boardSeq === 2 && x.turn === 'guest', 'the turn never passed');
await guest.getByText('あなたの番', { exact: true }).waitFor({ timeout: T });
await host.getByText('相手の番', { exact: true }).first().waitFor({ timeout: T });
step(`turn passed to the guest on both screens (${JSON.stringify(d)})`);

await guest.waitForTimeout(3500);
await shot(guest, '4-guest-turn');
await pullAndThrow(guest);
await host.getByText('相手の投擲…', { exact: true }).waitFor({ timeout: T });
await shot(host, '5-host-sees-guest-throw');
d = await waitDoc(code, (x) => x.boardSeq === 3, 'the guest never wrote its board');
step(`the guest threw; the host was shown it; doc ${JSON.stringify(d)}`);

await guest.close();
const t0 = Date.now();
await host.getByTestId('online-away').waitFor({ timeout: 90_000 });
step(`guest gone without leaving; host shows away after ${Math.round((Date.now() - t0) / 1000)}s`);
await shot(host, '6-host-sees-away');

const back = await guestCtx.newPage();
back.on('pageerror', (e) => console.log('[guest pageerror]', e.message));
await back.goto(`${BASE}?room=${code}`);
await back.getByText('あなたの番', { exact: true }).waitFor({ timeout: T });
await host.getByTestId('online-away').waitFor({ state: 'detached', timeout: T });
step('guest reloaded back into the match on its turn; host sees it back');
await back.waitForTimeout(3000);
await shot(back, '7-guest-back');

await back.getByLabel('メニュー', { exact: true }).click();
await back.getByText('メニューに戻る', { exact: true }).click();
await host.getByTestId('online-closed').waitFor({ timeout: T });
d = await doc(code);
step('guest left from the menu; host is told the room closed; doc status ' + d.status);
await shot(host, '8-host-closed');
await browser.close();
