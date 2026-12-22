import { describe, expect, it } from '@jest/globals';
import { HUD_CORNER_GAP, hudLayout } from '../hudLayout';

describe('hudLayout', () => {
  it.each([
    [667, 375],
    [568, 320],
    [844, 390],
    [1280, 720],
  ])('%ix%iでもHUDとボタン列が重ならない', (width, height) => {
    const layout = hudLayout(width, height);
    const hudRight = layout.left + layout.hudMaxWidth;
    const cornerLeft = width - layout.right - layout.cornerWidth;
    expect(cornerLeft - hudRight).toBeGreaterThanOrEqual(HUD_CORNER_GAP);
  });

  it('横画面のセーフエリア分だけ左右・下を内側に寄せる', () => {
    const layout = hudLayout(844, 390, { top: 0, left: 59, right: 59, bottom: 21 });
    expect(layout.left).toBeGreaterThanOrEqual(59);
    expect(layout.right).toBeGreaterThanOrEqual(59);
    expect(layout.bottom).toBeGreaterThanOrEqual(21);
    const hudRight = layout.left + layout.hudMaxWidth;
    const cornerLeft = 844 - layout.right - layout.cornerWidth;
    expect(cornerLeft - hudRight).toBeGreaterThanOrEqual(HUD_CORNER_GAP);
  });

  it('スマホ横画面では上の余白を詰める', () => {
    expect(hudLayout(667, 375).top).toBeLessThan(hudLayout(1280, 720).top);
    expect(hudLayout(667, 375).compact).toBe(true);
    expect(hudLayout(1280, 720).compact).toBe(false);
  });
});
