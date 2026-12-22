// Issue #99: plays the music and the sound effects with expo-audio, at the volumes the player set.
// One set of players serves the whole app; `startAudio` makes them, once, when the app first renders.
// Issue #115: while the app is in the background, or its browser tab is hidden, nothing plays.
// Issue #145: the game's sound mixes with other audio (a YouTube video, the player's music) instead of stopping it.

import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { AppState, Platform } from 'react-native';

import type { WorldSound } from '../game/KubbWorld';
import { SoundSettings, parseSoundSettings, serializeSoundSettings } from './settings';
import { readSettings, writeSettings } from './settingsFile';

export type Effect = WorldSound | 'applause' | 'win' | 'lose' | 'tap' | 'turn' | 'cpuTurn';
export type Music = 'menu' | 'match';

/**
 * Each effect's file, its level in the mix at full volume, and how many may sound at once: a baton
 * scattering kubbs knocks several times within a few frames.
 */
const EFFECTS: Record<Effect, { source: number; gain: number; voices: number }> = {
  swish: { source: require('../../assets/sounds/swish.wav'), gain: 0.45, voices: 2 },
  knock: { source: require('../../assets/sounds/knock.wav'), gain: 0.9, voices: 4 },
  fall: { source: require('../../assets/sounds/fall.wav'), gain: 0.75, voices: 4 },
  land: { source: require('../../assets/sounds/land.wav'), gain: 0.5, voices: 3 },
  // Issue #371: the rolling was too loud next to the knocks it follows; it sits well under them now.
  roll: { source: require('../../assets/sounds/roll.wav'), gain: 0.15, voices: 1 },
  applause: { source: require('../../assets/sounds/applause.wav'), gain: 0.55, voices: 1 },
  win: { source: require('../../assets/sounds/win.wav'), gain: 0.8, voices: 1 },
  lose: { source: require('../../assets/sounds/lose.wav'), gain: 0.8, voices: 1 },
  tap: { source: require('../../assets/sounds/tap.wav'), gain: 0.4, voices: 2 },
  turn: { source: require('../../assets/sounds/turn.wav'), gain: 0.6, voices: 1 },
  cpuTurn: { source: require('../../assets/sounds/cpuTurn.wav'), gain: 0.55, voices: 1 },
};

/**
 * Each tune's file and its level at full volume: the music plays well under the effects, so it never gets in
 * the way of the game. Issue #124: licensed tracks from OpenTracks (credited in the README), looped.
 */
const MUSIC: Record<Music, { source: number; gain: number }> = {
  // 『ほっこり村のなつやすみ』 by 蒲鉾さちこ, https://opentracks.com/bgm/detail/21288
  menu: { source: require('../../assets/sounds/bgm-menu.mp3'), gain: 0.4 },
  // 『優しい海辺』 by 蒲鉾さちこ, https://opentracks.com/bgm/detail/20733
  match: { source: require('../../assets/sounds/bgm-match.mp3'), gain: 0.35 },
};

/** The same effect again sooner than this, in ms, is not played: the physics can report one contact twice. */
const REPEAT_MS = 45;
/**
 * Rolling is the exception: the clip itself runs about a second, and inkast throws come one after
 * another, so a fresh roll starting over the last one's tail was heard as rolling on and on. A new
 * one waits until the last has finished.
 */
const REPEAT_MS_BY_EFFECT: Partial<Record<Effect, number>> = { roll: 1200 };
/** The quietest a reported sound plays, as a share of its loudest: a faint knock is still heard. */
const SOFTEST = 0.2;

interface Voices {
  players: AudioPlayer[];
  next: number;
  lastAt: number;
}

let settings: SoundSettings | null = null;
const settingsListeners = new Set<() => void>();
let players: { effects: Map<Effect, Voices>; music: Map<Music, AudioPlayer> } | null = null;
let wanted: Music | null = null;
/** True while the app is not in front: in the background, inactive, or its browser tab hidden. */
let away = false;

export function getSoundSettings(): SoundSettings {
  settings ??= parseSoundSettings(readSettings());
  return settings;
}

/** Changes the sound settings, saves them, and applies them at once. */
export function setSoundSettings(next: SoundSettings): void {
  settings = next;
  writeSettings(serializeSoundSettings(next));
  applyMusic();
  for (const l of settingsListeners) l();
}

export function subscribeSoundSettings(listener: () => void): () => void {
  settingsListeners.add(listener);
  return () => settingsListeners.delete(listener);
}

/**
 * Makes the players. Safe to call again; does nothing after the first time. A device that refuses the players
 * plays silently rather than not at all: this runs as the first screen opens, and an error here would take the
 * whole app down with it (issue #361).
 */
export function startAudio(): void {
  if (players) return;
  try {
    makePlayers();
  } catch (error) {
    console.warn('The audio players did not start; the game plays silently.', error);
  }
}

function makePlayers(): void {
  // Plays alongside the player's own music, and keeps quiet when the phone is on silent, as games do.
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  mixWithOthersOnWeb();
  const effects = new Map<Effect, Voices>();
  for (const [name, { source, voices }] of Object.entries(EFFECTS) as [Effect, (typeof EFFECTS)[Effect]][]) {
    effects.set(name, { players: Array.from({ length: voices }, () => createAudioPlayer(source)), next: 0, lastAt: -Infinity });
  }
  const music = new Map<Music, AudioPlayer>();
  for (const [name, { source }] of Object.entries(MUSIC) as [Music, (typeof MUSIC)[Music]][]) {
    const player = createAudioPlayer(source);
    player.loop = true;
    music.set(name, player);
  }
  players = { effects, music };
  AppState.addEventListener('change', checkAway);
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    // Browsers refuse to play before the page is first touched: start the music on the first touch or key.
    for (const event of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(event, applyMusic, true);
    document.addEventListener('visibilitychange', checkAway);
  }
  checkAway();
}

/**
 * The browser's counterpart of `mixWithOthers`: an 'ambient' Audio Session (Safari on iOS 17 and later) plays
 * alongside other pages and apps, and keeps quiet on silent. Browsers without the API are left as they are.
 */
function mixWithOthersOnWeb(): void {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (!session) return;
  try {
    session.type = 'ambient';
  } catch {
    // A browser that refuses the type plays as it did before.
  }
}

/** Pauses everything when the app leaves the front, and resumes the music when it comes back. */
function checkAway(): void {
  const hidden = Platform.OS === 'web' && typeof document !== 'undefined' && document.visibilityState === 'hidden';
  // currentState is null on Android until the first change: the app is starting, so in front.
  const state = AppState.currentState;
  away = hidden || state === 'background' || state === 'inactive';
  if (away && players) {
    for (const voices of players.effects.values()) for (const player of voices.players) if (player.playing) player.pause();
  }
  applyMusic();
}

/** Plays `effect`, `strength` 0 to 1 saying how hard what made it was. */
export function playEffect(effect: Effect, strength = 1): void {
  const { effectsOn, effects: volume } = getSoundSettings();
  const voices = players?.effects.get(effect);
  if (!voices || away || !effectsOn || volume === 0) return;
  const now = Date.now();
  if (now - voices.lastAt < (REPEAT_MS_BY_EFFECT[effect] ?? REPEAT_MS)) return;
  voices.lastAt = now;
  const player = voices.players[voices.next];
  voices.next = (voices.next + 1) % voices.players.length;
  player.volume = EFFECTS[effect].gain * volume * (SOFTEST + (1 - SOFTEST) * Math.min(1, Math.max(0, strength)));
  player.seekTo(0).catch(() => {});
  player.play();
}

/** Loops `music`, or stops the music for null. */
export function playMusic(music: Music | null): void {
  wanted = music;
  applyMusic();
}

/** Plays the music wanted at the volume set, unless the app is away, and pauses every other tune. */
function applyMusic(): void {
  if (!players) return;
  const { musicOn, music: volume } = getSoundSettings();
  for (const [name, player] of players.music) {
    if (name === wanted && !away && musicOn && volume > 0) {
      player.volume = MUSIC[name].gain * volume;
      if (!player.playing) player.play();
    } else if (player.playing) {
      player.pause();
    }
  }
}
