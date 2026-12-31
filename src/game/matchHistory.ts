// The last matches played, kept between launches so the player can look back over them: how each
// match went, where, and against whom. Only the newest HISTORY_LIMIT are kept; older ones fall off
// as new ones arrive. Written by historyFile (a file on native, localStorage on the web), the same
// way the settings are kept.

import type { CpuDifficulty } from './cpu';
import type { MatchStats } from './matchStats';
import type { Winner } from './rules';
import { STAGE_IDS, type StageId } from './stages';
import type { Team } from './court';

/** How many past matches are kept and shown. */
export const HISTORY_LIMIT = 30;

/** The way the match was started, as the title menu names it. */
export type MatchKind = 'random' | 'cpu' | 'online';

export const MATCH_KIND_LABEL: Record<MatchKind, string> = {
  random: 'ランダム対戦',
  cpu: 'CPU対戦',
  online: 'フレンド対戦',
};

export const DIFFICULTY_LABEL: Record<CpuDifficulty, string> = {
  weak: '弱い',
  normal: '普通',
  strong: '強い',
};

/** One finished match, from this device's player's side. */
export interface MatchRecord {
  /** When the match ended, ISO 8601. */
  at: string;
  kind: MatchKind;
  /** The computer's strength; null online, where there is none. */
  difficulty: CpuDifficulty | null;
  stage: StageId;
  /** Won, lost, or drawn, from this device's player's side. */
  outcome: 'win' | 'lose' | 'draw';
  /** How it ended: the king felled, a foul king, or the turn limit. */
  by: Winner['by'];
  /** The turn it ended on. */
  turns: number;
  /** Kubbs each side's batons felled: this player first, then the opponent. */
  kubbs: [number, number];
  /** This player's baton throws and how many of them counted, for the hit rate. */
  throws: number;
  hits: number;
  /** The most kubbs one of this player's batons counted. */
  bestThrow: number;
  /** The two squads' character names, this player's first. */
  squads: [string[], string[]];
}

export interface RecordInput {
  at: Date;
  kind: MatchKind;
  difficulty: CpuDifficulty | null;
  stage: StageId;
  /** The team this device played. */
  player: Team;
  winner: Winner;
  turns: number;
  stats: MatchStats;
  squads: [string[], string[]];
}

/** The record of a finished match, from `player`'s side. */
export function makeRecord(input: RecordInput): MatchRecord {
  const opponent: Team = input.player === 0 ? 1 : 0;
  const mine = input.stats[input.player];
  return {
    at: input.at.toISOString(),
    kind: input.kind,
    difficulty: input.difficulty,
    stage: input.stage,
    outcome: input.winner.team === null ? 'draw' : input.winner.team === input.player ? 'win' : 'lose',
    by: input.winner.by,
    turns: input.turns,
    kubbs: [mine.kubbsFelled, input.stats[opponent].kubbsFelled],
    throws: mine.batonThrows,
    hits: mine.batonHits,
    bestThrow: mine.bestThrow,
    squads: input.squads,
  };
}

/** `history` with `record` at its head (newest first), trimmed to the newest HISTORY_LIMIT. */
export function addRecord(history: readonly MatchRecord[], record: MatchRecord): MatchRecord[] {
  return [record, ...history].slice(0, HISTORY_LIMIT);
}

const isRecord = (v: unknown): v is MatchRecord => {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.at === 'string' &&
    !Number.isNaN(Date.parse(r.at)) &&
    (r.kind === 'random' || r.kind === 'cpu' || r.kind === 'online') &&
    (r.difficulty === null || r.difficulty === 'weak' || r.difficulty === 'normal' || r.difficulty === 'strong') &&
    typeof r.stage === 'string' &&
    (STAGE_IDS as readonly string[]).includes(r.stage) &&
    (r.outcome === 'win' || r.outcome === 'lose' || r.outcome === 'draw') &&
    (r.by === 'king' || r.by === 'foul' || r.by === 'limit') &&
    typeof r.turns === 'number' &&
    Array.isArray(r.kubbs) &&
    r.kubbs.length === 2 &&
    r.kubbs.every((n) => typeof n === 'number') &&
    typeof r.throws === 'number' &&
    typeof r.hits === 'number' &&
    typeof r.bestThrow === 'number' &&
    Array.isArray(r.squads) &&
    r.squads.length === 2 &&
    r.squads.every((s) => Array.isArray(s) && s.every((n) => typeof n === 'string'))
  );
};

/** The history saved as `text`; anything unreadable or broken is dropped, never shown. */
export function parseHistory(text: string | null): MatchRecord[] {
  if (!text) return [];
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecord).slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

export function serializeHistory(history: readonly MatchRecord[]): string {
  return JSON.stringify(history.slice(0, HISTORY_LIMIT));
}

/** Wins, losses and draws over the kept matches, for the head of the list. */
export function tally(history: readonly MatchRecord[]): { win: number; lose: number; draw: number } {
  const t = { win: 0, lose: 0, draw: 0 };
  for (const r of history) t[r.outcome] += 1;
  return t;
}
