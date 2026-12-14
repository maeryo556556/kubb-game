import { describe, expect, test } from '@jest/globals';

import { FirebaseEnv, firebaseSetup } from '../config';

const FULL: FirebaseEnv = {
  apiKey: 'key',
  authDomain: 'demo.firebaseapp.com',
  projectId: 'demo',
  appId: '1:2:web:3',
  storageBucket: undefined,
  messagingSenderId: '',
};

describe('the Firebase setup', () => {
  test('is ready with the four required values, and drops the empty ones', () => {
    expect(firebaseSetup(FULL)).toEqual({
      kind: 'ready',
      options: { apiKey: 'key', authDomain: 'demo.firebaseapp.com', projectId: 'demo', appId: '1:2:web:3' },
    });
  });

  test('names the variables still missing', () => {
    expect(firebaseSetup({ ...FULL, apiKey: undefined, projectId: '  ' })).toEqual({
      kind: 'missing',
      missing: ['EXPO_PUBLIC_FIREBASE_API_KEY', 'EXPO_PUBLIC_FIREBASE_PROJECT_ID'],
    });
  });

  test('with nothing set, online play is simply off', () => {
    const none = Object.fromEntries(Object.keys(FULL).map((k) => [k, undefined])) as FirebaseEnv;
    expect(firebaseSetup(none).kind).toBe('missing');
  });
});
