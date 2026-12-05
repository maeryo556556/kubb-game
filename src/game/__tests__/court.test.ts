import { describe, expect, test } from '@jest/globals';

import {
  BATON,
  BATONS_PER_TURN,
  COURT,
  GRAVITY,
  INITIAL_AIM,
  PIECES,
  PLAYER_BASELINE_Z,
  PLAYER_SPREAD,
  TARGET_BASELINE_Z,
  THROW,
  fullPowerSpeed,
  launchVelocity,
  previewTrajectory,
  scatter,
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
    expect(throwOrigin(1, PLAYER_BASELINE_Z)).toEqual({ x: 1, y: 0.9, z: PLAYER_BASELINE_Z + 0.4 });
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
    const t = previewTrajectory(aim, PLAYER_BASELINE_Z, grass);
    expect(t.flight).toHaveLength(24);
    expect(t.flight[t.flight.length - 1].y).toBeCloseTo(BATON.length / 2);
    expect(t.roll[0]).toEqual({ ...t.flight[t.flight.length - 1], y: 0 });
  });

  test('the flight is a drag-free parabola', () => {
    const t = previewTrajectory(aim, PLAYER_BASELINE_Z, grass, 4);
    const v = launchVelocity(aim);
    const o = throwOrigin(aim.x, PLAYER_BASELINE_Z);
    const at = t.flightTime / 2;
    expect(t.flight[1].x).toBeCloseTo(o.x + v.x * at);
    expect(t.flight[1].y).toBeCloseTo(o.y + v.y * at - 0.5 * GRAVITY * at * at);
    expect(t.flight[1].z).toBeCloseTo(o.z + v.z * at);
  });

  test('the slide follows the aim and is longer the harder the throw', () => {
    const slide = (power: number) => {
      const r = previewTrajectory({ ...aim, power }, PLAYER_BASELINE_Z, grass).roll;
      return Math.hypot(r[r.length - 1].x - r[0].x, r[r.length - 1].z - r[0].z);
    };
    expect(slide(0.3)).toBeLessThan(slide(0.6));
    expect(slide(0.6)).toBeLessThan(slide(0.9));
    const r = previewTrajectory(aim, PLAYER_BASELINE_Z, grass).roll;
    const dir = Math.atan2(r[r.length - 1].x - r[0].x, r[0].z - r[r.length - 1].z);
    expect(dir).toBeCloseTo(aim.yaw);
  });

  test('a steep lob slides less than a flat throw of the same power', () => {
    const slide = (pitch: number) => {
      const r = previewTrajectory({ ...aim, pitch }, PLAYER_BASELINE_Z, grass).roll;
      return Math.hypot(r[r.length - 1].x - r[0].x, r[r.length - 1].z - r[0].z);
    };
    expect(slide(THROW.maxPitch)).toBeLessThan(slide(THROW.minPitch));
  });

  test('ground that keeps more speed and brakes less lets it slide further', () => {
    const rest = (roll: { keep: number; decel: number }) => {
      const r = previewTrajectory(aim, PLAYER_BASELINE_Z, roll).roll;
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
    const land = previewTrajectory(aim, PLAYER_BASELINE_Z, grass).roll[0].z;
    expect(land).toBeLessThan(TARGET_BASELINE_Z);
    expect(land).toBeGreaterThan(TARGET_BASELINE_Z - 1.5);
  });

  test('full-power speed falls as the launch angle rises, never past maxSpeed', () => {
    const speeds = [0, 5, 10, 14, 20, 30, 45].map((deg) => fullPowerSpeed((deg * Math.PI) / 180));
    for (let i = 1; i < speeds.length; i++) expect(speeds[i]).toBeLessThan(speeds[i - 1]);
    expect(Math.max(...speeds)).toBeLessThanOrEqual(THROW.maxSpeed);
  });
});
