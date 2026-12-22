// Where a match is played. A stage is a place (scenery) with its own ground; the ground decides how
// the baton bounces, slides and rolls.

export const GROUND_IDS = ['grass', 'sand', 'snow', 'soil'] as const;
export type GroundId = (typeof GROUND_IDS)[number];

/** The prediction of the slide after landing; see `previewTrajectory`. */
export interface RollModel {
  /** Share of horizontal speed kept on a flat landing; steeper landings keep less. */
  keep: number;
  /** Deceleration while sliding, m/s². */
  decel: number;
}

export interface Ground {
  id: GroundId;
  name: string;
  /** One line on how it plays. */
  feel: string;
  /** The short version the stage card shows after the ground's name, e.g. 「よく滑る」. */
  tagline: string;
  /**
   * The ground's colour on the white postcard card (watermark kanji and bottom bar). Not the court
   * colour: snow's court is near-white and would vanish on the card, so snow takes a steel blue.
   */
  accent: string;
  /** Wood on this ground. */
  friction: number;
  restitution: number;
  /** Rolling resistance: deceleration of the baton while it touches the ground, as a share of g. */
  rolling: number;
  /** Share of the baton's speed and spin the ground soaks up each time it lands: soft ground is high. */
  absorb: number;
  /** Fitted to the physics above by `scripts/fit-roll.ts`: for a baton, and for a kubb thrown in. */
  roll: RollModel;
  inkastRoll: RollModel;
  /** `line` marks the court out, so it has to stand out from the ground. */
  colors: { court: string; outfield: string; line: string };
}

export const GROUNDS: Record<GroundId, Ground> = {
  grass: {
    id: 'grass',
    name: '芝',
    tagline: '標準',
    accent: '#4f9a3a',
    feel: '適度に跳ねて転がる、標準的な地面',
    friction: 0.35,
    restitution: 0.3,
    rolling: 0.1,
    absorb: 0.1,
    roll: { keep: 0.37, decel: 3.8 },
    inkastRoll: { keep: 0.72, decel: 5.2 },
    colors: { court: '#4f9a3a', outfield: '#3c7a2c', line: '#f4f4f4' },
  },
  sand: {
    id: 'sand',
    name: '砂',
    tagline: 'よく転がる',
    accent: '#c9a959',
    feel: 'あまり跳ねないが、着地後はよく転がる',
    friction: 0.75,
    restitution: 0.05,
    rolling: 0.15,
    absorb: 0.15,
    roll: { keep: 0.31, decel: 3.7 },
    inkastRoll: { keep: 0.66, decel: 5.4 },
    colors: { court: '#e3cf9b', outfield: '#d6bf86', line: '#f4f4f4' },
  },
  snow: {
    id: 'snow',
    name: '雪',
    tagline: 'よく滑る',
    accent: '#6f9cc4',
    feel: 'ほとんど跳ねず、よく滑ってどこまでも転がる',
    friction: 0.01,
    restitution: 0,
    rolling: 0.005,
    absorb: 0.05,
    roll: { keep: 0.67, decel: 7.7 },
    inkastRoll: { keep: 0.66, decel: 4.1 },
    colors: { court: '#f4f7fb', outfield: '#e6edf5', line: '#2f5d8a' },
  },
  soil: {
    id: 'soil',
    name: '土',
    tagline: 'よく跳ねる',
    accent: '#a87b4f',
    feel: '固く締まっていてよく跳ね、よく転がる',
    friction: 0.25,
    restitution: 0.4,
    rolling: 0.03,
    absorb: 0,
    roll: { keep: 0.29, decel: 2 },
    inkastRoll: { keep: 0.74, decel: 4.2 },
    colors: { court: '#a87b4f', outfield: '#8c6440', line: '#f4f4f4' },
  },
};

export const STAGE_IDS = ['tachikawa', 'gotland', 'snowfield', 'garden'] as const;
export type StageId = (typeof STAGE_IDS)[number];

/** The countries the stages are in; each has its flag drawn in `CountryFlag`. */
export type Country = 'Japan' | 'Sweden' | 'Norway';

export interface Stage {
  id: StageId;
  /** A real place whose ground and scenery the stage takes after, e.g. 「立川・昭和記念公園」. */
  place: string;
  /** In English, as the stage select card shows it after the place: 「… in Japan」. */
  country: Country;
  /** The place in spaced capitals under its name on the postcard card, e.g. 「TACHIKAWA」. */
  roman: string;
  /** The ground the court is laid on here. */
  ground: GroundId;
  sky: string;
}

export const STAGES: Record<StageId, Stage> = {
  tachikawa: {
    id: 'tachikawa',
    place: '立川・昭和記念公園',
    roman: 'TACHIKAWA',
    country: 'Japan',
    ground: 'grass',
    sky: '#9fd3f5',
  },
  gotland: {
    id: 'gotland',
    place: 'ゴットランド・フォーレ島',
    roman: 'GOTLAND',
    country: 'Sweden',
    ground: 'sand',
    sky: '#b9d9ee',
  },
  snowfield: {
    id: 'snowfield',
    place: 'リレハンメル',
    roman: 'LILLEHAMMER',
    country: 'Norway',
    ground: 'snow',
    sky: '#cfdbe6',
  },
  garden: {
    id: 'garden',
    place: '金沢・兼六園',
    roman: 'KANAZAWA',
    country: 'Japan',
    ground: 'soil',
    sky: '#f3dcc0',
  },
};

export const STAGE_LIST: readonly Stage[] = STAGE_IDS.map((id) => STAGES[id]);

export const DEFAULT_STAGE: StageId = 'tachikawa';

/** Any one of the stages, each as likely: the scenery behind the screens before a match (issue #180). */
export function randomStage(random: () => number = Math.random): StageId {
  return STAGE_IDS[Math.min(STAGE_IDS.length - 1, Math.floor(random() * STAGE_IDS.length))];
}
