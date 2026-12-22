/**
 * ゲーム画面上部の配置。情報（左のHUDパネル）が主、操作ボタン（右上の
 * 設定・メニュー）は従として、ボタン用の場所を最初から確保し、HUDが
 * その下に潜り込まないようにする。スマホ横画面のような低い画面では
 * 上の余白も詰める。セーフエリア（横画面の左右に来るDynamic Island/
 * ノッチ、ホームインジケータ）の内側に収まるよう、insetsを足す（#365）。
 */
export const CORNER_BUTTON_SIZE = 40;
export const CORNER_GAP = 10;
/** HUDパネルとボタン列の間に空ける間隔。 */
export const HUD_CORNER_GAP = 12;

export interface SafeInsets {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export interface HudLayout {
  top: number;
  left: number;
  right: number;
  bottom: number;
  /** 設定＋メニューの2ボタン分の幅。 */
  cornerWidth: number;
  /** HUD列が使ってよい最大幅。ボタン列とは重ならない。 */
  hudMaxWidth: number;
  compact: boolean;
}

const NO_INSETS: SafeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

export function hudLayout(width: number, height: number, insets: SafeInsets = NO_INSETS): HudLayout {
  const compact = height < 430 || width < 720;
  const inset = compact ? 10 : 16;
  const left = inset + insets.left;
  const right = inset + insets.right;
  const cornerWidth = CORNER_BUTTON_SIZE * 2 + CORNER_GAP;
  return {
    top: Math.max(compact ? 10 : 56, insets.top + (compact ? 6 : 10)),
    left,
    right,
    bottom: Math.max(compact ? 28 : 40, insets.bottom + 12),
    cornerWidth,
    hudMaxWidth: Math.max(
      180,
      width - left - right - cornerWidth - HUD_CORNER_GAP,
    ),
    compact,
  };
}
