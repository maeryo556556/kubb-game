// Throwers to choose from. Each has its own looks and its own ratings (issue #87); see stats.ts. Inkast is polarised: a few specialists at 8-10, everyone else at 1-3, so the one inkast thrower in a team of six is obvious.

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
  | 'cap'
  | 'halo'
  | 'flattop'
  | 'goggles'
  | 'antennae';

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

/** In the order of issue #179's roster of fifteen. */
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
  'angel',
  'macho',
  'doctor',
  'ninja',
  'alien',
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

/** Ratings in the order of issue #87's table: accuracy, power, inkast, luck, spin, stability (weighted: accuracy and stability count 1.5x, issue #268). */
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
    stats: stats(7, 9, 2, 5, 5, 8, 'allround', 'grass'),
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
    stats: stats(8, 3, 10, 6, 3, 6, 'short', 'soil'),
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
    stats: stats(4, 3, 3, 10, 9, 8, 'short', 'sand'),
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
    stats: stats(5, 10, 2, 9, 4, 7, 'long', 'snow'),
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
    stats: stats(4, 10, 3, 7, 6, 7, 'allround', 'soil'),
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
    stats: stats(10, 3, 3, 1, 7, 10, 'allround', null),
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
    stats: stats(4, 5, 9, 10, 8, 3, 'short', 'snow'),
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
    stats: stats(6, 8, 2, 9, 10, 3, 'short', 'sand'),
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
    stats: stats(9, 3, 8, 8, 7, 2, 'short', 'sand'),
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
    stats: stats(6, 2, 3, 10, 6, 9, 'short', 'soil'),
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
    stats: stats(8, 10, 1, 10, 7, 2, 'long', 'grass'),
    // A white uniform with royal blue cap, piping, socks and belt (issue #161), worn the way a tall
    // two-way star wears it (issue #371): black hair, clean-shaven, number 17. No team's name or marks.
    colors: {
      body: '#ffffff',
      legs: '#eef1f6',
      skin: '#e0a878',
      headwear: '#1f5fb8',
      trim: '#1f5fb8',
      hair: '#14100c',
      shoes: '#15284d',
    },
  },
  angel: {
    id: 'angel',
    name: '天使',
    body: 'slim',
    headwear: 'halo',
    // Blessed with the best of luck and a gentle, true hand that lays kubbs softly, but no strength; sees the whole
    // court from above, so the same at any distance; at home on snow as white as the clouds.
    stats: stats(8, 2, 9, 10, 4, 4, 'allround', 'snow'),
    colors: {
      body: '#fbfaf5',
      legs: '#f6dcc6',
      skin: '#f8dcc4',
      headwear: '#ffe27a',
      trim: '#e2b340',
      hair: '#f0c75e',
      shoes: '#f8dcc4',
    },
  },
  macho: {
    id: 'macho',
    name: 'マッチョ',
    body: 'block',
    headwear: 'flattop',
    // All muscle: the strongest arm and a rock-solid core that never wobbles, made for the long throw; no finesse or
    // luck. Trains on the beach's sand.
    stats: stats(4, 10, 2, 7, 3, 10, 'long', 'sand'),
    colors: {
      body: '#d08a5c',
      legs: '#d08a5c',
      skin: '#d08a5c',
      headwear: '#d93a3a',
      trim: '#f2c230',
      hair: '#1e1a18',
      shoes: '#2a2a2a',
    },
  },
  doctor: {
    id: 'doctor',
    name: '博士',
    body: 'barrel',
    headwear: 'goggles',
    // Works out every throw: the truest aim and a calculated spin and inkast, best on long throws where the sums pay
    // off, but a frail arm and no faith in luck. Studies on the lawn of the campus.
    stats: stats(10, 2, 8, 6, 6, 4, 'long', 'grass'),
    colors: {
      body: '#f4f6f8',
      legs: '#4a4f5a',
      skin: '#f0c8a8',
      headwear: '#3a3f47',
      trim: '#7fd3e8',
      hair: '#f2f2f2',
      shoes: '#5a3825',
    },
  },
  alien: {
    id: 'alien',
    name: 'エイリアン',
    body: 'slim',
    headwear: 'antennae',
    // Throws like a flying saucer, with the strongest spin and uncanny luck, best close in; unsteady on this planet.
    // Leaves its crop circles in the fields' soil.
    stats: stats(4, 8, 3, 10, 10, 4, 'short', 'soil'),
    colors: {
      body: '#6f4fc4',
      legs: '#4b3796',
      skin: '#8fd36b',
      headwear: '#7cc25a',
      trim: '#ff5cc8',
      hair: '#5fae47',
      shoes: '#c7ccd4',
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
