// Checks firestore.rules against the Firestore emulator (issue #283). Not part of `npm test`: it needs Java and the
// emulator. To run it, install the tools outside the app and point NODE_PATH at them:
//
//   mkdir -p /tmp/rules-test && (cd /tmp/rules-test && npm init -y && npm i --legacy-peer-deps firebase-tools @firebase/rules-unit-testing firebase)
//   NODE_PATH=/tmp/rules-test/node_modules /tmp/rules-test/node_modules/.bin/firebase emulators:exec --only firestore --project demo-kubb "node scripts/firestore-rules-test.cjs"

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
// The Firestore SDK next to the test library, not the app's own: the test contexts only take that copy's references.
const { Timestamp, doc, getDoc, setDoc, updateDoc, writeBatch, deleteDoc, collection, getDocs, query, where, orderBy } = require(
  require.resolve('firebase/firestore', { paths: [path.dirname(require.resolve('@firebase/rules-unit-testing'))] }),
);

const HOUR = 60 * 60 * 1000;

function newRoom(code, hostUid) {
  const now = Date.now();
  return {
    code,
    status: 'waiting',
    hostUid,
    guestUid: null,
    createdAt: Timestamp.fromMillis(now),
    expiresAt: Timestamp.fromMillis(now + 24 * HOUR),
    version: 1,
    teams: { host: null, guest: null },
    ready: { host: false, guest: false },
    first: 'host',
    turn: null,
    board: null,
    lastMoveSeq: 0,
    since: 0,
    lastSeen: { host: Timestamp.fromMillis(now), guest: null },
    rematch: { host: false, guest: false },
    result: null,
  };
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

async function main() {
  const env = await initializeTestEnvironment({
    projectId: 'demo-kubb',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') },
  });
  const as = (uid) => env.authenticatedContext(uid).firestore();
  const anon = env.unauthenticatedContext().firestore();

  /** A room ABC234 hosted by `host`, joined by `guest` when asked, in `status`. */
  async function seed(extra = {}) {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'rooms', 'ABC234'), { ...newRoom('ABC234', 'host'), ...extra }));
  }
  const room = (db) => doc(db, 'rooms', 'ABC234');
  const EXPIRES = Timestamp.fromMillis(Date.now() + 24 * HOUR);
  const playing = { status: 'playing', guestUid: 'guest', turn: 'host', version: 5, expiresAt: EXPIRES };
  const RELEASED = { aim: { x: 0, yaw: 0, pitch: 0.6, power: 0.6 }, slipped: false };
  const move = (seq, by) => ({ seq, by, params: { kind: 'baton', released: RELEASED }, result: null, createdAt: Timestamp.now(), expiresAt: EXPIRES });
  const placeMove = (seq, by) => ({ ...move(seq, by), params: { kind: 'place', at: { x: 0, z: -2 } }, result: { phase: 'aiming' } });
  const board = (seq, phase = 'settled') => ({ seq, match: { phase } });
  /** The host lets go of move 1 (status playing, version 5 → 6). */
  async function released(db = as('host')) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms/ABC234/moves/000001'), move(1, 'host'));
    batch.update(room(db), { lastMoveSeq: 1, version: 6 });
    await assertSucceeds(batch.commit());
  }
  /** `seat` settles move 1 with the board, and the room as `fields` says. */
  function settle(seat, fields) {
    const db = as(seat);
    const batch = writeBatch(db);
    batch.update(doc(db, 'rooms/ABC234/moves/000001'), { result: { phase: 'turnOver' } });
    batch.update(room(db), { board: board(1, 'turnOver'), version: 7, ...fields });
    return batch.commit();
  }

  test('a signed-in user creates a room as host', async () => {
    await env.clearFirestore();
    await assertSucceeds(setDoc(room(as('host')), newRoom('ABC234', 'host')));
  });
  test('no room without signing in', async () => {
    await env.clearFirestore();
    await assertFails(setDoc(room(anon), newRoom('ABC234', 'host')));
  });
  test('no room for someone else', async () => {
    await env.clearFirestore();
    await assertFails(setDoc(room(as('host')), newRoom('ABC234', 'other')));
  });
  test('no room under a code with a look-alike', async () => {
    await env.clearFirestore();
    await assertFails(setDoc(doc(as('host'), 'rooms', 'ABC230'), newRoom('ABC230', 'host')));
  });
  test('no room over a room that exists', async () => {
    await seed();
    await assertFails(setDoc(room(as('x')), newRoom('ABC234', 'x')));
  });
  test('a missing room can be looked up (to claim its code)', async () => {
    await env.clearFirestore();
    await assertSucceeds(getDoc(room(as('host'))));
  });
  test('rooms cannot be listed', async () => {
    await seed();
    await assertFails(getDocs(collection(as('host'), 'rooms')));
  });
  test('a waiting room is readable by its code', async () => {
    await seed();
    await assertSucceeds(getDoc(room(as('stranger'))));
  });
  test('a guest joins a waiting room', async () => {
    await seed();
    await assertSucceeds(
      updateDoc(room(as('guest')), { guestUid: 'guest', status: 'teamSelect', version: 2, 'lastSeen.guest': Timestamp.now() }),
    );
  });
  test('joining must not skip the version', async () => {
    await seed();
    await assertFails(updateDoc(room(as('guest')), { guestUid: 'guest', status: 'teamSelect', version: 3 }));
  });
  test('a joining guest cannot touch the host side', async () => {
    await seed();
    await assertFails(
      updateDoc(room(as('guest')), { guestUid: 'guest', status: 'teamSelect', version: 2, 'lastSeen.host': null }),
    );
  });
  test('an expired room cannot be joined', async () => {
    await seed({ expiresAt: Timestamp.fromMillis(Date.now() - 1000) });
    await assertFails(updateDoc(room(as('guest')), { guestUid: 'guest', status: 'teamSelect', version: 2 }));
  });
  test('a full room is closed to a third user', async () => {
    await seed({ status: 'teamSelect', guestUid: 'guest' });
    await assertFails(getDoc(room(as('third'))));
    await assertFails(updateDoc(room(as('third')), { guestUid: 'third', version: 2 }));
    await assertSucceeds(getDoc(room(as('guest'))));
  });
  const A = ['papa', 'mama', 'kid', 'viking', 'lumberjack', 'robot'];
  const B = ['witch', 'chef', 'rabbit', 'slugger', 'angel', 'macho'];
  const picking = { status: 'teamSelect', guestUid: 'guest' };
  const picked = { ...picking, teams: { host: A, guest: B } };

  test('each side writes its own squad and ready flag only', async () => {
    await seed(picking);
    await assertSucceeds(updateDoc(room(as('guest')), { 'teams.guest': B, version: 2 }));
    await assertSucceeds(updateDoc(room(as('guest')), { 'ready.guest': true, version: 3 }));
    await assertFails(updateDoc(room(as('guest')), { 'teams.host': A, version: 4 }));
    await assertFails(updateDoc(room(as('host')), { 'ready.guest': false, version: 4 }));
  });
  test('a squad is six of the roster, none twice', async () => {
    await seed(picking);
    const db = as('host');
    await assertFails(updateDoc(room(db), { 'teams.host': A.slice(0, 5), version: 2 }));
    await assertFails(updateDoc(room(db), { 'teams.host': [...A, 'ninja'], version: 2 }));
    await assertFails(updateDoc(room(db), { 'teams.host': [...A.slice(0, 5), 'papa'], version: 2 }));
    await assertFails(updateDoc(room(db), { 'teams.host': [...A.slice(0, 5), 'ghost'], version: 2 }));
    await assertFails(updateDoc(room(db), { 'teams.host': 'papa', version: 2 }));
    await assertSucceeds(updateDoc(room(db), { 'teams.host': A, version: 2 }));
    // The other side may field the same characters.
    await assertSucceeds(updateDoc(room(as('guest')), { 'teams.guest': A, version: 3 }));
  });
  test('no ready without a squad', async () => {
    await seed(picking);
    await assertFails(updateDoc(room(as('host')), { 'ready.host': true, version: 2 }));
    await assertFails(updateDoc(room(as('host')), { 'ready.host': 'yes', 'teams.host': A, version: 2 }));
  });
  test('changing a squad clears ready', async () => {
    await seed({ ...picked, ready: { host: true, guest: false } });
    const db = as('host');
    await assertFails(updateDoc(room(db), { 'teams.host': B, version: 2 }));
    await assertFails(updateDoc(room(db), { 'teams.host': null, version: 2 }));
    await assertSucceeds(updateDoc(room(db), { 'teams.host': null, 'ready.host': false, version: 2 }));
    await assertSucceeds(updateDoc(room(db), { 'teams.host': B, version: 3 }));
  });
  test('the second ready starts the match in the same write, whoever it is', async () => {
    for (const [first, second] of [['host', 'guest'], ['guest', 'host']]) {
      await seed({ ...picked, ready: { host: first === 'host', guest: first === 'guest' } });
      await assertSucceeds(updateDoc(room(as(second)), { [`ready.${second}`]: true, status: 'playing', turn: 'host', version: 2 }));
    }
  });
  test('either side starts once both are ready', async () => {
    for (const who of ['host', 'guest']) {
      await seed({ ...picked, ready: { host: true, guest: true } });
      await assertSucceeds(updateDoc(room(as(who)), { status: 'playing', turn: 'host', version: 2 }));
    }
  });
  test('no start before both are ready', async () => {
    await seed({ ...picked, ready: { host: true, guest: false } });
    await assertFails(updateDoc(room(as('host')), { status: 'playing', turn: 'host', version: 2 }));
    await assertFails(updateDoc(room(as('guest')), { status: 'playing', turn: 'host', version: 2 }));
    // Nor by readying the other side for it.
    await assertFails(updateDoc(room(as('host')), { 'ready.guest': true, status: 'playing', turn: 'host', version: 2 }));
  });
  test('no start without both squads', async () => {
    await seed({ ...picking, teams: { host: A, guest: null }, ready: { host: true, guest: true } });
    await assertFails(updateDoc(room(as('host')), { status: 'playing', turn: 'host', version: 2 }));
  });
  test('the start keeps the squads and lets the first seat throw', async () => {
    await seed({ ...picked, ready: { host: true, guest: true } });
    await assertFails(updateDoc(room(as('host')), { status: 'playing', turn: 'guest', version: 2 }));
    await assertFails(updateDoc(room(as('host')), { status: 'playing', turn: 'host', 'teams.host': B, version: 2 }));
    await assertFails(updateDoc(room(as('host')), { status: 'playing', turn: 'host', first: 'guest', version: 2 }));
    await assertFails(updateDoc(room(as('third')), { status: 'playing', turn: 'host', version: 2 }));
  });
  test('squads and ready are locked once the match is under way', async () => {
    await seed({ ...picked, ...playing, ready: { host: true, guest: true } });
    await assertFails(updateDoc(room(as('host')), { 'teams.host': B, 'ready.host': false, version: 6 }));
    await assertFails(updateDoc(room(as('guest')), { 'ready.guest': false, version: 6 }));
  });
  test('each side beats its own heartbeat only', async () => {
    await seed({ ...picked, ready: { host: true, guest: false } });
    await assertSucceeds(updateDoc(room(as('host')), { 'lastSeen.host': Timestamp.now(), version: 2 }));
    await assertFails(updateDoc(room(as('host')), { 'lastSeen.guest': Timestamp.now(), version: 3 }));
    await assertFails(updateDoc(room(as('host')), { 'lastSeen.host': Timestamp.now(), version: 2 }));
  });
  test('a closed room takes no squad, ready or heartbeat', async () => {
    await seed({ ...picked, status: 'abandoned' });
    await assertFails(updateDoc(room(as('host')), { 'teams.host': B, version: 2 }));
    await assertFails(updateDoc(room(as('guest')), { 'ready.guest': true, version: 2 }));
    await assertFails(updateDoc(room(as('guest')), { 'lastSeen.guest': Timestamp.now(), version: 2 }));
  });
  test('the side to act writes a move and the board together', async () => {
    await seed(playing);
    await released();
    const db = as('host');
    await assertSucceeds(getDoc(doc(as('guest'), 'rooms/ABC234/moves/000001')));
    await assertFails(getDoc(doc(as('third'), 'rooms/ABC234/moves/000001')));
    await assertSucceeds(settle('host', { turn: 'guest' }));
    // Filled in once only, and not after the turn has passed.
    await assertFails(updateDoc(doc(db, 'rooms/ABC234/moves/000001'), { result: { phase: 'aiming' } }));
  });
  test('the move\'s board is filled in by its author only, while the turn is still theirs', async () => {
    await seed(playing);
    await released();
    await assertFails(updateDoc(doc(as('guest'), 'rooms/ABC234/moves/000001'), { result: { phase: 'settled' } }));
    await assertFails(settle('guest', { turn: 'guest' }));
    // The host passed the turn on without its board: it can no longer fill it in.
    await assertSucceeds(updateDoc(room(as('host')), { turn: 'guest', version: 7 }));
    await assertFails(updateDoc(doc(as('host'), 'rooms/ABC234/moves/000001'), { result: { phase: 'settled' } }));
  });
  test('a throw goes out without its board, a penalty kubb with it', async () => {
    await seed(playing);
    const db = as('host');
    const early = writeBatch(db);
    early.set(doc(db, 'rooms/ABC234/moves/000001'), { ...move(1, 'host'), result: { phase: 'settled' } });
    early.update(room(db), { lastMoveSeq: 1, version: 6 });
    await assertFails(early.commit());
    const bare = writeBatch(db);
    bare.set(doc(db, 'rooms/ABC234/moves/000001'), { ...placeMove(1, 'host'), result: null });
    bare.update(room(db), { lastMoveSeq: 1, version: 6 });
    await assertFails(bare.commit());
    const odd = writeBatch(db);
    odd.set(doc(db, 'rooms/ABC234/moves/000001'), { ...move(1, 'host'), params: { kind: 'teleport' } });
    odd.update(room(db), { lastMoveSeq: 1, version: 6 });
    await assertFails(odd.commit());
    const place = writeBatch(db);
    place.set(doc(db, 'rooms/ABC234/moves/000001'), placeMove(1, 'host'));
    place.update(room(db), { lastMoveSeq: 1, board: board(1, 'aiming'), turn: 'guest', version: 6 });
    await assertSucceeds(place.commit());
  });
  test('the board is the one after the last move', async () => {
    await seed(playing);
    await released();
    await assertFails(settle('host', { board: board(0), turn: 'guest' }));
    await assertFails(settle('host', { board: { seq: 1 }, turn: 'guest' }));
  });
  test('the side to act finishes the match with its result, and no one is left to act', async () => {
    await seed(playing);
    await released();
    await assertFails(settle('host', { status: 'finished', turn: null }));
    await assertFails(settle('host', { status: 'finished', turn: 'guest', result: { winner: 'host' } }));
    await assertFails(settle('host', { status: 'playing', turn: 'guest', result: { winner: 'host' } }));
    await assertSucceeds(settle('host', { status: 'finished', turn: null, result: { winner: 'host' } }));
    await assertFails(updateDoc(room(as('guest')), { turn: 'guest', version: 8 }));
  });
  test('the side waiting cannot write a move or the board', async () => {
    await seed(playing);
    const db = as('guest');
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms/ABC234/moves/000001'), move(1, 'guest'));
    batch.update(room(db), { lastMoveSeq: 1, version: 6 });
    await assertFails(batch.commit());
    await assertFails(updateDoc(room(db), { board: board(0), turn: 'guest', version: 6 }));
  });
  test('a move expires with its room', async () => {
    await seed(playing);
    const db = as('host');
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms/ABC234/moves/000001'), { ...move(1, 'host'), expiresAt: Timestamp.fromMillis(Date.now() + 1000 * HOUR) });
    batch.update(room(db), { lastMoveSeq: 1, version: 6 });
    await assertFails(batch.commit());
  });
  test('a move must be numbered one past the last', async () => {
    await seed(playing);
    const db = as('host');
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms/ABC234/moves/000002'), move(2, 'host'));
    batch.update(room(db), { lastMoveSeq: 2, version: 6 });
    await assertFails(batch.commit());
  });
  test('a move cannot be written without moving lastMoveSeq on', async () => {
    await seed(playing);
    await assertFails(
      setDoc(doc(as('host'), 'rooms/ABC234/moves/000001'), move(1, 'host')),
    );
  });
  test('lastMoveSeq cannot move on without its move', async () => {
    await seed(playing);
    await assertFails(updateDoc(room(as('host')), { lastMoveSeq: 1, version: 6 }));
  });
  test('the side to act passes the turn', async () => {
    await seed(playing);
    await assertSucceeds(updateDoc(room(as('host')), { turn: 'guest', version: 6 }));
    await assertFails(updateDoc(room(as('host')), { turn: 'host', version: 7 }));
  });
  test('either player closes the room; no one deletes it', async () => {
    await seed(playing);
    await assertFails(deleteDoc(room(as('host'))));
    await assertSucceeds(updateDoc(room(as('guest')), { status: 'abandoned', turn: null, version: 6 }));
    await assertFails(updateDoc(room(as('host')), { status: 'playing', version: 7 }));
  });
  test('the status cannot jump back', async () => {
    await seed(playing);
    await assertFails(updateDoc(room(as('host')), { status: 'waiting', version: 6 }));
  });

  // ---- Stage 4: coming back, rematch, heartbeat ----

  test('a new room starts its first match from move 0', async () => {
    await env.clearFirestore();
    await assertFails(setDoc(room(as('host')), { ...newRoom('ABC234', 'host'), since: 3 }));
  });
  test('a thrower back from a reload fills its lost throw in with the board from before it, and keeps the turn', async () => {
    await seed(playing);
    await released();
    const db = as('host');
    const batch = writeBatch(db);
    batch.update(doc(db, 'rooms/ABC234/moves/000001'), { result: { phase: 'aiming' } });
    batch.update(room(db), { board: board(1, 'aiming'), version: 7 });
    await assertSucceeds(batch.commit());
    // The other side cannot do it for them.
    await seed(playing);
    await released();
    const g = as('guest');
    const theirs = writeBatch(g);
    theirs.update(doc(g, 'rooms/ABC234/moves/000001'), { result: { phase: 'aiming' } });
    theirs.update(room(g), { board: board(1, 'aiming'), version: 7 });
    await assertFails(theirs.commit());
  });
  test('the players read the current match\'s moves only, by their number', async () => {
    await seed(playing);
    await released();
    const moves = (db) => query(collection(db, 'rooms/ABC234/moves'), where('seq', '>', 0), orderBy('seq'));
    await assertSucceeds(getDocs(moves(as('guest'))));
    await assertFails(getDocs(moves(as('third'))));
  });
  test('the heartbeat is a time, written while the room is open, in any stage', async () => {
    for (const status of ['waiting', 'teamSelect', 'playing', 'finished']) {
      await seed({ ...picked, status });
      await assertSucceeds(updateDoc(room(as('host')), { 'lastSeen.host': Timestamp.now(), version: 2 }));
    }
    await assertFails(updateDoc(room(as('host')), { 'lastSeen.host': 'now', version: 3 }));
  });
  const finished = { ...picked, expiresAt: EXPIRES, status: 'finished', turn: null, version: 9, lastMoveSeq: 12, board: board(12, 'over'), result: { winner: 'host' } };
  const restart = (extra = {}) => ({
    status: 'teamSelect', first: 'guest', turn: null, board: null, result: null, since: 12,
    ready: { host: false, guest: false }, rematch: { host: false, guest: false }, version: 10, ...extra,
  });
  test('each side asks for a rematch, or takes it back, for itself only, once the match is over', async () => {
    await seed(finished);
    await assertSucceeds(updateDoc(room(as('guest')), { 'rematch.guest': true, version: 10 }));
    await assertSucceeds(updateDoc(room(as('guest')), { 'rematch.guest': false, version: 11 }));
    await assertFails(updateDoc(room(as('guest')), { 'rematch.host': true, version: 12 }));
    await assertFails(updateDoc(room(as('third')), { 'rematch.guest': true, version: 12 }));
    await assertFails(updateDoc(room(as('guest')), { 'rematch.guest': 'yes', version: 12 }));
    await seed({ ...picked, ...playing });
    await assertFails(updateDoc(room(as('guest')), { 'rematch.guest': true, version: 6 }));
  });
  test('the second wish starts the rematch in the same write, whoever makes it', async () => {
    for (const [asker, second] of [['host', 'guest'], ['guest', 'host']]) {
      await seed({ ...finished, rematch: { host: asker === 'host', guest: asker === 'guest' } });
      await assertSucceeds(updateDoc(room(as(second)), restart()));
    }
  });
  test('no rematch without the other side\'s wish', async () => {
    await seed(finished);
    await assertFails(updateDoc(room(as('host')), restart()));
    await seed({ ...finished, rematch: { host: true, guest: false } });
    await assertFails(updateDoc(room(as('host')), restart()));
  });
  test('a rematch starts clean: no one ready, no board, turn or result, moves numbered on from the last', async () => {
    await seed({ ...finished, rematch: { host: true, guest: true } });
    const db = as('host');
    await assertFails(updateDoc(room(db), restart({ ready: { host: true, guest: false } })));
    await assertFails(updateDoc(room(db), restart({ board: board(12, 'over') })));
    await assertFails(updateDoc(room(db), restart({ result: { winner: 'host' } })));
    await assertFails(updateDoc(room(db), restart({ turn: 'guest' })));
    await assertFails(updateDoc(room(db), restart({ since: 0 })));
    await assertFails(updateDoc(room(db), restart({ rematch: { host: true, guest: false } })));
    await assertFails(updateDoc(room(db), restart({ lastMoveSeq: 0 })));
    await assertFails(updateDoc(room(db), restart({ 'teams.guest': A })));
    await assertSucceeds(updateDoc(room(db), restart()));
    // From there the kept squads go ready, and the next match's first move is one past the last match's.
    await assertSucceeds(updateDoc(room(as('host')), { 'ready.host': true, version: 11 }));
    await assertSucceeds(updateDoc(room(as('guest')), { 'ready.guest': true, status: 'playing', turn: 'guest', version: 12 }));
    const g = as('guest');
    const batch = writeBatch(g);
    batch.set(doc(g, 'rooms/ABC234/moves/000013'), { ...move(13, 'guest'), expiresAt: EXPIRES });
    batch.update(room(g), { lastMoveSeq: 13, version: 13 });
    await assertSucceeds(batch.commit());
  });
  test('a closed room takes no rematch', async () => {
    await seed({ ...finished, status: 'abandoned', rematch: { host: true, guest: false } });
    await assertFails(updateDoc(room(as('guest')), restart()));
    await assertFails(updateDoc(room(as('guest')), { 'rematch.guest': true, version: 10 }));
  });

  let failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`ok   ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}\n     ${error.message}`);
    }
  }
  await env.cleanup();
  assert.equal(failed, 0, `${failed} of ${tests.length} rules tests failed`);
  console.log(`${tests.length} rules tests passed`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
