// How each character's representative reacts when the match ends (issue #371), in the spirit of a
// fighting game's victory and defeat poses: the winner celebrates, the loser is crestfallen, and no two
// characters do it the same way. Looks only.
//
// A motion is a handful of parameters a pose is computed from, so the same definition can drive the
// result card's pictures today and the 3D rig later: how high they bounce, how fast, how far they lean
// or sway, how high the arms go, and whether they turn. The models have no facial rig, so the emotion
// is carried by the whole body, exaggerated past what feels polite (Sakurai: やり過ぎてちょうどよい).

import { CharacterId } from './characters';

export interface ResultMotion {
  /** What the motion is, in a phrase, shown under the representative. */
  label: string;
  /** Bounce height, as a share of the picture's height. */
  bounce: number;
  /** Bounces (or sways) per second. */
  tempo: number;
  /** Lean forward, rad at its deepest; negative leans back. */
  lean: number;
  /** Side-to-side sway, rad. */
  sway: number;
  /** How high the arms rise, 0 hanging to 1 overhead (drawn as a lift of the whole picture). */
  raise: number;
  /** Full turns per loop, for the spinners; 0 for everyone else. */
  spin: number;
  /** Squash at the bottom of the bounce, as a share of the height. */
  squash: number;
}

const m = (label: string, bounce: number, tempo: number, lean: number, sway: number, raise: number, spin = 0, squash = 0.04): ResultMotion => ({
  label,
  bounce,
  tempo,
  lean,
  sway,
  raise,
  spin,
  squash,
});

/** Winning motions: each character celebrates in character. */
export const WIN_MOTION: Record<CharacterId, ResultMotion> = {
  papa: m('ガッツポーズ', 0.06, 1.6, -0.08, 0.03, 0.9),
  mama: m('両手を振って跳ねる', 0.1, 1.8, 0, 0.14, 1),
  kid: m('大ジャンプで一回転', 0.2, 1.1, 0, 0.05, 1, 1, 0.08),
  viking: m('斧を掲げて雄叫び', 0.04, 0.9, -0.22, 0.02, 1),
  lumberjack: m('胸を張って頷く', 0.02, 0.8, -0.12, 0.01, 0.3),
  robot: m('機械的にくるくる回る', 0.03, 1.4, 0, 0, 0.6, 1, 0),
  witch: m('ほうきに跨って跳ねる', 0.12, 1.5, 0.1, 0.18, 0.7),
  chef: m('お玉を掲げて回る', 0.08, 1.2, -0.05, 0.08, 0.9, 1),
  ninja: m('印を結んで静止', 0.01, 0.5, 0.16, 0, 0.5, 0, 0.01),
  rabbit: m('高く跳ね続ける', 0.24, 1.7, 0, 0.04, 0.8, 0, 0.1),
  slugger: m('ホームランの素振り', 0.05, 1.0, -0.1, 0.2, 0.9, 1),
  angel: m('両腕を広げて浮かぶ', 0.08, 0.6, -0.06, 0.06, 1, 0, 0.01),
  macho: m('ダブルバイセップス', 0.03, 1.1, -0.14, 0.02, 0.85),
  doctor: m('頷きながら拍手', 0.03, 1.9, 0.08, 0.03, 0.55),
  alien: m('触手のようにくねる', 0.06, 1.3, 0.05, 0.3, 0.75),
};

/** Losing motions: crestfallen, each in character. */
export const LOSE_MOTION: Record<CharacterId, ResultMotion> = {
  papa: m('肩を落としてため息', 0.01, 0.5, 0.24, 0.02, 0, 0, 0.06),
  mama: m('頬に手を当ててしょんぼり', 0.01, 0.6, 0.14, 0.08, 0.1, 0, 0.04),
  kid: m('地団駄を踏む', 0.05, 3.2, 0.1, 0.06, 0.2, 0, 0.05),
  viking: m('頭を抱える', 0.01, 0.7, 0.3, 0.1, 0.35, 0, 0.07),
  lumberjack: m('腕組みして首を振る', 0.005, 0.9, 0.08, 0.12, 0.15, 0, 0.02),
  robot: m('電源が落ちたように停止', 0, 0.4, 0.34, 0, 0, 0, 0.03),
  witch: m('ほうきを引きずる', 0.015, 0.7, 0.2, 0.14, 0.05, 0, 0.05),
  chef: m('コック帽を脱いでお辞儀', 0.01, 0.6, 0.36, 0.02, 0.2, 0, 0.05),
  ninja: m('片膝をついて俯く', 0.005, 0.5, 0.3, 0, 0.1, 0, 0.09),
  rabbit: m('耳を垂れてうずくまる', 0.02, 0.8, 0.22, 0.03, 0, 0, 0.11),
  slugger: m('バットを引きずって歩く', 0.02, 0.9, 0.26, 0.07, 0.05, 0, 0.06),
  angel: m('羽を垂れて漂う', 0.04, 0.45, 0.16, 0.1, 0.15, 0, 0.02),
  macho: m('膝に手をついて肩で息', 0.015, 1.4, 0.32, 0.02, 0.1, 0, 0.07),
  doctor: m('眼鏡を直して首を振る', 0.005, 1.0, 0.12, 0.09, 0.25, 0, 0.03),
  alien: m('溶けるように縮む', 0.01, 0.55, 0.18, 0.16, 0, 0, 0.16),
};

/** A pose at `t` seconds into the loop: offsets and angles a picture (or a rig) is drawn with. */
export interface ResultPose {
  /** Up from the ground, as a share of the picture's height. */
  lift: number;
  /** Rotation, rad: sway and lean together, plus whole turns for the spinners. */
  tilt: number;
  /** Vertical squash, 1 at rest. */
  scaleY: number;
}

export function resultPose(motion: ResultMotion, t: number): ResultPose {
  const phase = 2 * Math.PI * motion.tempo * t;
  const hop = Math.abs(Math.sin(phase / 2));
  return {
    lift: motion.bounce * hop + motion.raise * 0.02,
    tilt: motion.lean * (0.6 + 0.4 * Math.sin(phase)) + motion.sway * Math.sin(phase) + motion.spin * 2 * Math.PI * ((t * motion.tempo) % 1),
    scaleY: 1 - motion.squash * (1 - hop),
  };
}
