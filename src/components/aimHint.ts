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
