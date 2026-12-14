// Online team select end to end (issue #283, stage 2): two browsers against the Auth + Firestore emulators. The host
// makes a room, the guest joins by its share URL, both pick squads (one edits and backs out, one takes ready back),
// both go ready and the match starts on both; then the guest's page closes without leaving, the host shows it away,
// the guest comes back into its seat, and leaves, which closes the room for the host. Not part of `npm test`.
//
//   EXPO_PUBLIC_FIREBASE_API_KEY=demo-key EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-kubb.firebaseapp.com \
//     EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-kubb EXPO_PUBLIC_FIREBASE_APP_ID=demo-app \
//     EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1 npx expo export --platform web
//   serve `dist` under /kubb-game/ (e.g. at http://127.0.0.1:8765/kubb-game/), then, with the tools from
//   scripts/firestore-rules-test.cjs:
//   firebase emulators:exec --only auth,firestore --project demo-kubb "node scripts/online-team-select-e2e.mjs [url] [screenshot dir]"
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

const T = 30_000;
const state = (p, who, s) => p.getByTestId(`state-${who}-${s}`).waitFor({ timeout: T });
const step = (msg) => console.log('✓', msg);

async function doc(code) {
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/demo-kubb/databases/(default)/documents/rooms/${code}`, { headers: { Authorization: 'Bearer owner' } });
  const f = (await r.json()).fields;
  const squad = (side) => f.teams.mapValue.fields[side].arrayValue?.values?.map((v) => v.stringValue) ?? null;
  return { status: f.status.stringValue, turn: f.turn.stringValue ?? null, version: Number(f.version.integerValue),
    ready: { host: f.ready.mapValue.fields.host.booleanValue, guest: f.ready.mapValue.fields.guest.booleanValue },
    teams: { host: squad('host'), guest: squad('guest') } };
}
async function pick(p) {
  await p.getByRole('button', { name: '編成', exact: true }).click();
  await p.getByText(/おまかせ/).click();
  await p.getByText('決定', { exact: true }).click();
}

await host.goto(BASE);
await host.getByText('オンライン対戦', { exact: true }).click();
await host.getByLabel('部屋を作る').click();
const code = (await host.getByLabel(/^部屋番号 [A-Z0-9]{6}$/).getAttribute('aria-label')).slice(-6);
step(`host made room ${code}`);

await guest.goto(`${BASE}?room=${code}`);
await state(guest, 'me', 'picking'); await state(guest, 'them', 'picking'); await state(host, 'them', 'picking');
step('guest joined by URL; both see both picking');

await pick(host);
await state(host, 'me', 'picked'); await state(guest, 'them', 'picked');
if (shots) await guest.screenshot({ path: `${shots}/1-guest-sees-host-picked.png` });
step('host picked; guest sees it');

await host.getByRole('button', { name: '編成', exact: true }).click();
await state(guest, 'them', 'picking');
step('host editing again; guest sees picking');
await host.getByText('戻る', { exact: true }).click();
await state(guest, 'them', 'picked');
step('host backed out; its squad is back');

await host.getByRole('button', { name: 'READY', exact: true }).click();
await state(host, 'me', 'ready'); await state(guest, 'them', 'ready');
step('host ready; guest sees it');
await host.getByRole('button', { name: '解除', exact: true }).click();
await state(guest, 'them', 'picked');
step('host took ready back');
await host.getByRole('button', { name: 'READY', exact: true }).click();
await state(guest, 'them', 'ready');

await pick(guest);
await state(host, 'them', 'picked');
let d = await doc(code);
if (d.status !== 'teamSelect' || !d.ready.host || d.ready.guest || d.teams.guest?.length !== 6) throw new Error('bad doc ' + JSON.stringify(d));
step('guest picked; doc: ' + JSON.stringify(d));
if (shots) await host.screenshot({ path: `${shots}/2-host-ready-guest-picked.png` });

await guest.getByRole('button', { name: 'READY', exact: true }).click();
await host.getByTestId('online-started').waitFor({ timeout: T });
await guest.getByTestId('online-started').waitFor({ timeout: T });
d = await doc(code);
if (d.status !== 'playing' || d.turn !== 'host' || !d.ready.guest) throw new Error('bad doc ' + JSON.stringify(d));
step('guest ready → match started on both; doc: ' + JSON.stringify(d));
if (shots) await guest.screenshot({ path: `${shots}/3-guest-started.png` });

await guest.close();
const t0 = Date.now();
await host.getByTestId('state-them-away').waitFor({ timeout: 60_000 });
step(`guest gone without leaving; host shows away after ${Math.round((Date.now() - t0) / 1000)}s`);
if (shots) await host.screenshot({ path: `${shots}/4-host-sees-away.png` });

const back = await guestCtx.newPage();
await back.goto(`${BASE}?room=${code}`);
await back.getByTestId('online-started').waitFor({ timeout: T });
await state(host, 'them', 'ready');
step('guest reloaded into its seat; host sees it back');

await back.getByRole('button', { name: '部屋を出る' }).click();
await host.getByText('部屋は閉じられました').waitFor({ timeout: T });
d = await doc(code);
step('guest left; host sees closed; doc status ' + d.status);
await browser.close();
