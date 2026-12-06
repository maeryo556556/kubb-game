import { describe, expect, test } from '@jest/globals';

import {
  BATON,
  BATONS_PER_TURN,
  COURT,
  CROUCH,
  GRAVITY,
  HOLD,
  INITIAL_AIM,
  PIECES,
  PLAYER_BASELINE_Z,
  PLAYER_SPREAD,
  TARGET_BASELINE_Z,
  THROW,
  fullPowerSpeed,
  flightArc,
  crouchFor,
  launchVelocity,
  previewTrajectory,
  releasePoint,
  scatter,
  spreadPreview,
  throwOrigin,
} from '../court';
import { GROUNDS, GROUND_IDS } from '../stages';

const grass = GROUNDS.grass.roll;

describe('court layout', () => {
  test('5 m × 8 m court with the baselines at either end', () => {
    expect(COURT).toEqual({ width: 5, length: 8 });
    expect(PLAYER_BASELINE_Z).toBe(4);
    expect(TARGET_BASELINE_Z).toBe(-4);
    expect(BATONS_PER_TURN).toBe(6);
  });

  test('five base kubbs on each baseline, the king in the centre', () => {
    const kubbs = (team: 0 | 1) => PIECES.filter((p) => p.kind === 'kubb' && p.team === team);
    expect(kubbs(0).map((p) => [p.x, p.z])).toEqual([-2, -1, 0, 1, 2].map((x) => [x, PLAYER_BASELINE_Z]));
    expect(kubbs(1).map((p) => [p.x, p.z])).toEqual([-2, -1, 0, 1, 2].map((x) => [x, TARGET_BASELINE_Z]));
    expect(PIECES.filter((p) => p.kind === 'king')).toEqual([{ id: 'king', kind: 'king', team: null, x: 0, z: 0 }]);
    expect(new Set(PIECES.map((p) => p.id)).size).toBe(PIECES.length);
  });

  test('every piece starts on the court, kubbs within the sidelines', () => {
    for (const p of PIECES) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(COURT.width / 2);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(COURT.length / 2);
    }
  });

  test('the thrower can stand anywhere the sidelines allow, short of them', () => {
    expect(THROW.maxStandX).toBeLessThan(COURT.width / 2);
    expect(THROW.minPitch).toBeLessThan(THROW.defaultPitch);
    expect(THROW.defaultPitch).toBeLessThan(THROW.maxPitch);
  });

  test('the first aim is not in line with the king', () => {
    expect(INITIAL_AIM.x).not.toBe(0);
    expect(INITIAL_AIM.yaw).toBe(0);
    expect(INITIAL_AIM.pitch).toBe(THROW.defaultPitch);
  });
});

describe('scatter', () => {
  test('with no spread the throw is exactly as aimed', () => {
    expect(scatter(INITIAL_AIM, { yaw: 0, power: 0, pitch: 0 }, () => 0.9)).toEqual(INITIAL_AIM);
  });

  test('errors stay within the spread either way', () => {
    const lo = scatter(INITIAL_AIM, PLAYER_SPREAD, () => 0);
    const hi = scatter(INITIAL_AIM, PLAYER_SPREAD, () => 1);
    expect(lo.yaw).toBeCloseTo(INITIAL_AIM.yaw - PLAYER_SPREAD.yaw);
    expect(hi.yaw).toBeCloseTo(INITIAL_AIM.yaw + PLAYER_SPREAD.yaw);
    expect(lo.power).toBeCloseTo(INITIAL_AIM.power - PLAYER_SPREAD.power);
    expect(hi.pitch).toBeCloseTo(INITIAL_AIM.pitch + PLAYER_SPREAD.pitch);
    expect(lo.x).toBe(INITIAL_AIM.x);
  });

  test('keeps the scattered aim within the allowed range', () => {
    const edge = { x: 0, yaw: THROW.maxYaw, pitch: THROW.minPitch, power: 1 };
    const s = scatter(edge, { yaw: 0.1, power: 0.1, pitch: 0.1 }, () => 1);
    expect(s.yaw).toBe(THROW.maxYaw);
    expect(s.power).toBe(1);
    const t = scatter(edge, { yaw: 0.1, power: 0.1, pitch: 0.1 }, () => 0);
    expect(t.pitch).toBe(THROW.minPitch);
  });
});

describe('throwing', () => {
  test('the baton is held above and behind the throwing line', () => {
    expect(throwOrigin(1, PLAYER_BASELINE_Z, 0)).toEqual({ x: 1, y: 0.9, z: PLAYER_BASELINE_Z + 0.4 });
  });

  test('a soft baton throw crouches the thrower, smoothly, and a hard one stands them up', () => {
    expect(crouchFor(1, 'baton')).toBe(0);
    expect(crouchFor(CROUCH.standPower, 'baton')).toBe(0);
    expect(crouchFor(CROUCH.deepPower, 'baton')).toBe(1);
    expect(crouchFor(0, 'baton')).toBe(1);
    let last = 1;
    for (let power = 0; power <= 1; power += 0.01) {
      const crouch = crouchFor(power, 'baton');
      expect(crouch).toBeLessThanOrEqual(last);
      // No step anywhere: a 1% change in power never moves the crouch by more than a few percent.
      expect(last - crouch).toBeLessThan(0.05);
      last = crouch;
    }
  });

  test('the hand lets go lower the softer the baton throw, down to CROUCH.drop below standing', () => {
    const y = (power: number) => releasePoint({ x: 0, yaw: 0, pitch: 0.2, power }, PLAYER_BASELINE_Z, 'baton').y;
    expect(y(1)).toBe(HOLD.y);
    expect(y(0.5)).toBeLessThan(y(0.6));
    expect(y(0.2)).toBeCloseTo(HOLD.y - CROUCH.drop);
  });

  test('a kubb is thrown in standing, however soft the throw', () => {
    expect(crouchFor(0.1, 'kubb')).toBe(0);
    expect(releasePoint({ x: 0, yaw: 0, pitch: 0.4, power: 0.1 }, PLAYER_BASELINE_Z, 'kubb').y).toBe(HOLD.y);
  });

  test.each([0, 14, 45])('power maps linearly onto the speed range at %i°, thrown toward -Z', (deg) => {
    const pitch = (deg * Math.PI) / 180;
    const speed = (power: number) => {
      const v = launchVelocity({ x: 0, yaw: 0, pitch, power });
      return Math.hypot(v.x, v.y, v.z);
    };
    const full = fullPowerSpeed(pitch);
    expect(speed(0)).toBeCloseTo(THROW.minSpeed);
    expect(speed(1)).toBeCloseTo(full);
    expect(speed(0.5)).toBeCloseTo((THROW.minSpeed + full) / 2);
    const v = launchVelocity({ x: 0, yaw: 0.2, pitch: 0.3, power: 0.5 });
    expect(v.z).toBeLessThan(0);
    expect(v.x).toBeGreaterThan(0);
    expect(v.y).toBeGreaterThan(0);
  });
});

describe('previewTrajectory', () => {
  const aim = { x: 0.5, yaw: 0.1, pitch: THROW.defaultPitch, power: 0.6 };

  test('the flight ends where the baton can first touch the grass', () => {
    const t = previewTrajectory(aim, PLAYER_BASELINE_Z, 'baton', grass);
    expect(t.flight).toHaveLength(24);
    expect(t.flight[t.flight.length - 1].y).toBeCloseTo(BATON.length / 2);
    expect(t.roll[0]).toEqual({ ...t.flight[t.flight.length - 1], y: 0 });
  });

  test('the flight is a drag-free parabola', () => {
    const t = previewTrajectory(aim, PLAYER_BASELINE_Z, 'baton', grass, 4);
    const v = launchVelocity(aim);
    const o = releasePoint(aim, PLAYER_BASELINE_Z, 'baton');
    const at = t.flightTime / 2;
    expect(t.flight[1].x).toBeCloseTo(o.x + v.x * at);
    expect(t.flight[1].y).toBeCloseTo(o.y + v.y * at - 0.5 * GRAVITY * at * at);
    expect(t.flight[1].z).toBeCloseTo(o.z + v.z * at);
  });

  test('a soft throw from the crouch flies lower and comes down shorter than from standing height', () => {
    const soft = { ...aim, power: 0.3 };
    const low = previewTrajectory(soft, PLAYER_BASELINE_Z, 'baton', grass);
    const high = previewTrajectory(soft, PLAYER_BASELINE_Z, 'kubb', grass);
    const top = (t: typeof low) => Math.max(...t.flight.map((p) => p.y));
    expect(top(low)).toBeLessThan(top(high) - 0.2);
    expect(low.roll[0].z).toBeGreaterThan(high.roll[0].z);
    expect(low.flight[0].y).toBeLessThan(releasePoint(soft, PLAYER_BASELINE_Z, 'baton').y + 0.1);
  });

  test('the slide follows the aim and is longer the harder the throw', () => {
    const slide = (power: number) => {
      const r = previewTrajectory({ ...aim, power }, PLAYER_BASELINE_Z, 'baton', grass).roll;
      return Math.hypot(r[r.length - 1].x - r[0].x, r[r.length - 1].z - r[0].z);
    };
    expect(slide(0.3)).toBeLessThan(slide(0.6));
    expect(slide(0.6)).toBeLessThan(slide(0.9));
    const r = previewTrajectory(aim, PLAYER_BASELINE_Z, 'baton', grass).roll;
    const dir = Math.atan2(r[r.length - 1].x - r[0].x, r[0].z - r[r.length - 1].z);
    expect(dir).toBeCloseTo(aim.yaw);
  });

  test('a steep lob slides less than a flat throw of the same power', () => {
    const slide = (pitch: number) => {
      const r = previewTrajectory({ ...aim, pitch }, PLAYER_BASELINE_Z, 'baton', grass).roll;
      return Math.hypot(r[r.length - 1].x - r[0].x, r[r.length - 1].z - r[0].z);
    };
    expect(slide(THROW.maxPitch)).toBeLessThan(slide(THROW.minPitch));
  });

  test('ground that keeps more speed and brakes less lets it slide further', () => {
    const rest = (roll: { keep: number; decel: number }) => {
      const r = previewTrajectory(aim, PLAYER_BASELINE_Z, 'baton', roll).roll;
      return r[r.length - 1].z;
    };
    expect(rest({ keep: 0.8, decel: 2 })).toBeLessThan(rest({ keep: 0.5, decel: 4 }));
  });

  test('every ground has a roll model that makes sense', () => {
    for (const id of GROUND_IDS) {
      const { roll } = GROUNDS[id];
      expect(roll.keep).toBeGreaterThan(0);
      expect(roll.keep).toBeLessThanOrEqual(1);
      expect(roll.decel).toBeGreaterThan(0);
    }
  });

  test.each([0, 5, 10, 14, 20, 30, 45])('a full-power throw at %i° lands at the far baseline, not far past it', (deg) => {
    const aim = { x: 0, yaw: 0, pitch: (deg * Math.PI) / 180, power: 1 };
    const land = previewTrajectory(aim, PLAYER_BASELINE_Z, 'baton', grass).roll[0].z;
    expect(land).toBeLessThan(TARGET_BASELINE_Z);
    expect(land).toBeGreaterThan(TARGET_BASELINE_Z - 1.5);
  });

  test('full-power speed falls as the launch angle rises, never past maxSpeed', () => {
    const speeds = [0, 5, 10, 14, 20, 30, 45].map((deg) => fullPowerSpeed((deg * Math.PI) / 180));
    for (let i = 1; i < speeds.length; i++) expect(speeds[i]).toBeLessThan(speeds[i - 1]);
    expect(Math.max(...speeds)).toBeLessThanOrEqual(THROW.maxSpeed);
  });
});

describe('spreadPreview', () => {
  const aim = { x: 0.5, yaw: 0.1, pitch: THROW.defaultPitch, power: 0.6 };
  const preview = spreadPreview(aim, PLAYER_BASELINE_Z, PLAYER_SPREAD, 12);

  test('the band starts at the hand and widens to either side of the aimed flight', () => {
    const hand = releasePoint(aim, PLAYER_BASELINE_Z, 'baton');
    expect(preview.left[0]).toEqual(hand);
    expect(preview.right[0]).toEqual(hand);
    expect(preview.left).toHaveLength(13);
    const aimed = flightArc(aim, PLAYER_BASELINE_Z, 'baton', 12);
    const end = (path: { x: number; z: number }[]) => path[path.length - 1];
    // Turned left of the aim and right of it, by about the same amount.
    const side = (p: { x: number; z: number }) =>
      (p.x - hand.x) * Math.cos(aim.yaw) + (p.z - hand.z) * Math.sin(aim.yaw);
    expect(side(end(preview.left))).toBeLessThan(side(end(aimed)) - 0.02);
    expect(side(end(preview.right))).toBeGreaterThan(side(end(aimed)) + 0.02);
    expect(side(end(preview.left)) + side(end(preview.right))).toBeCloseTo(2 * side(end(aimed)), 2);
  });

  test('a soft throw\'s band starts at the crouched hand', () => {
    const soft = { ...aim, power: 0.3 };
    const { left } = spreadPreview(soft, PLAYER_BASELINE_Z, PLAYER_SPREAD, 12);
    expect(left[0].y).toBeLessThan(HOLD.y - CROUCH.drop / 2);
    expect(left[0]).toEqual(releasePoint(soft, PLAYER_BASELINE_Z, 'baton'));
  });

  test.each([0.3, 0.6])('every scattered throw at power %f lands inside the landing ellipse', (power) => {
    const thrown = { ...aim, power };
    const { landing } = spreadPreview(thrown, PLAYER_BASELINE_Z, PLAYER_SPREAD, 12);
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 500; i++) {
      const [land] = flightArc(scatter(thrown, PLAYER_SPREAD, random), PLAYER_BASELINE_Z, 'baton', 1);
      const dx = land.x - landing.x;
      const dz = land.z - landing.z;
      const along = dx * Math.sin(landing.yaw) - dz * Math.cos(landing.yaw);
      const across = dx * Math.cos(landing.yaw) + dz * Math.sin(landing.yaw);
      expect((along / landing.along) ** 2 + (across / landing.across) ** 2).toBeLessThanOrEqual(1);
    }
  });

  test('the landing area is centred on the aimed landing and longer than it is wide', () => {
    const [aimed] = flightArc(aim, PLAYER_BASELINE_Z, 'baton', 1);
    const { landing } = preview;
    expect(Math.hypot(landing.x - aimed.x, landing.z - aimed.z)).toBeLessThan(0.05);
    expect(landing.yaw).toBe(aim.yaw);
    expect(landing.across).toBeGreaterThan(0.02);
    expect(landing.along).toBeGreaterThan(landing.across);
  });

  test('with no spread the band and landing area shrink onto the aimed flight', () => {
    const exact = spreadPreview(aim, PLAYER_BASELINE_Z, { yaw: 0, power: 0, pitch: 0 }, 12);
    const aimed = flightArc(aim, PLAYER_BASELINE_Z, 'baton', 12);
    expect(exact.left.slice(1)).toEqual(aimed);
    expect(exact.right.slice(1)).toEqual(aimed);
    expect(exact.landing.along).toBeCloseTo(0);
    expect(exact.landing.across).toBeCloseTo(0);
  });
});
