import { describe, expect, test } from '@jest/globals';

import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  RoomCode,
  claimRoomCode,
  generateRoomCode,
  parseRoomCode,
  roomCodeFromUrl,
  roomShareUrl,
} from '../roomCode';

/** A random source that plays back `values` in turn. */
const sequence = (values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('room codes', () => {
  test('leave out the characters that look alike', () => {
    for (const c of '01OIL') expect(ROOM_CODE_ALPHABET).not.toContain(c);
    expect(new Set(ROOM_CODE_ALPHABET).size).toBe(ROOM_CODE_ALPHABET.length);
  });

  test('are six characters from the alphabet, whatever the random source returns', () => {
    for (const r of [0, 0.5, 0.999999, 1 - Number.EPSILON]) {
      const code = generateRoomCode(() => r);
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      for (const c of code) expect(ROOM_CODE_ALPHABET).toContain(c);
    }
    expect(generateRoomCode(() => 0)).toBe('222222');
    expect(generateRoomCode(() => 0.999999)).toBe('ZZZZZZ');
  });

  test('a generated code parses back to itself', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode();
      expect(parseRoomCode(code)).toBe(code);
    }
  });

  test('typed codes ignore case, spaces and hyphens', () => {
    expect(parseRoomCode('abc234')).toBe('ABC234');
    expect(parseRoomCode(' ab c-234 ')).toBe('ABC234');
  });

  test('typed codes of the wrong length or with a look-alike are not codes', () => {
    expect(parseRoomCode('')).toBeNull();
    expect(parseRoomCode('ABC23')).toBeNull();
    expect(parseRoomCode('ABC2345')).toBeNull();
    expect(parseRoomCode('ABC230')).toBeNull();
    expect(parseRoomCode('ABCO23')).toBeNull();
    expect(parseRoomCode('ABC2I3')).toBeNull();
    expect(parseRoomCode('ABC2!3')).toBeNull();
  });
});

describe('share URLs', () => {
  const code = 'ABC234' as RoomCode;

  test('carry the code in the query of the game page', () => {
    expect(roomShareUrl('https://example.com/kubb-game/', code)).toBe('https://example.com/kubb-game/?room=ABC234');
  });

  test('replace a code already there and drop the fragment', () => {
    expect(roomShareUrl('https://example.com/kubb-game/?room=ZZZZZZ#x', code)).toBe(
      'https://example.com/kubb-game/?room=ABC234',
    );
  });

  test('give their code back', () => {
    expect(roomCodeFromUrl(roomShareUrl('https://example.com/kubb-game/', code))).toBe(code);
    expect(roomCodeFromUrl('https://example.com/kubb-game/?room=abc234')).toBe(code);
  });

  test('without a valid code give none', () => {
    expect(roomCodeFromUrl('https://example.com/kubb-game/')).toBeNull();
    expect(roomCodeFromUrl('https://example.com/kubb-game/?room=nope')).toBeNull();
    expect(roomCodeFromUrl('not a url')).toBeNull();
    expect(roomCodeFromUrl(null)).toBeNull();
  });
});

describe('claiming a code', () => {
  test('takes the first free code', async () => {
    const tried: string[] = [];
    const code = await claimRoomCode(async (c) => {
      tried.push(c);
      return true;
    }, sequence([0]));
    expect(code).toBe('222222');
    expect(tried).toEqual(['222222']);
  });

  test('draws again when a code is in use', async () => {
    const taken = new Set(['222222']);
    const tried: string[] = [];
    const code = await claimRoomCode(async (c) => {
      tried.push(c);
      return !taken.has(c);
    }, sequence([0, 0, 0, 0, 0, 0, 0.999999, 0.999999, 0.999999, 0.999999, 0.999999, 0.999999]));
    expect(tried).toEqual(['222222', 'ZZZZZZ']);
    expect(code).toBe('ZZZZZZ');
  });

  test('gives up after the set number of codes in use', async () => {
    let tries = 0;
    const code = await claimRoomCode(
      async () => {
        tries++;
        return false;
      },
      Math.random,
      3,
    );
    expect(code).toBeNull();
    expect(tries).toBe(3);
  });
});
