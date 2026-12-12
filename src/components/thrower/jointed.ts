// How a model with elbows and knees (issue #206) is posed: where each hand goes for a throw, folded arms and applause,
// and the turn of each shoulder and bend of each elbow that puts it there. Looks only: the baton is let go from the
// same place as ever (`releaseHeight`), and nothing here takes part in the physics.

import { Matrix4, Quaternion, Vector3 } from 'three';

import { ApplausePose } from '../../game/applause';
import { releaseHeight } from '../../game/court';
import { Skeleton } from './model';
import { CROUCH_POSE, REST_ANGLE, followThrough, swingAngle } from './motion';
import { LEG } from './rig';

/**
 * Where a hand goes, in the right arm's terms: metres from the right shoulder in the upper body's frame (facing -Z,
 * +X out to the right). The left arm takes the mirror of its own.
 */
type Spot = Vector3;

const X = new Vector3(1, 0, 0);

/** The throwing hand holds the baton `reach` of the arm's full length from the shoulder, `out` m outside it. */
const HOLD = { reach: 0.9, out: 0.04 } as const;
/** Swinging through, the arm reaches out to `reach` of its length. */
const SWING = { reach: 0.97 } as const;
/** At rest the arms hang `reach` of their length, `out` m outside the shoulders, `REST_ANGLE` forward. */
const REST = { reach: 0.93, out: 0.07 } as const;
/**
 * The arm length (shoulder to grip, m) the folded and clapping poses below are measured for: the viking's, on whom
 * they were set (issue #206). A model with longer or shorter arms has them scaled to its own.
 */
const POSED_ARM = 0.405;
/**
 * Folded arms (issue #113): each hand `drop` m below its shoulder and `ahead` m in front of it, `x` m from the
 * middle on its own side, so the forearms lie across the belly, the right one over the left.
 */
const FOLD = {
  right: { x: 0.03, drop: 0.15, ahead: 0.24 },
  left: { x: 0.03, drop: 0.18, ahead: 0.21 },
} as const;
/** Clapping: the hands held up `drop` m below the shoulders and `ahead` m in front, `open` m apart at most. */
const CLAP = { drop: 0.03, ahead: 0.29, hand: 0.04, open: 0.26 } as const;
/** Which way each elbow points (in the right arm's terms): back and out while throwing, out to the side otherwise. */
const POLE = {
  throw: new Vector3(0.3, -1, 0.5),
  fold: new Vector3(1, -0.4, 0.4),
  clap: new Vector3(1, -1, 0.1),
  /** In the stance (issue #234), the throwing elbow is cocked out and back, the hand where it was. */
  cocked: new Vector3(1, -0.2, 0.9),
} as const;
/**
 * In the stance (issue #234) the other arm swings out for balance, its hand `out` m outside the shoulder, `drop` m
 * below it and `ahead` m in front, each a share of the arm's length.
 */
const BALANCE = { out: 0.6, drop: 0.12, ahead: 0.55 } as const;

/** How far the hips drop and the upper body leans for a crouch of `crouch`, the drop scaled to the model's legs. */
export function crouchOf(skeleton: Skeleton, crouch: number): { sink: number; lean: number } {
  return { sink: ((CROUCH_POSE.sink * skeleton.hips) / LEG.length) * crouch, lean: CROUCH_POSE.lean * crouch };
}

/** The shin's tilt forward from the ankle, and where the knee then is, with the hips dropped by `sink`. */
export function legsOf(skeleton: Skeleton, sink: number): { ankle: number; knee: { y: number; z: number }; thigh: number } {
  const shin = skeleton.knee;
  const thigh = skeleton.hips - skeleton.knee;
  const hips = skeleton.hips - sink;
  const ankle = Math.acos(Math.min(1, (shin * shin + hips * hips - thigh * thigh) / (2 * shin * hips)));
  const knee = { y: shin * Math.cos(ankle), z: -shin * Math.sin(ankle) };
  return { ankle, knee, thigh: Math.atan2(-knee.z, hips - knee.y) };
}

/** The arm's full length, shoulder to grip. */
const lengthOf = (skeleton: Skeleton) => skeleton.upperArm + skeleton.forearm;

/** The shoulder's height and how far it is in front of the feet, with the body crouched by `crouch`, and the lean. */
function shoulderOf(skeleton: Skeleton, crouch: number): { y: number; forward: number; lean: number } {
  const { sink, lean } = crouchOf(skeleton, crouch);
  const above = skeleton.shoulder[1] - skeleton.hips;
  const back = skeleton.shoulder[2];
  return {
    y: skeleton.hips - sink + above * Math.cos(lean) + back * Math.sin(lean),
    forward: above * Math.sin(lean) - back * Math.cos(lean),
    lean,
  };
}

/**
 * Where the throwing hand holds the baton crouched by `crouch`: the spot (in the upper body's frame) and how far in
 * front of the feet it is (`forward`, m). The hand is at `releaseHeight(crouch)`.
 */
export function holdOf(skeleton: Skeleton, crouch: number): { spot: Spot; forward: number } {
  const shoulder = shoulderOf(skeleton, crouch);
  const reach = HOLD.reach * lengthOf(skeleton);
  const dy = releaseHeight(crouch) - shoulder.y;
  const ahead = Math.sqrt(Math.max(0, reach * reach - dy * dy));
  // From the world into the leaning upper body.
  const spot = new Vector3(HOLD.out, dy, -ahead).applyAxisAngle(X, shoulder.lean);
  return { spot, forward: shoulder.forward + ahead };
}

/**
 * In the stance (issue #234) the thrower dips into it: the hips drop and the upper body leans as they would for
 * `STANCE_DIP` more crouch, while the hand stays where it holds the baton.
 */
const STANCE_DIP = 0.35;

/** How far the body is crouched for a throw crouched by `crouch`, `stance` into the stance (see `Stance`). */
export function bodyCrouch(crouch: number, stance: number): number {
  return crouch + STANCE_DIP * stance;
}

/**
 * Where the throwing hand holds the baton for a throw crouched by `crouch`, in the frame of an upper body crouched by
 * `body`: the same spot in the world as `holdOf(skeleton, crouch)` gives, reached from wherever the body put the shoulder.
 */
function heldBy(skeleton: Skeleton, crouch: number, body: number): Spot {
  const hold = holdOf(skeleton, crouch);
  if (body === crouch) return hold.spot;
  const shoulder = shoulderOf(skeleton, body);
  return hold.spot.set(HOLD.out, releaseHeight(crouch) - shoulder.y, shoulder.forward - hold.forward).applyAxisAngle(X, shoulder.lean);
}

/** Where to stand the model so its right hand holds whatever is at the hand position, crouched by `crouch`. */
export function jointedHandOffset(skeleton: Skeleton, crouch: number): { x: number; z: number } {
  return { x: -(skeleton.shoulder[0] + HOLD.out), z: holdOf(skeleton, crouch).forward };
}

/** An arm's pose: its shoulder's turn from hanging, and its elbow's bend (rad, forward, 0 straight). */
export interface ArmPose {
  shoulder: Quaternion;
  elbow: number;
}

const basis = new Matrix4();
const scratch = { t: new Vector3(), p: new Vector3(), x: new Vector3(), y: new Vector3(), z: new Vector3() };

/**
 * Turns the shoulder and bends the elbow so that the grip reaches `spot` (as near as the arm reaches), the elbow
 * pointing toward `pole`: the arm hangs along -Y at rest and its elbow bends the forearm toward -Z.
 */
export function reach(skeleton: Skeleton, spot: Spot, pole: Vector3, out: ArmPose): ArmPose {
  const { upperArm: u, forearm: f } = skeleton;
  const d = Math.min(Math.max(spot.length(), Math.abs(u - f) + 1e-4), u + f - 1e-4);
  const t = scratch.t.copy(spot).normalize();
  out.elbow = Math.PI - Math.acos((u * u + f * f - d * d) / (2 * u * f));
  const alpha = Math.acos(Math.min(1, (u * u + d * d - f * f) / (2 * u * d)));
  // The pole, square to the line from shoulder to hand.
  const p = scratch.p.copy(pole).addScaledVector(t, -pole.dot(t));
  if (p.lengthSq() < 1e-9) p.set(0, 0, 1).addScaledVector(t, -t.z);
  p.normalize();
  // The upper arm runs from the shoulder toward the elbow (its -Y); the hand lies on the far side from the pole (its -Z).
  const y = scratch.y.copy(t).multiplyScalar(-Math.cos(alpha)).addScaledVector(p, -Math.sin(alpha));
  const z = scratch.z.copy(p).multiplyScalar(Math.cos(alpha)).addScaledVector(t, -Math.sin(alpha));
  const x = scratch.x.crossVectors(y, z);
  out.shoulder.setFromRotationMatrix(basis.makeBasis(x, y, z));
  return out;
}

/** Mirrors a right arm's pose to the left's, across the body's middle. */
export function mirror(pose: ArmPose): ArmPose {
  const q = pose.shoulder;
  q.set(q.x, -q.y, -q.z, q.w);
  return pose;
}

/** A hand `angle` rad forward from hanging, `distance` m from the shoulder and `out` m outside it. */
const swungTo = (angle: number, distance: number, out: number, to: Spot) =>
  to.set(out, -distance * Math.cos(angle), -distance * Math.sin(angle));

const spot = new Vector3();
const pole = new Vector3();
const folded = new Vector3();
const clapping = new Vector3();
const balance = new Vector3();

/**
 * The throwing arm for a throw made crouched by `crouch`: holding the baton while `sinceThrow` is null, else that
 * many seconds after letting go, swinging up through and relaxing back down to rest. `stance` (see `Stance`) cocks the
 * elbow out; the hand stays where it holds the baton.
 */
export function throwingArm(
  skeleton: Skeleton,
  crouch: number,
  sinceThrow: number | null,
  stance: number,
  out: ArmPose,
): ArmPose {
  const held = heldBy(skeleton, crouch, bodyCrouch(crouch, stance));
  const elbow = pole.lerpVectors(POLE.throw, POLE.cocked, stance);
  if (sinceThrow === null) return reach(skeleton, held, elbow, out);
  const { swing, relax } = followThrough(sinceThrow);
  const length = lengthOf(skeleton);
  const from = Math.hypot(held.y, held.z);
  const up = from + (SWING.reach * length - from) * swing;
  const distance = up + (REST.reach * length - up) * relax;
  const angle = swingAngle(Math.atan2(-held.z, -held.y), sinceThrow);
  return reach(skeleton, swungTo(angle, distance, held.x + (REST.out - held.x) * relax, spot), elbow, out);
}

/** The other arm while throwing, in the right arm's terms: hanging relaxed, swung out for balance by `stance`. */
export function restingArm(skeleton: Skeleton, stance: number, out: ArmPose): ArmPose {
  const length = lengthOf(skeleton);
  swungTo(REST_ANGLE, REST.reach * length, REST.out, spot);
  balance.set(BALANCE.out * length, -BALANCE.drop * length, -BALANCE.ahead * length);
  return reach(skeleton, spot.lerp(balance, stance), POLE.throw, out);
}

/**
 * An arm of a watcher standing with arms folded (null), or unfolding them to applaud as `applause` says, in the right
 * arm's terms: mirror it for the left.
 */
export function watchingArm(skeleton: Skeleton, side: 'right' | 'left', applause: ApplausePose | null, out: ArmPose) {
  const [shoulderX] = skeleton.shoulder;
  const k = lengthOf(skeleton) / POSED_ARM;
  const lift = applause?.lift ?? 0;
  const fold = FOLD[side];
  folded.set(k * fold.x - shoulderX, -k * fold.drop, -k * fold.ahead);
  const apart = k * (CLAP.hand + (CLAP.open / 2) * (1 - (applause?.closed ?? 0)));
  clapping.set(apart - shoulderX, -k * CLAP.drop, -k * CLAP.ahead);
  spot.lerpVectors(folded, clapping, lift);
  pole.lerpVectors(POLE.fold, POLE.clap, lift);
  return reach(skeleton, spot, pole, out);
}
