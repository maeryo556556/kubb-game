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
  /** Wood on this ground. */
  friction: number;
  restitution: number;
  /** Rolling resistance: deceleration of the baton while it touches the ground, as a share of g. */
  rolling: number;
  /** Share of the baton's speed and spin the ground soaks up each time it lands: soft ground is high. */
  absorb: number;
  /** Fitted to the physics above by `scripts/fit-roll.ts`. */
  roll: RollModel;
  /** `line` marks the court out, so it has to stand out from the ground. */
  colors: { court: string; outfield: string; line: string };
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
    colors: { court: '#4f9a3a', outfield: '#3c7a2c', line: '#f4f4f4' },
  },
  sand: {
    id: 'sand',
    name: '砂',
    feel: 'あまり跳ねないが、着地後はよく転がる',
    friction: 0.75,
    restitution: 0.05,
    rolling: 0.15,
    absorb: 0.15,
    roll: { keep: 0.52, decel: 4.5 },
    colors: { court: '#e3cf9b', outfield: '#d6bf86', line: '#f4f4f4' },
  },
  snow: {
    id: 'snow',
    name: '雪',
    feel: 'ほとんど跳ねず、よく滑ってどこまでも転がる',
    friction: 0.01,
    restitution: 0,
    rolling: 0.005,
    absorb: 0.05,
    roll: { keep: 0.77, decel: 5.7 },
    colors: { court: '#f4f7fb', outfield: '#e6edf5', line: '#2f5d8a' },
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
    colors: { court: '#a87b4f', outfield: '#8c6440', line: '#f4f4f4' },
  },
};

export const STAGE_IDS = ['tachikawa', 'gotland', 'snowfield', 'garden'] as const;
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
  snowfield: {
    id: 'snowfield',
    name: '雪原',
    description: '針葉樹の森に囲まれた、一面の銀世界',
    ground: 'snow',
    sky: '#cfdbe6',
  },
  garden: {
    id: 'garden',
    name: '庭園',
    description: '石灯籠と紅葉に彩られた日本庭園',
    ground: 'soil',
    sky: '#f3dcc0',
  },
};

export const STAGE_LIST: readonly Stage[] = STAGE_IDS.map((id) => STAGES[id]);

export const DEFAULT_STAGE: StageId = 'tachikawa';
