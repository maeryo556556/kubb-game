// The timing gauge, golf-game style. The marker runs from the impact point (0) up to full
// power (1); the first tap locks the power and the marker heads back. The second tap should
// land in the just zone around 0: early or late pushes the throw off line.
//
// Everything here is a pure function of the gauge state and the clock, so the HUD and the
// 3D preview read the same marker position without sharing mutable state.

/** Difficulty knobs. A harder level would run the marker faster and narrow the just zone. */
export interface GaugeConfig {
  /** Marker speed while choosing power, gauge lengths per second. */
  powerSpeed: number;
  /** Marker speed on the way back to the impact point, gauge lengths per second. */
  returnSpeed: number;
  /** Half width of the just zone around the impact point, in gauge lengths. */
  justHalfWidth: number;
  /** How far past the impact point the marker runs before the throw counts as missed. */
  overrun: number;
  /** Aim error at the worst timing, radians. */
  maxErrorYaw: number;
}

export const GAUGE_NORMAL: GaugeConfig = {
  powerSpeed: 0.8,
  returnSpeed: 1.1,
  justHalfWidth: 0.04,
  overrun: 0.15,
  maxErrorYaw: (10 * Math.PI) / 180,
};

/** Clock times are milliseconds, as from `performance.now()`. */
export interface GaugeRun {
  startedAt: number;
  /** Set by the first tap. Without it, the marker turns back by itself at full power. */
  power?: { value: number; at: number };
}

export type GaugeReading =
  | { stage: 'power'; position: number }
  | { stage: 'accuracy'; position: number; power: number }
  | { stage: 'missed'; power: number };

export function readGauge(run: GaugeRun, now: number, cfg: GaugeConfig): GaugeReading {
  let power = run.power;
  if (!power) {
    const position = ((now - run.startedAt) / 1000) * cfg.powerSpeed;
    if (position < 1) return { stage: 'power', position };
    power = { value: 1, at: run.startedAt + 1000 / cfg.powerSpeed };
  }
  const position = power.value - ((now - power.at) / 1000) * cfg.returnSpeed;
  if (position < -cfg.overrun) return { stage: 'missed', power: power.value };
  return { stage: 'accuracy', position, power: power.value };
}

export type Timing = 'just' | 'early' | 'late';

export interface ShotResult {
  power: number;
  timing: Timing;
  /** Added to the aimed yaw: early pulls left, late pushes right. */
  errorYaw: number;
}

/**
 * Judges the second tap. `position` is where the marker was: above 0 is early, below is late.
 * Pass `null` when the marker ran out without a tap; that counts as the latest possible tap.
 */
export function judgeTiming(power: number, position: number | null, cfg: GaugeConfig): ShotResult {
  const offset = position ?? -cfg.overrun;
  const miss = Math.abs(offset) - cfg.justHalfWidth;
  if (miss <= 0) return { power, timing: 'just', errorYaw: 0 };
  // Scale so the far end of the overrun gives the full error; early taps can be further out, so cap.
  const amount = Math.min(1, miss / (cfg.overrun - cfg.justHalfWidth));
  const timing: Timing = offset > 0 ? 'early' : 'late';
  return { power, timing, errorYaw: (timing === 'early' ? -1 : 1) * amount * cfg.maxErrorYaw };
}
