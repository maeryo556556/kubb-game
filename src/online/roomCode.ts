/**
 * Room codes for online play (issue #283): six characters from an alphabet without the look-alikes 0/O, 1/I/L, so a
 * code read aloud or copied by hand comes out right. 31^6 ≈ 8.9 × 10^8 codes.
 */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 6;

/** The query parameter a share URL carries the code in: `…/kubb-game/?room=ABC234`. */
export const ROOM_QUERY_KEY = 'room';

declare const roomCodeBrand: unique symbol;
/** A string that passed `parseRoomCode`. */
export type RoomCode = string & { readonly [roomCodeBrand]: true };

/** A fresh code; `random` returns [0, 1) like Math.random. */
export function generateRoomCode(random: () => number = Math.random): RoomCode {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length) % ROOM_CODE_ALPHABET.length];
  }
  return code as RoomCode;
}

/** What the player typed as a code, or null if it cannot be one. Case, spaces and hyphens are ignored. */
export function parseRoomCode(input: string): RoomCode | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== ROOM_CODE_LENGTH) return null;
  for (const c of code) if (!ROOM_CODE_ALPHABET.includes(c)) return null;
  return code as RoomCode;
}

/** The URL to share: `base` (the game's own address) with the code in its query. */
export function roomShareUrl(base: string, code: RoomCode): string {
  const url = new URL(base);
  url.hash = '';
  url.searchParams.set(ROOM_QUERY_KEY, code);
  return url.toString();
}

/** The code a share URL carries, or null if `url` has none or is not a URL. */
export function roomCodeFromUrl(url: string | null | undefined): RoomCode | null {
  if (!url) return null;
  try {
    const value = new URL(url).searchParams.get(ROOM_QUERY_KEY);
    return value === null ? null : parseRoomCode(value);
  } catch {
    return null;
  }
}

/** How many fresh codes `claimRoomCode` tries before it gives up. */
export const CLAIM_ATTEMPTS = 5;

/**
 * Draws codes until `tryClaim` takes one (it returns false when the code is in use) and returns it; null once
 * `attempts` codes in a row were taken, which with 31^6 codes means something other than bad luck is wrong.
 */
export async function claimRoomCode(
  tryClaim: (code: RoomCode) => Promise<boolean>,
  random: () => number = Math.random,
  attempts = CLAIM_ATTEMPTS,
): Promise<RoomCode | null> {
  for (let i = 0; i < attempts; i++) {
    const code = generateRoomCode(random);
    if (await tryClaim(code)) return code;
  }
  return null;
}
