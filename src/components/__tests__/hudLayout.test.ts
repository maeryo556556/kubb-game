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
    const hudRight = layout.inset + layout.hudMaxWidth;
    const cornerLeft = width - layout.inset - layout.cornerWidth;
    expect(cornerLeft - hudRight).toBeGreaterThanOrEqual(HUD_CORNER_GAP);
  });

  it('スマホ横画面では上の余白を詰める', () => {
    expect(hudLayout(667, 375).top).toBeLessThan(hudLayout(1280, 720).top);
    expect(hudLayout(667, 375).compact).toBe(true);
    expect(hudLayout(1280, 720).compact).toBe(false);
  });
});
