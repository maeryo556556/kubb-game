import { Team } from './court';
import { Winner, other } from './rules';

/**
 * The line under 「Xの勝ち！」 (issue #293). The winner is already in the title, so a king win names only the turn: short
 * enough that 「ターン N」 is never split across lines on the result card.
 */
export function resultReason(winner: Winner, teamName: Record<Team, string>, turnNumber: number): string {
  if (winner.by === 'king' && winner.team !== null) return `キングを倒した（ターン ${turnNumber}）`;
  if (winner.by === 'limit') return winner.team === null ? 'ターン制限・残りクッブ同数' : 'ターン制限・残りクッブが少ない方の勝ち';
  return `${teamName[other(winner.team as Team)]}がクッブを残したままキングを倒したため反則負け`;
}
