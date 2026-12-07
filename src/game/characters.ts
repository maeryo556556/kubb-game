// Throwers to choose from. Each has its own looks and its own ratings (issue #87); see stats.ts.

import { BATONS_PER_TURN } from './court';
import { GroundId } from './stages';
import { Range, Rating, Stats } from './stats';

/** How the torso is shaped. */
export type BodyShape = 'barrel' | 'block' | 'slim' | 'round';
/** What sits on (or is) the head. */
export type Headwear =
  | 'horns'
  | 'parted'
  | 'bun'
  | 'school'
  | 'beanie'
  | 'antenna'
  | 'witch'
  | 'chef'
  | 'hood'
  | 'ears'
  | 'cap';

export interface Character {
  id: CharacterId;
  name: string;
  body: BodyShape;
  headwear: Headwear;
  stats: Stats;
  colors: {
    body: string;
    legs: string;
    skin: string;
    headwear: string;
    /** Second headwear color: horns, a pom-pom, the antenna tip, a hat band, a plume, inner ears. */
    trim: string;
    /** Eyebrows, hair, beards and moustaches. */
    hair: string;
    shoes: string;
  };
}

/**
 * In the order of issue #179's roster of fifteen, of whom these are drawn so far: angel, macho, doctor and alien are
 * still to come, between the slugger and the ninja.
 */
export const CHARACTER_IDS = [
  'papa',
  'mama',
  'kid',
  'viking',
  'lumberjack',
  'robot',
  'witch',
  'chef',
  'rabbit',
  'slugger',
  'ninja',
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

/** Ratings in the order of issue #87's table: accuracy, power, inkast, luck, spin, stability (18 in all). */
function stats(
  accuracy: Rating,
  power: Rating,
  inkast: Rating,
  luck: Rating,
  spin: Rating,
  stability: Rating,
  range: Range,
  favorite: GroundId | null,
): Stats {
  return { accuracy, power, inkast, luck, spin, stability, range, favorite };
}

export const CHARACTERS: Record<CharacterId, Character> = {
  papa: {
    id: 'papa',
    name: 'パパ',
    body: 'barrel',
    headwear: 'parted',
    // A steady all-rounder with a dad's arm, at home on the lawn of the local park; not one for lucky breaks.
    stats: stats(3, 4, 3, 2, 2, 4, 'allround', 'grass'),
    colors: {
      body: '#8fb4de',
      legs: '#a88d5e',
      skin: '#efc39b',
      headwear: '#3b2a1e',
      trim: '#2b3f6b',
      hair: '#3b2a1e',
      shoes: '#5a3825',
    },
  },
  mama: {
    id: 'mama',
    name: 'ママ',
    body: 'slim',
    headwear: 'bun',
    // Careful hands: true close in and the best at placing a kubb, if not strong; she keeps the garden's soil.
    stats: stats(4, 2, 5, 3, 2, 2, 'short', 'soil'),
    colors: {
      body: '#e57c93',
      legs: '#3f4f7a',
      skin: '#f6d3b8',
      headwear: '#6b3a22',
      trim: '#fbf1dc',
      hair: '#6b3a22',
      shoes: '#c0504d',
    },
  },
  kid: {
    id: 'kid',
    name: 'こども',
    body: 'round',
    headwear: 'school',
    // Small and wild but lucky, with a lively spin; happiest in the sandpit.
    stats: stats(2, 1, 3, 5, 4, 3, 'short', 'sand'),
    colors: {
      body: '#55b4e6',
      legs: '#f6d0a8',
      skin: '#f6d0a8',
      headwear: '#ffd23a',
      trim: '#d93c3c',
      hair: '#3a2618',
      shoes: '#3d6fd9',
    },
  },
  viking: {
    id: 'viking',
    name: 'ヴァイキング',
    body: 'barrel',
    headwear: 'horns',
    stats: stats(3, 5, 2, 3, 2, 3, 'long', 'snow'),
    colors: {
      body: '#3f6fb5',
      legs: '#5a4632',
      skin: '#f2c9a0',
      headwear: '#a7adb4',
      trim: '#f4ecd6',
      hair: '#c9692b',
      shoes: '#4a3626',
    },
  },
  lumberjack: {
    id: 'lumberjack',
    name: '木こり',
    body: 'block',
    headwear: 'beanie',
    stats: stats(2, 5, 2, 2, 3, 4, 'allround', 'soil'),
    colors: {
      body: '#c23b30',
      legs: '#2f4a6b',
      skin: '#e0ac7e',
      headwear: '#2e7d4f',
      trim: '#f4f4f4',
      hair: '#5a3a22',
      shoes: '#3b2a1c',
    },
  },
  robot: {
    id: 'robot',
    name: 'ロボ',
    body: 'block',
    headwear: 'antenna',
    stats: stats(5, 2, 3, 1, 2, 5, 'allround', null),
    colors: {
      body: '#9aa6b2',
      legs: '#5d6873',
      skin: '#c8d2dc',
      headwear: '#5d6873',
      trim: '#ff4d4d',
      hair: '#5d6873',
      shoes: '#4a545e',
    },
  },
  witch: {
    id: 'witch',
    name: '魔女',
    body: 'slim',
    headwear: 'witch',
    stats: stats(2, 2, 5, 5, 3, 1, 'short', 'snow'),
    colors: {
      body: '#6a3fb0',
      legs: '#2d2350',
      skin: '#f3d6bd',
      headwear: '#2a2140',
      trim: '#ffcf40',
      hair: '#d2552b',
      shoes: '#1f1a2e',
    },
  },
  chef: {
    id: 'chef',
    name: 'コック',
    body: 'barrel',
    headwear: 'chef',
    stats: stats(3, 3, 3, 3, 5, 1, 'short', 'sand'),
    colors: {
      body: '#f5f5f0',
      legs: '#333333',
      skin: '#f2c9a0',
      headwear: '#ffffff',
      trim: '#d64541',
      hair: '#3a2a1c',
      shoes: '#222222',
    },
  },
  ninja: {
    id: 'ninja',
    name: '忍者',
    body: 'slim',
    headwear: 'hood',
    stats: stats(4, 2, 4, 3, 4, 1, 'short', 'sand'),
    colors: {
      body: '#2b2b38',
      legs: '#1d1d26',
      skin: '#e6b48c',
      headwear: '#2b2b38',
      trim: '#c62828',
      hair: '#1d1d26',
      shoes: '#1d1d26',
    },
  },
  rabbit: {
    id: 'rabbit',
    name: 'ウサギ',
    body: 'round',
    headwear: 'ears',
    stats: stats(3, 1, 3, 5, 2, 4, 'short', 'soil'),
    colors: {
      body: '#f7f2ec',
      legs: '#e9dfd4',
      skin: '#ffffff',
      headwear: '#f7f2ec',
      trim: '#f4a6b8',
      hair: '#f7f2ec',
      shoes: '#f7f2ec',
    },
  },
  slugger: {
    id: 'slugger',
    name: '野球選手',
    body: 'round',
    headwear: 'cap',
    stats: stats(4, 5, 1, 3, 4, 1, 'long', 'grass'),
    // A white uniform with royal blue cap, piping, number, socks and belt (issue #161): the colours only, no team's marks.
    colors: {
      body: '#ffffff',
      legs: '#eef1f6',
      skin: '#d9a077',
      headwear: '#1f5fb8',
      trim: '#1f5fb8',
      hair: '#2a1d14',
      shoes: '#15284d',
    },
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
