/**
 * The hint over the pull area while the player aims, or null for none (issue #306): only when there is something to
 * say, so an aim with nothing to add shows no empty pill.
 */
export function aimHint({ pitchOpen, inkast, advanced }: { pitchOpen: boolean; inkast: boolean; advanced: boolean }): string | null {
  if (pitchOpen) return '扇形を閉じると投げられます';
  if (inkast) return '相手陣へ投げ入れる';
  if (advanced) return '黄線から投げられる';
  return null;
}

/**
 * The hint while the computer has the move, or null for none. Whose turn it is is the HUD's 「CPUの番」 alone, as the
 * other device's is its 「相手の番」 and the player's own its 「あなたの番」 (issue #310): only what the HUD does not say
 * is said here, the computer placing a penalty kubb and its turn coming to an end.
 */
export function cpuHint({ cpuPlaces, cpuTurn, phase }: { cpuPlaces: boolean; cpuTurn: boolean; phase: string }): string | null {
  if (cpuPlaces && phase === 'placing') return 'CPUがペナルティクッブを置いています…';
  if (cpuTurn && phase === 'turnOver') return 'CPUのターン終了';
  return null;
}
