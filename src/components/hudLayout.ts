/**
 * ゲーム画面上部の配置。情報（左のHUDパネル）が主、操作ボタン（右上の
 * 設定・メニュー）は従として、ボタン用の場所を最初から確保し、HUDが
 * その下に潜り込まないようにする。スマホ横画面のような低い画面では
 * 上の余白も詰める。
 */
export const CORNER_BUTTON_SIZE = 40;
export const CORNER_GAP = 10;
/** HUDパネルとボタン列の間に空ける間隔。 */
export const HUD_CORNER_GAP = 12;

export interface HudLayout {
  top: number;
  inset: number;
  /** 設定＋メニューの2ボタン分の幅。 */
  cornerWidth: number;
  /** HUD列が使ってよい最大幅。ボタン列とは重ならない。 */
  hudMaxWidth: number;
  compact: boolean;
}

export function hudLayout(width: number, height: number): HudLayout {
  const compact = height < 430 || width < 720;
  const inset = compact ? 10 : 16;
  const cornerWidth = CORNER_BUTTON_SIZE * 2 + CORNER_GAP;
  return {
    top: compact ? 10 : 56,
    inset,
    cornerWidth,
    hudMaxWidth: Math.max(
      180,
      width - inset * 2 - cornerWidth - HUD_CORNER_GAP,
    ),
    compact,
  };
}
