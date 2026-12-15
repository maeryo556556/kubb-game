// Firebase for online play (issue #283): anonymous sign-in and the room documents in Firestore. The only module that
// imports Firebase; the rules of the room are in room.ts, and firestore.rules enforces them on the server.
//
// Auth keeps the anonymous user in IndexedDB on the web, so a reload signs back in as the same uid and the room
// takes them back. A native build keeps it in memory only (no AsyncStorage in this app yet): it gets the room back
// while the app stays open.

import { FirebaseApp, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import {
  DocumentData,
  Firestore,
  Timestamp,
  connectFirestoreEmulator,
  doc,
  getFirestore,
  onSnapshot,
  runTransaction,
} from 'firebase/firestore';

import { EMULATOR_HOST, FIREBASE_SETUP } from './config';
import { JoinVerdict, Room, SEATS, Seat, abandoned, joinVerdict, newRoom, parseRoom, withGuest } from './room';
import { RoomCode, claimRoomCode } from './roomCode';

interface Services {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let services: Services | null = null;

/** Firebase, started on first use. Throws if it is not set up: check `FIREBASE_SETUP` first. */
function firebase(): Services {
  if (services) return services;
  if (FIREBASE_SETUP.kind !== 'ready') throw new Error(`Firebase is not set up: ${FIREBASE_SETUP.missing.join(', ')}`);
  const app = initializeApp(FIREBASE_SETUP.options);
  services = { app, auth: getAuth(app), db: getFirestore(app) };
  if (EMULATOR_HOST) {
    connectAuthEmulator(services.auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(services.db, EMULATOR_HOST, 8080);
  }
  return services;
}

/** The uid of the anonymous user this device plays as, signing in the first time. */
export async function signIn(): Promise<string> {
  const { auth } = firebase();
  await auth.authStateReady();
  return auth.currentUser?.uid ?? (await signInAnonymously(auth)).user.uid;
}

const roomRef = (db: Firestore, code: RoomCode) => doc(db, 'rooms', code);

// Times are Firestore Timestamps in the document (the TTL policy needs `expiresAt` to be one), epoch ms in a Room.
const TIME_FIELDS = ['createdAt', 'expiresAt'] as const;

function toDocument(room: Room): DocumentData {
  const data: DocumentData = { ...room };
  for (const key of TIME_FIELDS) data[key] = Timestamp.fromMillis(room[key]);
  data.lastSeen = {
    host: room.lastSeen.host === null ? null : Timestamp.fromMillis(room.lastSeen.host),
    guest: room.lastSeen.guest === null ? null : Timestamp.fromMillis(room.lastSeen.guest),
  };
  return data;
}

const millis = (v: unknown): unknown => (v instanceof Timestamp ? v.toMillis() : v);

function fromDocument(data: DocumentData | undefined): Room | null {
  if (!data) return null;
  const plain: DocumentData = { ...data };
  for (const key of TIME_FIELDS) plain[key] = millis(data[key]);
  const seen = data.lastSeen as Record<string, unknown> | undefined;
  plain.lastSeen = seen && { host: millis(seen.host), guest: millis(seen.guest) };
  return parseRoom(plain);
}

/** Opens a new room with this device as host, under a code no other room has. */
export async function createRoom(): Promise<Room> {
  const uid = await signIn();
  const { db } = firebase();
  let created: Room | null = null;
  const code = await claimRoomCode((code) =>
    runTransaction(db, async (tx) => {
      const ref = roomRef(db, code);
      // A code still in use, or a dead room not yet swept away by the TTL policy: draw another.
      if ((await tx.get(ref)).exists()) return false;
      created = newRoom(code, uid, Date.now());
      tx.set(ref, toDocument(created));
      return true;
    }),
  );
  if (!code || !created) throw new Error('No free room code');
  return created;
}

export type EnterResult = { kind: 'entered'; room: Room; seat: Seat } | { kind: 'notFound' } | Exclude<JoinVerdict, { kind: 'join' | 'rejoin' }>;

/** Takes the guest seat of room `code`, or this device's seat back if it already has one. */
export async function enterRoom(code: RoomCode): Promise<EnterResult> {
  const uid = await signIn();
  const { db } = firebase();
  try {
    return await runTransaction(db, async (tx): Promise<EnterResult> => {
      const ref = roomRef(db, code);
      const room = fromDocument((await tx.get(ref)).data());
      if (!room) return { kind: 'notFound' };
      const now = Date.now();
      const verdict = joinVerdict(room, uid, now);
      switch (verdict.kind) {
        case 'rejoin':
          return { kind: 'entered', room, seat: verdict.seat };
        case 'join': {
          const joined = withGuest(room, uid, now);
          tx.update(ref, {
            guestUid: joined.guestUid,
            status: joined.status,
            version: joined.version,
            'lastSeen.guest': Timestamp.fromMillis(now),
          });
          return { kind: 'entered', room: joined, seat: 'guest' };
        }
        default:
          return verdict;
      }
    });
  } catch (error) {
    // The rules let no one but the two players read a room that has its guest: to anyone else it is full.
    if ((error as { code?: string }).code === 'permission-denied') return { kind: 'full' };
    throw error;
  }
}

/** Calls `onRoom` with the room now and after every change, until the returned function is called. */
export function watchRoom(code: RoomCode, onRoom: (room: Room | null) => void, onError: (error: Error) => void): () => void {
  const { db } = firebase();
  return onSnapshot(roomRef(db, code), (snap) => onRoom(fromDocument(snap.data())), onError);
}

/**
 * Applies `change` to the room as it is on the server, in a transaction, so a write made from a stale room (the other
 * player's write, a heartbeat) is retried from the fresh one. Resolves with the room after, or null if `change`
 * refused it or the room is gone.
 */
export async function changeRoom(code: RoomCode, change: (room: Room) => Room | null): Promise<Room | null> {
  const { db } = firebase();
  return runTransaction(db, async (tx) => {
    const ref = roomRef(db, code);
    const room = fromDocument((await tx.get(ref)).data());
    const next = room && change(room);
    if (!room || !next) return null;
    const fields: DocumentData = {
      status: next.status,
      teams: next.teams,
      ready: next.ready,
      turn: next.turn,
      version: next.version,
    };
    // Each side's own heartbeat only: the other half is not this side's to write, even unchanged.
    for (const seat of SEATS) {
      const seen = next.lastSeen[seat];
      if (seen !== room.lastSeen[seat]) fields[`lastSeen.${seat}`] = seen === null ? null : Timestamp.fromMillis(seen);
    }
    tx.update(ref, fields);
    return next;
  });
}

/** Closes the room for both players. */
export async function leaveRoom(room: Room): Promise<void> {
  await changeRoom(room.code, (r) => (r.status === 'abandoned' ? null : abandoned(r)));
}
