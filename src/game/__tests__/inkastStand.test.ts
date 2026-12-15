// Issue #331: an inkast kubb is stood up where it came to rest, moved only as far as it must be to stand clear.
import { describe, expect, it, jest } from '@jest/globals';

import { Match } from '../Match';
import { STANDING_KUBB_R, Spot } from '../rules';
import { playCpuMatch } from './headless';

/** The most a kubb's centre is pulled onto the court when it comes to rest on a line: half its width. */
const ON_LINE = 0.036;

/** Every inkast kubb stood up in CPU matches, how far from where it came to rest, and whether anything was near. */
function standings() {
  const moves: { moved: number; crowded: boolean }[] = [];
  const proto = Match.prototype as unknown as { landKubb: (this: Match, id: string, at: Spot) => void };
  const original = proto.landKubb;
  const spy = jest.spyOn(proto, 'landKubb').mockImplementation(function (this: Match, id: string, at: Spot) {
    const from = this.world.positionOf(id);
    // Near enough to something that, pulled onto the court off a line, it would touch it.
    const crowded = this.world
      .occupiedSpots(id)
      .some((o) => Math.hypot(o.x - from.x, o.z - from.z) < o.r + STANDING_KUBB_R + 0.01 + ON_LINE);
    moves.push({ moved: Math.hypot(at.x - from.x, at.z - from.z), crowded });
    original.call(this, id, at);
  });
  for (let seed = 1; seed <= 12; seed++) playCpuMatch(seed);
  spy.mockRestore();
  return moves;
}

describe('インカストしたクッブを起こす位置 (issue #331)', () => {
  const moves = standings();

  it('多くのインカストを見ている', () => {
    expect(moves.length).toBeGreaterThan(200);
  });

  it('周りに何もなければ、止まった位置そのままに立てる（線上なら内側へ半個分だけ）', () => {
    for (const { moved, crowded } of moves) if (!crowded) expect(moved).toBeLessThanOrEqual(ON_LINE);
  });

  it('重なるときだけ動かし、それも重ならない最小限：13cmを超えない', () => {
    const crowded = moves.filter((m) => m.crowded);
    expect(crowded.length).toBeGreaterThan(0);
    for (const { moved } of crowded) expect(moved).toBeLessThan(0.13);
  });
});
