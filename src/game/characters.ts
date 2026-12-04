// Throwers to choose from. They differ only in looks: every character throws with the same physics.

/** How the torso is shaped. */
export type BodyShape = 'barrel' | 'block' | 'slim';
/** What sits on (or is) the head. */
export type Headwear = 'horns' | 'beanie' | 'antenna' | 'straw';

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
    /** Second headwear color: horns, a pom-pom, the antenna tip, a hat band. */
    trim: string;
  };
}

export const CHARACTER_IDS = ['viking', 'lumberjack', 'robot', 'farmer'] as const;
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
};

export const CHARACTER_LIST: readonly Character[] = CHARACTER_IDS.map((id) => CHARACTERS[id]);

/** A character for the computer: any but the player's, so the two sides look different. */
export function pickOpponent(player: CharacterId, random: () => number = Math.random): CharacterId {
  const rest = CHARACTER_IDS.filter((id) => id !== player);
  return rest[Math.floor(random() * rest.length)];
}
