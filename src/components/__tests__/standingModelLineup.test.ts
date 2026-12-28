import { describe, expect, it, jest } from '@jest/globals';

import { MODEL_ENVELOPE, standingPlacement } from '../CharacterSelect';
import { CARD_MAX_WIDTH, CARD_MAX_WIDTH_LANDSCAPE, nameWidth } from '../Lineup';

jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none, Rect: none, Circle: none, G: none };
});
jest.mock('@react-three/fiber/native', () => ({
  Canvas: () => null,
  useFrame: () => {},
}));

describe('キャラクター選択の全身モデルは全キャラ同一スケール・足元固定', () => {
  // The model column's fit box in metres, as Models passes it (pixels over the canvas zoom, about
  // 127 px/m upright): 84x120 px upright, 68 px wide and taller in landscape.
  const fits: [number, number][] = [
    [84 / 127, 120 / 127],
    [68 / 127, 150 / 127],
    [68 / 127, 90 / 127],
  ];

  it('最も背が高い・幅広いモデルでも枠に収まる', () => {
    for (const fit of fits) {
      const { scale } = standingPlacement(fit, 0, 0);
      expect(MODEL_ENVELOPE.width * scale).toBeLessThanOrEqual(fit[0]);
      expect(MODEL_ENVELOPE.height * scale).toBeLessThanOrEqual(fit[1]);
    }
  });

  it('キャラを替えてもスケールは変わらず、足元が枠下部に揃う', () => {
    // Measured boxes: the kid is 1.295 m tall with feet at -0.005, the rabbit 1.709 m with feet at -0.006.
    const fit: [number, number] = [84 / 127, 120 / 127];
    const kid = standingPlacement(fit, -0.002, -0.005);
    const rabbit = standingPlacement(fit, 0.014, -0.006);
    expect(kid.scale).toBe(rabbit.scale);
    // Feet land on the fit box's bottom edge for both.
    expect(kid.y + -0.005 * kid.scale).toBeCloseTo(-fit[1] / 2);
    expect(rabbit.y + -0.006 * rabbit.scale).toBeCloseTo(-fit[1] / 2);
    // So the height difference shows: the rabbit's head reaches about 29 px (at 127 px/m) higher,
    // still inside the box.
    const kidTop = -fit[1] / 2 + 1.295 * kid.scale;
    const rabbitTop = -fit[1] / 2 + 1.709 * rabbit.scale;
    expect((rabbitTop - kidTop) * 127).toBeGreaterThan(25);
    expect(rabbitTop).toBeLessThan(fit[1] / 2);
    // Sideways, each is centred on its own box.
    expect(kid.x).toBeCloseTo(0.002 * kid.scale);
    expect(rabbit.x).toBeCloseTo(-0.014 * rabbit.scale);
  });
});

describe('対戦メンバー画面のカード幅', () => {
  it('最大幅は縦480・横560までで、画面が広くても広がらない', () => {
    expect(CARD_MAX_WIDTH).toBe(480);
    expect(CARD_MAX_WIDTH_LANDSCAPE).toBe(560);
    expect(nameWidth(1200)).toBe(nameWidth(504));
    expect(nameWidth(1200, true)).toBe(nameWidth(584, true));
  });

  it('名前幅はカード幅に追随し、最長名が1行で読める', () => {
    expect(nameWidth(1200)).toBe(129);
    expect(nameWidth(1200, true)).toBe(169);
    // ヴァイキング, the longest name, at the largest size (12 px) needs 72 px on one line.
    expect(nameWidth(1200)).toBeGreaterThanOrEqual(72);
    // A phone-width screen still gets its full width, as before.
    expect(nameWidth(390)).toBe(72);
  });
});
