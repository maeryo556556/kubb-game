// What sets one thrower apart from another (issue #87). Every character spends the same 36 points across
// six ratings, and has a distance at which they throw best and a ground they play best on. A rating of 6
// plays exactly as every thrower did before ratings existed. Ratings went from 1-5 to 1-10 in issue #224:
// each even rating plays exactly as half of it did on the old scale, and odd ones fall halfway between.

import { ThrowSpread } from './court';
import { GroundId } from './stages';

/** 1 (weakest) to 10 (strongest); 6 is the standard. */
export type Rating = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** The most a rating can be. */
export const RATING_MAX = 10;
/** The rating that plays as every thrower did before ratings existed. */
const STANDARD = 6;

/** Where a thrower's baton is truest: close in, far out, or the same at every distance. */
export type Range = 'short' | 'allround' | 'long';

export const RATING_KEYS = ['accuracy', 'power', 'inkast', 'luck', 'spin', 'stability'] as const;
export type RatingKey = (typeof RATING_KEYS)[number];

export type Stats = Record<RatingKey, Rating> & {
  range: Range;
  /** The ground this thrower plays best on, or null for none. */
  favorite: GroundId | null;
};

/** Everyone before ratings existed, and everyone in the guided practice. */
export const STANDARD_STATS: Stats = {
  accuracy: 6,
  power: 6,
  inkast: 6,
  luck: 6,
  spin: 6,
  stability: 6,
  range: 'allround',
  favorite: null,
};

export const RATING_NAME: Record<RatingKey, string> = {
  accuracy: '投擲精度',
  power: 'パワー',
  inkast: 'インカスト精度',
  luck: '運',
  spin: '回転',
  stability: '安定感',
};

export const RANGE_NAME: Record<Range, string> = { short: '近距離型', allround: '万能型', long: '遠距離型' };

/** The share of the standard spread each point of accuracy above 6 takes off (or below 6 adds). */
const ACCURACY_STEP = 0.06;
/** The most a short- or long-range thrower's spread shrinks or grows at either end of the court. */
const RANGE_SWING = 0.2;
/** Throw distances (m, hand to landing) between which the range swing goes from one extreme to the other. */
const RANGE_NEAR = 3;
const RANGE_FAR = 9;
/** Spread and inkast roll on the thrower's favorite ground. */
const FAVORITE_BONUS = 0.9;
/** How much each point of stability moves the furthest a throw can stray, as a share of the spread. */
const STABILITY_STEP = 0.05;
/** How much harder (or softer) a baton strike moves a kubb, per point of power. */
const POWER_STEP = 0.1;
/** How much each point of spin cuts the baton's sideways deflection and rebound off a kubb. */
const SPIN_STEP = 0.075;
/** How much harder a strike from the side moves a kubb, per point of spin, at the very edge. */
const SPIN_SIDE_STEP = 0.125;
/**
 * How far an inkast kubb rolls on after landing, as a share of a standard thrower's, by the backspin each inkast
 * rating puts on it (issue #168): none at 2 and below, where the kubb's own forward tumble carries it well on;
 * some at 6, the standard; a strong backspin at 10 that stops it dead where it lands. Odd ratings fall halfway
 * between their neighbours, and 1 goes on past 2 as far again (issue #224).
 */
const INKAST_SPIN_ROLL: Record<Rating, number> = {
  1: 1.625,
  2: 1.5,
  3: 1.375,
  4: 1.25,
  5: 1.125,
  6: 1,
  7: 0.75,
  8: 0.5,
  9: 0.275,
  10: 0.05,
};
/** Chance per point of luck that a kubb left leaning goes over. */
const LUCK_STEP = 0.03;
/**
 * Chance that a baton slips from the hand as it is let go (issue #195), by stability: about one throw in three
 * at 2, all but never at 10. Odd ratings fall halfway between their neighbours, and 1 goes on past 2 as far
 * again (issue #224).
 */
const SLIP_CHANCE: Record<Rating, number> = {
  1: 0.375,
  2: 0.3,
  3: 0.225,
  4: 0.15,
  5: 0.105,
  6: 0.06,
  7: 0.04,
  8: 0.02,
  9: 0.0125,
  10: 0.005,
};

/** Spread multiplier from accuracy alone: 1 at 6, 0.76 at 10, 1.24 at 2. */
export function accuracyFactor(stats: Stats): number {
  return 1 - ACCURACY_STEP * (stats.accuracy - STANDARD);
}

/**
 * Spread multiplier from the range profile for a throw that lands `distance` m from the hand. Short-range
 * throwers are truer near and wilder far, long-range ones the other way round; all-rounders never change.
 */
export function rangeFactor(stats: Stats, distance: number): number {
  if (stats.range === 'allround') return 1;
  const mid = (RANGE_NEAR + RANGE_FAR) / 2;
  const t = Math.min(1, Math.max(-1, (distance - mid) / ((RANGE_FAR - RANGE_NEAR) / 2)));
  return 1 + (stats.range === 'short' ? 1 : -1) * RANGE_SWING * t;
}

/** 0.9 on the thrower's favorite ground, else 1. */
export function groundFactor(stats: Stats, ground: GroundId): number {
  return stats.favorite === ground ? FAVORITE_BONUS : 1;
}

/**
 * The furthest a throw can stray, as a share of the spread: 1 at stability 6, 0.8 at 10, 1.2 at 2. How far
 * it strays on average stays the same; see `scatter`.
 */
export function stabilityTail(stats: Stats): number {
  return 1 - STABILITY_STEP * (stats.stability - STANDARD);
}

/** `base` as this thrower throws a baton landing `distance` m from the hand on `ground`. */
export function throwSpread(stats: Stats, base: ThrowSpread, distance: number, ground: GroundId): ThrowSpread {
  const k = accuracyFactor(stats) * rangeFactor(stats, distance) * groundFactor(stats, ground);
  return { yaw: base.yaw * k, power: base.power * k, pitch: base.pitch * k, tail: stabilityTail(stats) };
}

/**
 * How hard a baton strike moves the kubb it strikes, as a share of what the physics gave it: power scales
 * every strike (1 at 6, 1.4 at 10, 0.6 at 2), and spin strikes from the side (`side` 0 dead centre, 1 the
 * very edge) by up to 1.5 at 10 and 0.5 at 2. A kubb struck harder goes over from a graze and slides further.
 */
export function hitFactor(stats: Stats, side: number): number {
  return (1 + POWER_STEP * (stats.power - STANDARD)) * (1 + SPIN_SIDE_STEP * (stats.spin - STANDARD) * side);
}

/** Share of a baton's sideways deflection and rebound off a kubb it keeps: 1 at spin 6, 0.7 at 10, 1.3 at 2. */
export function deflectionFactor(stats: Stats): number {
  return 1 - SPIN_STEP * (stats.spin - STANDARD);
}

/**
 * How hard the backspin on an inkast kubb bites once it lands (issue #168): 0 at inkast 6 and below, where the
 * kubb tumbles on as it always has; 0.5 at 8; 0.95 at 10, where it stops turning almost at once.
 */
export function inkastBite(stats: Stats): number {
  return Math.max(0, 1 - INKAST_SPIN_ROLL[stats.inkast]);
}

/**
 * How far an inkast kubb rolls after landing, as a share of the standard: its backspin (×1.5 at inkast 2, ×1 at 6,
 * ×0.05 at 10) and the favorite ground (×0.9).
 */
export function inkastRollFactor(stats: Stats, ground: GroundId): number {
  return INKAST_SPIN_ROLL[stats.inkast] * groundFactor(stats, ground);
}

/** Chance that a kubb left leaning after a baton goes over: 3% per point of luck. */
export function luckChance(stats: Stats): number {
  return LUCK_STEP * stats.luck;
}

/** Chance that a baton slips from this thrower's hand: 30% at stability 2, 15% at 4, 6% at 6, 2% at 8, 0.5% at 10. */
export function slipChance(stats: Stats): number {
  return SLIP_CHANCE[stats.stability];
}

/** The ratings add up to the same total for every character. */
export function ratingTotal(stats: Stats): number {
  return RATING_KEYS.reduce((sum, key) => sum + stats[key], 0);
}

/**
 * Which member throws every kubb in (issue #95): the one with the best inkast rating, the earliest in
 * throwing order on a tie. Batons still go round the team in order.
 */
export function inkastSpecialist(team: readonly Stats[]): number {
  return team.reduce((best, stats, i) => (stats.inkast > team[best].inkast ? i : best), 0);
}
