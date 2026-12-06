// Issue #99: every sound in the game is synthesised here from sine waves and noise, so none of it is
// anyone else's recording or music. `scripts/make-sounds.ts` renders them to the WAV files in
// assets/sounds/, and a test checks those files are what this code renders.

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

/** A soft held tone that swells in and out: the pad under the tunes. */
function pad(hz: number, seconds: number, release = 0.6): Float32Array {
  const out = silence(seconds + release);
  const attack = Math.min(0.5, seconds / 3);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const env = t < attack ? t / attack : t < seconds ? 1 : Math.max(0, 1 - (t - seconds) / release);
    // Two voices a few cents apart beat slowly, like a breathy reed.
    const s = Math.sin(TAU * hz * t) + Math.sin(TAU * hz * 1.003 * t) + 0.25 * Math.sin(TAU * hz * 2 * t);
    out[i] = (s / 2.25) * env;
  }
  return out;
}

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

/** One shake of a shaker: a hiss that stops at once. */
const shake = (seed: number) => filter(noise(0.06, seed, decaying(0.012)), 'high', fixed(3200));

/** A bird's chirp: a quick rising whistle. */
function chirp(from: number, to: number): Float32Array {
  const seconds = 0.07;
  const out = silence(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / seconds / RATE;
    phase += (TAU * (from + (to - from) * t)) / RATE;
    out[i] = Math.sin(phase) * Math.sin(Math.PI * t);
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

/** Wood striking wood: a hard, short, hollow clack. */
export function knock(): Float32Array {
  const out = strike(0.25, 880, [
    [1, 1, 0.05],
    [2.32, 0.55, 0.035],
    [3.97, 0.3, 0.02],
    [5.61, 0.15, 0.012],
  ]);
  mix(out, filter(noise(0.01, 3, decaying(0.0015)), 'high', fixed(2500)), 0, 0.6);
  return normalise(out);
}

/** A kubb toppling onto the grass: a heavy hollow thump, then a smaller one as it settles. */
export function fall(): Float32Array {
  const thump = () => {
    const out = strike(0.4, 200, [
      [1, 1, 0.1],
      [2.35, 0.5, 0.06],
      [5.3, 0.2, 0.025],
    ]);
    mix(out, filter(noise(0.2, 5, decaying(0.04)), 'low', fixed(450)), 0, 1.2);
    return out;
  };
  const out = silence(0.5);
  mix(out, thump(), 0);
  mix(out, thump(), 0.09, 0.35);
  return normalise(out);
}

/** What was thrown landing on the grass: a dull, soft thud. */
export function land(): Float32Array {
  const out = filter(noise(0.3, 7, decaying(0.05)), 'low', fixed(320));
  mix(out, strike(0.3, 85, [[1, 0.35, 0.07]], 0.003), 0);
  mix(out, strike(0.1, 620, [[1, 0.08, 0.025]]), 0);
  return normalise(out);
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

// ── Music ────────────────────────────────────────────────────────────────────────────────────────

/** A looping tune: a bar of four beats per chord, a pentatonic melody over a pad and a bass. */
interface Tune {
  bpm: number;
  /** One chord a bar, as MIDI notes, the root first; the loop runs through them twice. */
  chords: readonly (readonly number[])[];
  /** The notes the melody picks from. */
  scale: readonly number[];
  /** How likely an eighth note is to sound: on the beat, then between. */
  density: readonly [on: number, off: number];
  /** Bass notes, in beats from the start of each bar. */
  bassBeats: readonly number[];
  shaker: boolean;
  birds: boolean;
  seed: number;
}

/** In the menu: unhurried, in C, with birds now and then. */
const MENU: Tune = {
  bpm: 88,
  chords: [
    [48, 60, 64, 67],
    [45, 60, 64, 69],
    [41, 60, 65, 69],
    [43, 59, 62, 67],
  ],
  scale: [67, 69, 72, 74, 76, 79, 81, 84],
  density: [0.75, 0.3],
  bassBeats: [0, 2],
  shaker: false,
  birds: true,
  seed: 1,
};

/** During a match: a little brisker, in G, with a shaker keeping time. */
const MATCH: Tune = {
  bpm: 108,
  chords: [
    [43, 59, 62, 67],
    [40, 59, 64, 67],
    [36, 60, 64, 67],
    [38, 57, 62, 66],
  ],
  scale: [67, 69, 71, 74, 76, 79, 81, 83],
  density: [0.7, 0.4],
  bassBeats: [0, 1.5, 2],
  shaker: true,
  birds: false,
  seed: 2,
};

/** Renders `tune` as a seamless loop: notes ringing past the end come in again at the start. */
function render(tune: Tune): Float32Array {
  const beat = 60 / tune.bpm;
  const bars = tune.chords.length * 2;
  const out = silence(bars * 4 * beat);
  const next = random(tune.seed);
  let step = Math.floor(tune.scale.length / 2);
  for (let bar = 0; bar < bars; bar++) {
    const [root, ...voices] = tune.chords[bar % tune.chords.length];
    const at = bar * 4 * beat;
    for (const v of voices) mix(out, pad(midi(v), 4 * beat - 0.1), at, 0.12, true);
    for (const b of tune.bassBeats) mix(out, bass(midi(root)), at + b * beat, 0.35, true);
    for (let eighth = 0; eighth < 8; eighth++) {
      const t = at + (eighth * beat) / 2;
      if (tune.shaker) mix(out, shake(bar * 8 + eighth), t, eighth % 2 === 0 ? 0.09 : 0.05, true);
      const last = bar === bars - 1;
      // The loop's last bar comes home on the beat and rests, ready to start again.
      if (last && eighth > 0) continue;
      if (next() >= tune.density[eighth % 2]) continue;
      // The melody steps up or down the scale, or holds; on a strong beat it lands on a chord tone.
      step = Math.min(tune.scale.length - 1, Math.max(0, step + Math.round((next() - 0.5) * 3.2)));
      if (eighth % 4 === 0 || last) {
        const tones = tune.scale.map((n, i) => [n, i] as const).filter(([n]) => voices.some((v) => (n - v) % 12 === 0));
        step = tones.reduce((best, [, i]) => (Math.abs(i - step) < Math.abs(best - step) ? i : best), tones[0][1]);
      }
      mix(out, marimba(midi(tune.scale[step])), t, 0.32, true);
    }
    if (tune.birds && next() < 0.4) {
      const t = at + next() * 3 * beat;
      const from = 2600 + next() * 800;
      for (let k = 0; k < 3; k++) mix(out, chirp(from, from * 1.4), t + k * 0.11, 0.05, true);
    }
  }
  return normalise(out, 0.8);
}

export const menuMusic = () => render(MENU);
export const matchMusic = () => render(MATCH);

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
  'music-menu': menuMusic,
  'music-match': matchMusic,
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
