// The player's side of a match against the computer, for the scenario tests (issue #340): each move made through the
// buttons and the pull, as a person would make it, with the computer playing its own turns through the app.

import { planPenaltyPlacement, planThrow } from '../../game/cpu';
import { AppDriver } from './appDriver';

const PLAYER = 0;

/** What one call of `step` did. */
export type Step = 'threw' | 'next' | 'handOver' | 'placed' | 'cpu' | 'over';

/**
 * Makes the player's next move, or lets the computer make its own: a throw aimed as the computer would aim it (the app
 * then scatters it by the thrower's spread, as it does a person's pull), 「次の投擲へ」, 「CPUのターンへ」, placing the
 * computer's penalty kubb, or, on the computer's turn, ⏩ if `skip` and frames until it is the player's move again.
 */
export async function step(d: AppDriver, skip = true): Promise<Step> {
  // The coin toss opening the match is tapped through first.
  if (d.has('coin-toss')) await d.press('coin-toss');
  // A skipped CPU turn (⏭ confirmed, or the auto-skip setting) is summed up first: tap it away.
  if (d.has('skip-summary')) await d.press('skip-summary');
  const m = d.match;
  if (m.phase === 'over') return 'over';
  if (m.phase === 'placing' && m.placer === PLAYER) {
    await d.pickSpot(planPenaltyPlacement(m.king));
    await d.press('ここに置く');
    return 'placed';
  }
  const playersTurn = m.rules.turn === PLAYER && m.phase !== 'placing';
  if (playersTurn && m.phase === 'aiming') {
    await d.throwAndWatch(planThrow(m).aim);
    return 'threw';
  }
  if (playersTurn && m.phase === 'settled') {
    await d.press('次の投擲へ');
    return 'next';
  }
  if (playersTurn && m.phase === 'turnOver') {
    await d.press('CPUのターンへ');
    return 'handOver';
  }
  if (skip && d.has('skip-cpu-turn')) {
    await d.press('skip-cpu-turn');
    // ⏭ asks first, with the game standing still; confirming skips, and the summary is tapped away.
    await d.press('confirm-yes');
    if (d.has('skip-summary')) await d.press('skip-summary');
  }
  await d.until(
    () => d.match.phase === 'over' || (d.match.rules.turn === PLAYER && d.match.phase !== 'flying') || (d.match.phase === 'placing' && d.match.placer === PLAYER),
    60_000,
    'the computer\'s turn',
  );
  return 'cpu';
}

/** Plays the match out to its end; returns every step made. */
export async function playOut(d: AppDriver, skip = true, most = 2_000): Promise<Step[]> {
  const steps: Step[] = [];
  for (let i = 0; i < most; i++) {
    const s = await step(d, skip);
    if (s === 'over') return steps;
    steps.push(s);
  }
  throw new Error(`the match did not end in ${most} steps`);
}
