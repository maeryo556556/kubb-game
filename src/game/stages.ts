// Where a match is played. A stage is a place (scenery) with its own ground; the ground decides how
// the baton bounces, slides and rolls.

export const GROUND_IDS = ['grass', 'sand'] as const;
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

export const STAGE_IDS = ['tachikawa', 'gotland'] as const;
export type StageId = (typeof STAGE_IDS)[number];

export interface Stage {
  id: StageId;
  name: string;
  description: string;
  /** The ground the court is laid on here. */
  ground: GroundId;
  sky: string;
}

export const STAGES: Record<StageId, Stage> = {
  tachikawa: {
    id: 'tachikawa',
    name: '立川公園',
    description: '木々に囲まれた公園の広場',
    ground: 'grass',
    sky: '#9fd3f5',
  },
  gotland: {
    id: 'gotland',
    name: 'ゴットランド島',
    description: 'Kubb 発祥の地。海と石灰岩の奇岩ラウクが見えるスウェーデンの島',
    ground: 'sand',
    sky: '#b9d9ee',
  },
};

export const STAGE_LIST: readonly Stage[] = STAGE_IDS.map((id) => STAGES[id]);

export const DEFAULT_STAGE: StageId = 'tachikawa';
