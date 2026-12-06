// Issue #113: only two or three of the team not throwing watch, standing apart at the far end and beside the
// court rather than in a row. Looks only: none of it takes part in the physics or the rules.

import { COURT } from './court';

/** A watcher: which member of the watching team (their index in its squad), and where they stand. */
export interface Watcher {
  member: number;
  x: number;
  z: number;
}

/** Where a watcher can stand, in the thrower's frame: beyond the far baseline, or off a sideline. */
type Place = 'far' | 'side';

/**
 * The spots watchers stand around, each clear of the court, the throwing lanes and the landing of a full-power
 * throw, and every two of them well apart. Each watcher stands up to `JITTER` m off theirs.
 */
const SPOTS: readonly { place: Place; x: number; z: number }[] = [
  // Beyond the far baseline: straight down the court, and off each far corner.
  { place: 'far', x: 0.3, z: -COURT.length / 2 - 2.2 },
  { place: 'far', x: -(COURT.width / 2 + 1.2), z: -COURT.length / 2 - 1.4 },
  { place: 'far', x: COURT.width / 2 + 1.2, z: -COURT.length / 2 - 1.4 },
  // Off each sideline, level with the opponent's half.
  { place: 'side', x: -(COURT.width / 2 + 1.3), z: -1.2 },
  { place: 'side', x: COURT.width / 2 + 1.3, z: -1.2 },
];
const JITTER = 0.3;

export const WATCHERS = { fewest: 2, most: 3 } as const;

/** One of `items`, picked by `random`. */
function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))];
}

/**
 * Who of a team of `teamSize` watches a match, and where each stands: `WATCHERS.fewest` to `WATCHERS.most` of
 * them, each a different member, at least one beyond the far baseline and one beside the court, the rest at
 * spots of their own. Drawn once per match; the same members of whichever team is not throwing stand there.
 */
export function chooseWatchers(teamSize: number, random: () => number = Math.random): Watcher[] {
  const count = Math.min(teamSize, WATCHERS.fewest + Math.floor(random() * (WATCHERS.most - WATCHERS.fewest + 1)));
  const spots = [
    pick(
      SPOTS.filter((s) => s.place === 'far'),
      random,
    ),
    pick(
      SPOTS.filter((s) => s.place === 'side'),
      random,
    ),
  ];
  while (spots.length < count) spots.push(pick(SPOTS.filter((s) => !spots.includes(s)), random));
  const members = Array.from({ length: teamSize }, (_, i) => i);
  return spots.slice(0, count).map((spot) => {
    const member = pick(members, random);
    members.splice(members.indexOf(member), 1);
    return {
      member,
      x: spot.x + (random() * 2 - 1) * JITTER,
      z: spot.z + (random() * 2 - 1) * JITTER,
    };
  });
}
