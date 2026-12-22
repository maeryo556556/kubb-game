// Issue #99: every sound effect and jingle in the game is synthesised here from sine waves and noise, so
// none of it is anyone else's recording. The music is not made here: it is licensed tracks (issue #124).
// `scripts/make-sounds.ts` renders these sounds to the WAV files in assets/sounds/, and a test checks those
// files are what this code renders.

import { APPLAUSE } from '../game/applause';
import { WATCHERS } from '../game/spectators';

/** Samples per second of every sound: plenty for soft outdoor sounds, and keeps the files small. */
export const RATE = 22050;

const TAU = 2 * Math.PI;

/** Deterministic PRNG (mulberry32): the same seed renders the same sound byte for byte. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const silence = (seconds: number) => new Float32Array(Math.round(seconds * RATE));
const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);

/**
 * Adds `src` × `gain` into `out` from `at` seconds. With `wrap`, what runs past the end comes in again at the
 * start, so a loop's last notes ring on into its first bar; without, it is cut.
 */
function mix(out: Float32Array, src: Float32Array, at: number, gain = 1, wrap = false): void {
  const start = Math.round(at * RATE);
  for (let i = 0; i < src.length; i++) {
    let j = start + i;
    if (j >= out.length) {
      if (!wrap) return;
      j %= out.length;
    }
    out[j] += src[i] * gain;
  }
}


/** White noise shaped by `envelope(t)`. */
function noise(seconds: number, seed: number, envelope: (t: number) => number): Float32Array {
  const next = random(seed);
  const out = silence(seconds);
  for (let i = 0; i < out.length; i++) out[i] = (next() * 2 - 1) * envelope(i / RATE);
  return out;
}

/**
 * A state-variable filter whose centre may move: `hz(t)` the cutoff, `q` the resonance. Returns the low-, band-
 * or high-passed signal. Stable while the cutoff stays below RATE / 6.
 */
function filter(x: Float32Array, kind: 'low' | 'band' | 'high', hz: (t: number) => number, q = 0.7): Float32Array {
  const out = new Float32Array(x.length);
  const damp = 1 / q;
  let low = 0;
  let band = 0;
  for (let i = 0; i < x.length; i++) {
    const f = 2 * Math.sin((Math.PI * Math.min(hz(i / RATE), RATE / 6)) / RATE);
    low += f * band;
    const high = x[i] - low - damp * band;
    band += f * high;
    out[i] = kind === 'low' ? low : kind === 'band' ? band : high;
  }
  return out;
}


/** Scales `x` so its loudest sample is `peak`. */
function normalise(x: Float32Array, peak = 0.9): Float32Array {
  let most = 0;
  for (const v of x) most = Math.max(most, Math.abs(v));
  if (most > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / most;
  return x;
}

// ── Instruments ──────────────────────────────────────────────────────────────────────────────────
// Issue #211: the whole set was remade as "minimal glass" — a sub sine for the body of an impact, a short
// click for its edge, and FM bells for anything melodic. Clean and modern, and easy on the ears over a match.

/** The audition envelope: a linear attack to `peak`, then an exponential fall to near silence at `seconds`. */
const glassEnv = (peak: number, attack: number, seconds: number) => (t: number) =>
  t < attack ? (peak * t) / attack : peak * (0.0001 / peak) ** ((t - attack) / Math.max(seconds - attack, 1e-4));

/** A pure sine gliding from `hz` to `to` Hz: the sub body under impacts, and the losing jingle's plain notes. */
function sub(seconds: number, hz: number, to: number, peak: number, attack = 0.003): Float32Array {
  const out = silence(seconds);
  const env = glassEnv(peak, attack, seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += (TAU * hz * (to / hz) ** (t / seconds)) / RATE;
    out[i] = Math.sin(phase) * env(t);
  }
  return out;
}

/** An FM bell: a carrier at `hz` modulated at `ratio` × `hz`, the modulation dying away with the note. */
function fmBell(seconds: number, hz: number, ratio: number, index: number, peak: number): Float32Array {
  const out = silence(seconds);
  const env = glassEnv(peak, 0.003, seconds);
  let carrier = 0;
  let modulator = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    modulator += (TAU * hz * ratio) / RATE;
    const depth = hz * index * (1 / (hz * index)) ** (t / seconds);
    carrier += (TAU * hz + depth * Math.sin(modulator)) / RATE;
    out[i] = Math.sin(carrier) * env(t);
  }
  return out;
}

/** Filtered noise with the glass envelope, its cutoff gliding from `hz` to `to` Hz. */
function glassNoise(
  seconds: number,
  seed: number,
  kind: 'low' | 'band' | 'high',
  hz: number,
  to: number,
  q: number,
  peak: number,
  attack = 0.003,
): Float32Array {
  const env = glassEnv(peak, attack, seconds);
  return filter(noise(seconds, seed, env), kind, (t) => hz * (to / hz) ** (t / seconds), q);
}

// ── Effects ──────────────────────────────────────────────────────────────────────────────────────

/** The baton (or a kubb) leaving the hand: a clean rush of air sweeping up in pitch. */
export function swish(): Float32Array {
  return normalise(glassNoise(0.28, 11, 'band', 600, 3200, 2.5, 0.25, 0.08));
}

/** Wood striking wood, glassily: a sub thump, a bright click, and a short FM ring. */
export function knock(): Float32Array {
  const out = silence(0.2);
  mix(out, sub(0.12, 180, 90, 0.7, 0.0005), 0);
  mix(out, glassNoise(0.03, 3, 'high', 3000, 3000, 0.7, 0.35, 0.0005), 0);
  mix(out, fmBell(0.18, 1320, 3.01, 2, 0.18), 0);
  return normalise(out, 0.99);
}

/** A kubb toppling onto the grass: a deep sub fall, a soft wash, then a smaller settle. */
export function fall(): Float32Array {
  const out = silence(0.4);
  mix(out, sub(0.35, 140, 60, 0.8, 0.0005), 0);
  mix(out, glassNoise(0.18, 5, 'low', 500, 500, 0.7, 0.2, 0.0005), 0);
  mix(out, sub(0.25, 110, 55, 0.35), 0.1);
  return normalise(out, 0.99);
}

/** What was thrown landing on the grass: a soft sub thud under a muted wash. */
export function land(): Float32Array {
  const out = silence(0.25);
  mix(out, sub(0.22, 120, 55, 0.55, 0.0005), 0);
  mix(out, glassNoise(0.12, 7, 'low', 400, 400, 0.7, 0.15, 0.0005), 0);
  return normalise(out, 0.99);
}

/** A kubb tumbling on across the grass: five soft sub taps, slowing, over a faint rustle. Heard once per throw. */
export function roll(): Float32Array {
  const out = silence(0.85);
  for (let i = 0; i < 5; i++) {
    mix(out, sub(0.09, 160 - i * 12, 90, 0.28 * 0.75 ** i), i * 0.13 + i * i * 0.012);
  }
  mix(out, glassNoise(0.7, 13, 'band', 900, 900, 0.7, 0.05, 0.05), 0);
  return normalise(out);
}

/** The few watchers applauding a hit, timed to the applause they act out: short, bright, glassy claps. */
export function applause(): Float32Array {
  const { seconds, rise, fall: lower, claps } = APPLAUSE;
  const out = silence(seconds + 0.2);
  const next = random(23);
  const clappers = WATCHERS.most;
  for (let who = 0; who < clappers; who++) {
    const count = claps + Math.floor(next() * 3);
    const span = seconds - rise - lower;
    for (let c = 0; c < count; c++) {
      const at = rise + ((c + 0.5) / count) * span + (next() - 0.5) * 0.06;
      const centre = 1200 + 1400 * next();
      mix(out, glassNoise(0.04, 100 * who + c, 'band', centre, centre, 1.5, 0.12), at, 0.6 + 0.4 * next());
    }
  }
  return normalise(out);
}

/** The winners' jingle: a bright FM-bell arpeggio over a low sub root. */
export function win(): Float32Array {
  const out = silence(1.8);
  [72, 76, 79, 84].forEach((note, i) => mix(out, fmBell(1.2, midi(note), 2.99, 2.5, 0.3), i * 0.1));
  mix(out, fmBell(1.2, midi(48), 1, 1, 0.3), 0.4);
  return normalise(out);
}

/** The losers' jingle: three plain sine notes stepping down, nothing else. */
export function lose(): Float32Array {
  const out = silence(1.5);
  [67, 65, 64].forEach((note, i) => mix(out, sub(0.7, midi(note), midi(note), 0.25, 0.02), i * 0.25));
  return normalise(out, 0.8);
}

/** A button pressed: one tiny FM tick. */
export function tap(): Float32Array {
  return normalise(fmBell(0.12, 1560, 2.99, 1.5, 0.25));
}

/** The player's turn starting: two FM bells rising a fifth — "your go", without the winning jingle. */
export function turn(): Float32Array {
  const out = silence(0.9);
  [74, 81].forEach((note, i) => mix(out, fmBell(0.7, midi(note), 2.99, 2, 0.3), i * 0.12));
  return normalise(out, 0.85);
}

/** The computer's turn starting: two softer FM bells falling a fourth. */
export function cpuTurn(): Float32Array {
  const out = silence(0.9);
  [67, 62].forEach((note, i) => mix(out, fmBell(0.6, midi(note), 2.99, 1.2, 0.22), i * 0.14));
  return normalise(out, 0.75);
}

/** Every sound, by the name its file goes by in assets/sounds/. */
export const SOUNDS = {
  swish,
  knock,
  fall,
  land,
  roll,
  applause,
  win,
  lose,
  tap,
  turn,
  cpuTurn,
} as const;
export type SoundFile = keyof typeof SOUNDS;

/** `samples` as a mono 16-bit PCM WAV file. */
export function wav(samples: Float32Array, rate = RATE): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, s)) * 32767), true));
  return bytes;
}
