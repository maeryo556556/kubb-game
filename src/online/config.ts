// The Firebase project online play talks to (issue #283), read from EXPO_PUBLIC_FIREBASE_* environment variables at
// build time. Nothing is committed: docs/online-setup.md says where the values come from and where they go. Without
// them the game runs as before, and the online button says online play is not set up.

import type { FirebaseOptions } from 'firebase/app';

/** The keys a web app's config needs; the rest of FirebaseOptions is optional for Auth and Firestore. */
export type FirebaseEnv = Record<
  'apiKey' | 'authDomain' | 'projectId' | 'appId' | 'storageBucket' | 'messagingSenderId',
  string | undefined
>;

/** The variable each key is read from, for the setup guide and the message when one is missing. */
export const ENV_NAMES: Record<keyof FirebaseEnv, string> = {
  apiKey: 'EXPO_PUBLIC_FIREBASE_API_KEY',
  authDomain: 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  projectId: 'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  appId: 'EXPO_PUBLIC_FIREBASE_APP_ID',
  storageBucket: 'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
};

const REQUIRED: readonly (keyof FirebaseEnv)[] = ['apiKey', 'authDomain', 'projectId', 'appId'];

export type FirebaseSetup = { kind: 'ready'; options: FirebaseOptions } | { kind: 'missing'; missing: readonly string[] };

/** The options to start Firebase with, or the variables still missing. */
export function firebaseSetup(env: FirebaseEnv): FirebaseSetup {
  const missing = REQUIRED.filter((key) => !env[key]?.trim()).map((key) => ENV_NAMES[key]);
  if (missing.length > 0) return { kind: 'missing', missing };
  const options: FirebaseOptions = {};
  for (const key of Object.keys(ENV_NAMES) as (keyof FirebaseEnv)[]) {
    const value = env[key]?.trim();
    if (value) options[key] = value;
  }
  return { kind: 'ready', options };
}

// Expo inlines EXPO_PUBLIC_ variables only where they are written out in full like this.
export const FIREBASE_SETUP: FirebaseSetup = firebaseSetup({
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
});

/**
 * The address a share URL points at. On the web it is the page itself; a native build has no page of its own, so
 * it points at the GitHub Pages build unless EXPO_PUBLIC_ONLINE_SHARE_URL says otherwise.
 */
export const DEFAULT_SHARE_BASE = process.env.EXPO_PUBLIC_ONLINE_SHARE_URL || 'https://maeryo556556.github.io/kubb-game/';

/**
 * For trying online play locally: with EXPO_PUBLIC_FIREBASE_EMULATOR_HOST set (e.g. 127.0.0.1), Auth and Firestore
 * talk to the Firebase emulators on that host (ports 9099 and 8080) instead of the project.
 */
export const EMULATOR_HOST = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST || null;
