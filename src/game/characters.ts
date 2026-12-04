// Throwers to choose from. They differ only in looks: every character throws with the same physics.

import { BATONS_PER_TURN } from './court';

/** How the torso is shaped. */
export type BodyShape = 'barrel' | 'block' | 'slim' | 'round';
/** What sits on (or is) the head. */
export type Headwear =
  | 'horns'
  | 'beanie'
  | 'antenna'
  | 'straw'
  | 'wizard'
  | 'chef'
  | 'helmet'
  | 'hood'
  | 'ears'
  | 'cap';

export interface Character {
  id: CharacterId;
  name: string;
  body: BodyShape;
  headwear: Headwear;
  colors: {
    body: string;
    legs: string;
    skin: string;
    headwear: string;
    /** Second headwear color: horns, a pom-pom, the antenna tip, a hat band, a plume, inner ears. */
    trim: string;
  };
}

export const CHARACTER_IDS = [
  'viking',
  'lumberjack',
  'robot',
  'farmer',
  'wizard',
  'chef',
  'knight',
  'ninja',
  'rabbit',
  'slugger',
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export const CHARACTERS: Record<CharacterId, Character> = {
  viking: {
    id: 'viking',
    name: 'ヴァイキング',
    body: 'barrel',
    headwear: 'horns',
    colors: { body: '#3f6fb5', legs: '#5a4632', skin: '#f2c9a0', headwear: '#a7adb4', trim: '#f4ecd6' },
  },
  lumberjack: {
    id: 'lumberjack',
    name: 'きこり',
    body: 'block',
    headwear: 'beanie',
    colors: { body: '#c23b30', legs: '#2f4a6b', skin: '#e0ac7e', headwear: '#2e7d4f', trim: '#f4f4f4' },
  },
  robot: {
    id: 'robot',
    name: 'ロボ',
    body: 'block',
    headwear: 'antenna',
    colors: { body: '#9aa6b2', legs: '#5d6873', skin: '#c8d2dc', headwear: '#5d6873', trim: '#ff4d4d' },
  },
  farmer: {
    id: 'farmer',
    name: 'のうか',
    body: 'slim',
    headwear: 'straw',
    colors: { body: '#7cb342', legs: '#3d5afe', skin: '#c68a5c', headwear: '#e8c766', trim: '#b8432f' },
  },
  wizard: {
    id: 'wizard',
    name: 'まほうつかい',
    body: 'slim',
    headwear: 'wizard',
    colors: { body: '#5b3f9e', legs: '#2d2350', skin: '#f0d0b0', headwear: '#3b2a75', trim: '#ffd54a' },
  },
  chef: {
    id: 'chef',
    name: 'コック',
    body: 'barrel',
    headwear: 'chef',
    colors: { body: '#f5f5f0', legs: '#333333', skin: '#f2c9a0', headwear: '#ffffff', trim: '#d64541' },
  },
  knight: {
    id: 'knight',
    name: 'きし',
    body: 'block',
    headwear: 'helmet',
    colors: { body: '#b8c0c8', legs: '#6b7480', skin: '#e8bf98', headwear: '#d0d6dc', trim: '#c0392b' },
  },
  ninja: {
    id: 'ninja',
    name: 'にんじゃ',
    body: 'slim',
    headwear: 'hood',
    colors: { body: '#2b2b38', legs: '#1d1d26', skin: '#e6b48c', headwear: '#2b2b38', trim: '#c62828' },
  },
  rabbit: {
    id: 'rabbit',
    name: 'うさぎ',
    body: 'round',
    headwear: 'ears',
    colors: { body: '#f7f2ec', legs: '#e9dfd4', skin: '#ffffff', headwear: '#f7f2ec', trim: '#f4a6b8' },
  },
  slugger: {
    id: 'slugger',
    name: 'やきゅうせんしゅ',
    body: 'round',
    headwear: 'cap',
    colors: { body: '#ffffff', legs: '#1f3a68', skin: '#d9a077', headwear: '#1f3a68', trim: '#e53935' },
  },
};

export const CHARACTER_LIST: readonly Character[] = CHARACTER_IDS.map((id) => CHARACTERS[id]);

/** Each team fields one member per baton; they throw in the order they were picked. */
export const SQUAD_SIZE = BATONS_PER_TURN;
export type Squad = readonly CharacterId[];

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Fills `squad` up to SQUAD_SIZE with random characters not already in it. Characters in `avoid`
 * (the other team's) come last, so the two sides look as different as the roster allows.
 */
export function fillSquad(squad: Squad, avoid: Squad = [], random: () => number = Math.random): CharacterId[] {
  const free = CHARACTER_IDS.filter((id) => !squad.includes(id));
  const fresh = shuffled(free.filter((id) => !avoid.includes(id)), random);
  const shared = shuffled(free.filter((id) => avoid.includes(id)), random);
  return [...squad, ...fresh, ...shared].slice(0, SQUAD_SIZE);
}
