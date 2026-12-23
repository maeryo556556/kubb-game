// A character's six ratings as a radar chart on the team select: the shape is the character, so who
// is strong where reads at a glance. Exact values are the parameter list's job; here only the best
// rating is named with its value, its vertex ringed and its label lit. The range and the favorite
// ground ride beside it as chips (StatTags), as they did under the bars.

import { View } from 'react-native';
import Svg, { Circle, Line, Polygon, Text as SvgText, TSpan } from 'react-native-svg';

import { FONT_FAMILY } from './AppText';
import { ratingLines } from '../game/formation';
import { RATING_MAX, RatingKey, Stats } from '../game/stats';

/** Short axis labels: the full names are too long to sit round a small chart. */
export const RADAR_LABEL: Record<RatingKey, string> = {
  accuracy: '精度',
  power: 'パワー',
  spin: '回転',
  stability: '安定',
  inkast: 'インカスト',
  luck: '運',
};

/** One line for a character whose best rating is this: what to pick them for. */
export const RADAR_CATCH: Record<RatingKey, string> = {
  accuracy: '狙いは正確',
  power: '力自慢',
  spin: '回転で崩す',
  stability: 'ぶれない安定感',
  inkast: '置き場所名人',
  luck: '運も実力',
};

/** The chart's radius in its own units; labels sit outside it, inside the view box. */
const RADIUS = 36;
const LABEL_AT = 47;
const BOX = 58;

/** Where axis `i` of `count` points, as a unit vector: the first straight up, then clockwise. */
export function radarAxis(i: number, count: number): { x: number; y: number } {
  const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

/** The polygon points for `values` (0..RATING_MAX) at `radius`, as an SVG points string. */
export function radarPoints(values: readonly number[], radius: number = RADIUS): string {
  return values
    .map((value, i) => {
      const axis = radarAxis(i, values.length);
      const r = (value / RATING_MAX) * radius;
      return `${(axis.x * r).toFixed(2)},${(axis.y * r).toFixed(2)}`;
    })
    .join(' ');
}

/** The best rating(s): every key tied at the top, in shown order. */
export function strongestKeys(stats: Stats): RatingKey[] {
  const lines = ratingLines(stats);
  const best = Math.max(...lines.map((line) => line.value));
  return lines.filter((line) => line.value === best).map((line) => line.key);
}

/** The one-line catch for a character, from their best rating (the first of a tie, in shown order). */
export function radarCatch(stats: Stats): string {
  return RADAR_CATCH[strongestKeys(stats)[0]];
}

export function StatsRadar({
  name,
  stats,
  color,
  size,
}: {
  name: string;
  stats: Stats;
  color: string;
  /** The chart's side, pixels, labels included. */
  size: number;
}) {
  const lines = ratingLines(stats);
  const strongest = new Set(strongestKeys(stats));
  const spoken = lines.map((line) => `${line.name} ${line.value}`).join('、');
  return (
    <View
      testID="stats-radar"
      accessible
      accessibilityLabel={`${name}の能力値 ${spoken}`}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox={`${-BOX} ${-BOX} ${BOX * 2} ${BOX * 2}`}>
        {[0.25, 0.5, 0.75, 1].map((share) => (
          <Polygon
            key={share}
            points={radarPoints(lines.map(() => share * RATING_MAX))}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={0.8}
          />
        ))}
        {lines.map((line, i) => {
          const axis = radarAxis(i, lines.length);
          return (
            <Line
              key={line.key}
              x1={0}
              y1={0}
              x2={axis.x * RADIUS}
              y2={axis.y * RADIUS}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={0.8}
            />
          );
        })}
        <Polygon
          points={radarPoints(lines.map((line) => line.value))}
          fill={color}
          fillOpacity={0.55}
          stroke={color}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        {lines.map((line, i) => {
          const axis = radarAxis(i, lines.length);
          const r = (line.value / RATING_MAX) * RADIUS;
          const best = strongest.has(line.key);
          return (
            <Circle
              key={line.key}
              cx={axis.x * r}
              cy={axis.y * r}
              r={best ? 3.4 : 1.8}
              fill={best ? '#ffd54a' : '#fff'}
              stroke={best ? '#fff' : 'none'}
              strokeWidth={best ? 1.2 : 0}
            />
          );
        })}
        {lines.map((line, i) => {
          const axis = radarAxis(i, lines.length);
          const best = strongest.has(line.key);
          const x = axis.x * LABEL_AT;
          const y = axis.y * LABEL_AT;
          // インカスト is five characters: on one line it would run off the chart's left edge, so it
          // breaks in two, centred on its axis like the rest.
          const label = line.key === 'inkast' ? ['インカ', 'スト'] : [RADAR_LABEL[line.key]];
          return (
            <SvgText
              key={line.key}
              x={x}
              y={y}
              fontFamily={FONT_FAMILY}
              fontSize={best ? 10.5 : 9.5}
              fill={best ? '#ffd54a' : 'rgba(255,255,255,0.78)'}
              textAnchor="middle"
              alignmentBaseline="middle"
            >
              {label.map((part, j) => (
                <TSpan key={part} x={x} dy={label.length === 1 ? 0 : j === 0 ? -5.5 : 11}>
                  {part}
                </TSpan>
              ))}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}
