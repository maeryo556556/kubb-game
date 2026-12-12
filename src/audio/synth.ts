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

/** A partial of a struck tone: `ratio` × the pitch, at `amp`, dying away to 1/e in `decay` seconds. */
type Partial = readonly [ratio: number, amp: number, decay: number];

/** A struck tone: decaying sine partials after an `attack`-second fade in that stops it clicking. */
function strike(seconds: number, hz: number, partials: readonly Partial[], attack = 0.002): Float32Array {
  const out = silence(seconds);
  for (const [ratio, amp, decay] of partials) {
    const w = (TAU * hz * ratio) / RATE;
    if (hz * ratio >= RATE / 2) continue;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      out[i] += amp * Math.sin(w * i) * Math.exp(-t / decay) * Math.min(1, t / attack);
    }
  }
  return out;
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

const fixed = (hz: number) => () => hz;
const decaying = (seconds: number) => (t: number) => Math.exp(-t / seconds);

/** Scales `x` so its loudest sample is `peak`. */
function normalise(x: Float32Array, peak = 0.9): Float32Array {
  let most = 0;
  for (const v of x) most = Math.max(most, Math.abs(v));
  if (most > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / most;
  return x;
}

// ── Instruments ──────────────────────────────────────────────────────────────────────────────────

/** A wooden bar: the marimba's strong fourth partial and a quick tenth for the mallet. */
const marimba = (hz: number, seconds = 0.9) =>
  strike(seconds, hz, [
    [1, 1, 0.35],
    [3.9, 0.22, 0.06],
    [9.2, 0.05, 0.015],
  ]);

/** A small bell, for the winning jingle's sparkle. */
const bell = (hz: number, seconds = 1.6) =>
  strike(seconds, hz, [
    [1, 0.7, 0.6],
    [2.76, 0.35, 0.3],
    [5.4, 0.15, 0.12],
  ]);

/** A plucked bass note. */
const bass = (hz: number, seconds = 0.7) =>
  strike(seconds, hz, [
    [1, 1, 0.28],
    [2, 0.35, 0.12],
  ], 0.004);

/** A gentle sung tone with vibrato, for the losing jingle. */
function hum(hz: number, seconds: number): Float32Array {
  const out = silence(seconds + 0.25);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += (TAU * hz * (1 + 0.006 * Math.sin(TAU * 5 * t) * Math.min(1, t / 0.3))) / RATE;
    const env = Math.min(1, t / 0.03) * (t < seconds ? 1 - 0.3 * (t / seconds) : Math.max(0, 0.7 * (1 - (t - seconds) / 0.25)));
    out[i] = (Math.sin(phase) + 0.3 * Math.sin(3 * phase) + 0.1 * Math.sin(5 * phase)) * env;
  }
  return out;
}

// ── Effects ──────────────────────────────────────────────────────────────────────────────────────

/** The baton (or a kubb) leaving the hand: a rush of air that rises and falls in pitch. */
export function swish(): Float32Array {
  const seconds = 0.34;
  const swell = (t: number) => Math.sin((Math.PI * t) / seconds) ** 2;
  return normalise(filter(noise(seconds, 11, swell), 'band', (t) => 500 + 2600 * swell(t), 2.5));
}

/**
 * How fast an impact sound comes in (issue #233), s: half a millisecond is as sudden as a tone can start without
 * clicking. The hit is felt in the first few milliseconds, so impacts start at full strength and ring on briefly.
 */
const HIT_ATTACK = 0.0005;
/**
 * The peak impacts are scaled to. Their sharper start and shorter ring would leave them about 1 dB quieter than
 * before at 0.9; at this peak their first 20 ms are as loud as before, so the mix with the music is kept.
 */
const HIT_PEAK = 0.99;

/** A sharp crack of noise above `hz`, at the very start of an impact: what makes the hit heard as a hit. */
const crack = (seed: number, hz: number, seconds = 0.003) =>
  filter(noise(0.02, seed, decaying(seconds)), 'high', fixed(hz));

/** Wood striking wood: a hard, short, hollow clack. */
export function knock(): Float32Array {
  const out = strike(0.25, 880, [
    [1, 1, 0.042],
    [2.32, 0.55, 0.03],
    [3.97, 0.3, 0.018],
    [5.61, 0.15, 0.011],
  ], HIT_ATTACK);
  mix(out, crack(3, 2500, 0.002), 0, 0.7);
  // The wood's body: a low knock under the clack, gone in a few hundredths of a second.
  mix(out, strike(0.08, 220, [[1, 0.45, 0.012]], HIT_ATTACK), 0);
  return normalise(out, HIT_PEAK);
}

/** A kubb toppling onto the grass: a heavy hollow thump, then a smaller one as it settles. */
export function fall(): Float32Array {
  const thump = () => {
    const out = strike(0.4, 200, [
      [1, 1, 0.08],
      [2.35, 0.5, 0.05],
      [5.3, 0.2, 0.022],
    ], HIT_ATTACK);
    mix(out, filter(noise(0.2, 5, decaying(0.032)), 'low', fixed(450)), 0, 1.2);
    mix(out, crack(19, 1200, 0.004), 0, 0.5);
    return out;
  };
  const out = silence(0.42);
  mix(out, thump(), 0);
  mix(out, thump(), 0.09, 0.28);
  return normalise(out, HIT_PEAK);
}

/** What was thrown landing on the grass: a dull, soft thud. */
export function land(): Float32Array {
  const out = filter(noise(0.3, 7, decaying(0.042)), 'low', fixed(320));
  mix(out, strike(0.3, 85, [[1, 0.35, 0.06]], HIT_ATTACK), 0);
  mix(out, strike(0.1, 620, [[1, 0.08, 0.025]], HIT_ATTACK), 0);
  mix(out, crack(29, 900, 0.003), 0, 0.25);
  return normalise(out, HIT_PEAK);
}

/** A kubb tumbling on across the grass after it lands: soft knocks, slowing, over a rustle. */
export function roll(): Float32Array {
  const seconds = 0.9;
  const out = filter(noise(seconds, 13, (t) => 0.25 * Math.exp(-t / 0.35)), 'band', fixed(1400), 0.8);
  const next = random(17);
  let at = 0;
  let gap = 0.07;
  for (let k = 0; at < seconds - 0.15; k++) {
    const tumble = strike(0.15, 300 + 160 * next(), [
      [1, 1, 0.04],
      [2.4, 0.4, 0.02],
    ]);
    mix(out, filter(tumble, 'low', fixed(1800)), at, Math.exp(-at / 0.35));
    at += gap;
    gap *= 1.22;
  }
  return normalise(out);
}

/** The few watchers applauding a hit, timed to the applause they act out. */
export function applause(): Float32Array {
  const { seconds, rise, fall: lower, claps } = APPLAUSE;
  const out = silence(seconds + 0.2);
  const next = random(23);
  const clappers = WATCHERS.most;
  for (let who = 0; who < clappers; who++) {
    // Each pair of hands claps `claps` times or so while held up, at its own pace.
    const count = claps + Math.floor(next() * 3);
    const span = seconds - rise - lower;
    for (let c = 0; c < count; c++) {
      const at = rise + ((c + 0.5) / count) * span + (next() - 0.5) * 0.06;
      const centre = 900 + 1400 * next();
      const clap = filter(noise(0.05, 100 * who + c, decaying(0.008)), 'band', fixed(centre), 1.3);
      mix(out, clap, at, 0.6 + 0.4 * next());
    }
  }
  return normalise(out);
}

/** The winners' jingle: a bright rising arpeggio on wood and bells, ending on the chord. */
export function win(): Float32Array {
  const out = silence(2.2);
  [72, 76, 79, 84].forEach((note, i) => mix(out, marimba(midi(note)), i * 0.11));
  for (const note of [72, 76, 79, 84]) mix(out, marimba(midi(note), 1.6), 0.5, 0.6);
  for (const note of [84, 88, 91, 96]) mix(out, bell(midi(note)), 0.5 + (note - 84) * 0.012, 0.25);
  mix(out, bass(midi(48), 1.4), 0.5, 0.7);
  return normalise(out);
}

/** The losers' jingle: a soft hum sliding down by semitones. */
export function lose(): Float32Array {
  const out = silence(2.2);
  [67, 66, 65].forEach((note, i) => mix(out, hum(midi(note), 0.22), i * 0.28, 0.8));
  mix(out, hum(midi(64), 1.1), 0.84, 0.8);
  mix(out, bass(midi(40), 1.3), 0.84, 0.6);
  return normalise(out, 0.8);
}

/** A button pressed: a light wooden tick. */
export function tap(): Float32Array {
  const out = strike(0.08, 1300, [
    [1, 1, 0.012],
    [2.7, 0.3, 0.006],
  ], 0.001);
  return normalise(out);
}

/**
 * The player's turn starting (issue #190): two bright wooden notes rising a fifth, with a bell on the second, so
 * it says "your go" without sounding like the winning jingle.
 */
export function turn(): Float32Array {
  const out = silence(0.9);
  mix(out, marimba(midi(74), 0.6), 0);
  mix(out, marimba(midi(81), 0.8), 0.13);
  mix(out, bell(midi(93), 0.8), 0.13, 0.18);
  return normalise(out, 0.85);
}

/**
 * The computer's turn starting (issue #190): two lower, softer notes falling a fourth, so the player hears at once
 * that the other side is up.
 */
export function cpuTurn(): Float32Array {
  const out = silence(0.9);
  mix(out, marimba(midi(67), 0.6), 0);
  mix(out, marimba(midi(62), 0.8), 0.15);
  mix(out, bass(midi(50), 0.7), 0.15, 0.35);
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
