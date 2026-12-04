// Where a match is played. A stage is a place (scenery) and the ground the court is laid on; the
// ground decides how the baton bounces, slides and rolls.

export const GROUND_IDS = ['grass', 'soil', 'sand'] as const;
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
  /** Wood on this ground. */
  friction: number;
  restitution: number;
  /** Rolling resistance: deceleration of the baton while it touches the ground, as a share of g. */
  rolling: number;
  /** Share of the baton's speed and spin the ground soaks up each time it lands: soft ground is high. */
  absorb: number;
  /** Fitted to the physics above by `scripts/fit-roll.ts`. */
  roll: RollModel;
  colors: { court: string; outfield: string };
}

export const GROUNDS: Record<GroundId, Ground> = {
  grass: {
    id: 'grass',
    name: '芝',
    feel: '適度に跳ねて転がる、標準的な地面',
    friction: 0.35,
    restitution: 0.3,
    rolling: 0.1,
    absorb: 0.1,
    roll: { keep: 0.63, decel: 4.3 },
    colors: { court: '#4f9a3a', outfield: '#3c7a2c' },
  },
  soil: {
    id: 'soil',
    name: '土',
    feel: '固く締まっていてよく跳ね、よく転がる',
    friction: 0.25,
    restitution: 0.4,
    rolling: 0.03,
    absorb: 0,
    roll: { keep: 0.58, decel: 2.4 },
    colors: { court: '#a87b4f', outfield: '#8c6440' },
  },
  sand: {
    id: 'sand',
    name: '砂',
    feel: 'ほとんど跳ねず、バトンが食い込んで止まりやすい',
    friction: 0.75,
    restitution: 0.05,
    rolling: 0.6,
    absorb: 0.5,
    roll: { keep: 0.29, decel: 4.3 },
    colors: { court: '#e3cf9b', outfield: '#d6bf86' },
  },
};

export const LOCATION_IDS = ['tachikawa', 'gotland'] as const;
export type LocationId = (typeof LOCATION_IDS)[number];

export interface Location {
  id: LocationId;
  name: string;
  description: string;
  /** Grounds the place has a court on; the first is the default. */
  grounds: readonly GroundId[];
  sky: string;
}

export const LOCATIONS: Record<LocationId, Location> = {
  tachikawa: {
    id: 'tachikawa',
    name: '立川公園',
    description: '木々に囲まれた公園の広場',
    grounds: ['grass', 'soil'],
    sky: '#9fd3f5',
  },
  gotland: {
    id: 'gotland',
    name: 'ゴットランド島',
    description: 'Kubb 発祥の地。海と石灰岩の奇岩ラウクが見えるスウェーデンの島',
    grounds: ['grass', 'sand'],
    sky: '#b9d9ee',
  },
};

export const LOCATION_LIST: readonly Location[] = LOCATION_IDS.map((id) => LOCATIONS[id]);

export interface Stage {
  location: LocationId;
  ground: GroundId;
}

export const DEFAULT_STAGE: Stage = { location: 'tachikawa', ground: 'grass' };
