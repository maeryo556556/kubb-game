// Issue #99: plays the music and the sound effects with expo-audio, at the volumes the player set.
// One set of players serves the whole app; `startAudio` makes them, once, when the app first renders.
// Issue #115: while the app is in the background, or its browser tab is hidden, nothing plays.
// Issue #145: the game's sound mixes with other audio (a YouTube video, the player's music) instead of stopping it.

import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { AppState, Platform } from 'react-native';

import type { WorldSound } from '../game/KubbWorld';
import type { StageId } from '../game/stages';
import { GameSettings, parseSettings, serializeSettings } from './settings';
import { readSettings, writeSettings } from './settingsFile';

export type Effect = WorldSound | 'applause' | 'win' | 'lose' | 'tap' | 'turn' | 'cpuTurn';
/** The menu tune, or the tune of the stage a match is played on. */
export type Music = 'menu' | StageId;

/**
 * Each effect's file, its level in the mix at full volume, and how many may sound at once: a baton
 * scattering kubbs knocks several times within a few frames.
 */
const EFFECTS: Record<Effect, { source: number; gain: number; voices: number }> = {
  // The throw itself must always be heard, even a soft one: it sits louder than it did, with more
  // voices than throws can overlap, and `playEffect` never thins it out (see below).
  swish: { source: require('../../assets/sounds/swish.wav'), gain: 0.7, voices: 3 },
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
 * the way of the game. Issue #124: licensed tracks (credited in the README), looped; each stage has its own.
 */
const MUSIC: Record<Music, { source: number; gain: number }> = {
  // 'Harvest3' by PeriTune (CC BY 4.0), https://peritune.com/blog/2016/06/08/harvest3/
  // Its master runs about 6 dB hotter than the old menu tune's, so the gain halves to keep
  // the same level in the mix the stage tunes were matched to.
  menu: { source: require('../../assets/sounds/bgm-menu.mp3'), gain: 0.2 },
  // Stage tunes by PeriTune (CC BY 4.0, credited in the settings panel and the README). Their
  // masters run hotter than the menu tune's, so each gain brings its mean level to about the
  // menu tune's; the quieter master (Kanazawa) gets the largest gain.
  // 'Positive3', https://peritune.com/blog/2015/10/28/positive3/
  tachikawa: { source: require('../../assets/sounds/bgm-tachikawa.mp3'), gain: 0.23 },
  // 'Pastorale', https://peritune.com/Pastorale/
  gotland: { source: require('../../assets/sounds/bgm-gotland.mp3'), gain: 0.18 },
  // 'Snowy_Village', https://peritune.com/snowy_village/
  snowfield: { source: require('../../assets/sounds/bgm-lillehammer.mp3'), gain: 0.22 },
  // 'Hanagoyomi2', https://peritune.com/hanagoyomi2/
  garden: { source: require('../../assets/sounds/bgm-kanazawa.mp3'), gain: 0.32 },
};

/** The same effect again sooner than this, in ms, is not played: the physics can report one contact twice. */
const REPEAT_MS = 45;
/**
 * Rolling is the exception: the clip itself runs about a second, and inkast throws come one after
 * another, so a fresh roll starting over the last one's tail was heard as rolling on and on. A new
 * one waits until the last has finished.
 */
const REPEAT_MS_BY_EFFECT: Partial<Record<Effect, number>> = { roll: 1200 };
/**
 * Wood on wood is heard once a throw, however often the physics reports the contact: a cast pinna
 * rattling against the kubb it hit, kubbs knocking each other down in a chain, and the baton settling
 * against a kubb are one hit to the ear, and hearing it knock again and again was the complaint that
 * kept coming back. The gate is here, in the audio layer, so it holds whatever the physics emits:
 * a throw (its swish) opens it, the first knock of the throw closes it until the next throw.
 */
let knockHeardThisThrow = false;
/** The quietest a throw sounds, as a share of its loudest: a soft throw is still heard leaving the hand. */
const SWISH_SOFTEST = 0.55;
/** The quietest a reported sound plays, as a share of its loudest: a faint knock is still heard. */
const SOFTEST = 0.2;

interface Voices {
  players: AudioPlayer[];
  next: number;
  lastAt: number;
}

let settings: GameSettings | null = null;
const settingsListeners = new Set<() => void>();
let players: { effects: Map<Effect, Voices>; music: Map<Music, AudioPlayer> } | null = null;
let wanted: Music | null = null;
/** True while the app is not in front: in the background, inactive, or its browser tab hidden. */
let away = false;

export function getSettings(): GameSettings {
  settings ??= parseSettings(readSettings());
  return settings;
}

/** Changes the settings, saves them, and applies the sound ones at once. */
export function setSettings(next: GameSettings): void {
  settings = next;
  writeSettings(serializeSettings(next));
  applyMusic();
  for (const l of settingsListeners) l();
}

export function subscribeSettings(listener: () => void): () => void {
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
  // A throw opens the knock gate whether or not it is itself heard (effects off, app away): the
  // gate follows the throws, not the volume.
  if (effect === 'swish') knockHeardThisThrow = false;
  if (effect === 'knock' && knockHeardThisThrow) return;
  const { effectsOn, effects: volume } = getSettings();
  const voices = players?.effects.get(effect);
  if (!voices || away || !effectsOn || volume === 0) return;
  const now = Date.now();
  // The throw is never thinned out as a repeat: every throw sounds, however soon after the last.
  if (effect !== 'swish' && now - voices.lastAt < (REPEAT_MS_BY_EFFECT[effect] ?? REPEAT_MS)) return;
  voices.lastAt = now;
  if (effect === 'knock') knockHeardThisThrow = true;
  // A voice that is not already sounding, so a throw never restarts (and can lose) the player that
  // is still playing the last one; round-robin only when every voice is busy.
  const idle = voices.players.findIndex((p) => !p.playing);
  const at = idle >= 0 ? idle : voices.next;
  voices.next = (at + 1) % voices.players.length;
  const player = voices.players[at];
  const softest = effect === 'swish' ? SWISH_SOFTEST : SOFTEST;
  player.volume = EFFECTS[effect].gain * volume * (softest + (1 - softest) * Math.min(1, Math.max(0, strength)));
  // Restarted from the top: a busy voice is stopped first, so the seek cannot land after the play
  // and leave it playing from its end, silent.
  if (player.playing) player.pause();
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
  const { musicOn, music: volume } = getSettings();
  for (const [name, player] of players.music) {
    if (name === wanted && !away && musicOn && volume > 0) {
      player.volume = MUSIC[name].gain * volume;
      if (!player.playing) player.play();
    } else if (player.playing) {
      player.pause();
    }
  }
}
