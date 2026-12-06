import { ReactNode } from 'react';
import Svg, { Circle, Rect } from 'react-native-svg';

import { Country } from '../game/stages';

/** Each flag in its official proportions, drawn on a grid of whole units. */
const FLAGS: Record<Country, { width: number; height: number; draw: () => ReactNode }> = {
  // 2:3, the disc three fifths of the height across.
  Japan: {
    width: 30,
    height: 20,
    draw: () => (
      <>
        <Rect width={30} height={20} fill="#fff" />
        <Circle cx={15} cy={10} r={6} fill="#bc002d" />
      </>
    ),
  },
  // 10:16, the cross 2 wide at 5 from the hoist.
  Sweden: {
    width: 16,
    height: 10,
    draw: () => (
      <>
        <Rect width={16} height={10} fill="#006aa7" />
        <Rect x={5} width={2} height={10} fill="#fecc02" />
        <Rect y={4} width={16} height={2} fill="#fecc02" />
      </>
    ),
  },
  // 16:22, a blue cross 2 wide inside a white one 4 wide, at 6 from the hoist.
  Norway: {
    width: 22,
    height: 16,
    draw: () => (
      <>
        <Rect width={22} height={16} fill="#ba0c2f" />
        <Rect x={6} width={4} height={16} fill="#fff" />
        <Rect y={6} width={22} height={4} fill="#fff" />
        <Rect x={7} width={2} height={16} fill="#00205b" />
        <Rect y={7} width={22} height={2} fill="#00205b" />
      </>
    ),
  },
};

/** A small flag of the country, `height` points tall; its width follows the flag's own proportions. */
export function CountryFlag({ country, height = 14 }: { country: Country; height?: number }) {
  const { width, height: h, draw } = FLAGS[country];
  return (
    <Svg
      width={(height * width) / h}
      height={height}
      viewBox={`0 0 ${width} ${h}`}
      accessibilityRole="image"
      accessibilityLabel={`in ${country}`}
    >
      {draw()}
    </Svg>
  );
}
