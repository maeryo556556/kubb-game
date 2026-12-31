import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

/**
 * The guiding hand, drawn here rather than borrowed from an emoji font: a rounded hand with its
 * index finger up, in the game's flat colours with a wooden cuff at the wrist, so it belongs on
 * the court next to the kubbs. Used wherever a hand shows the move — the practice's pull and
 * slide, and the first throw's guide in a match.
 */
export function GuideHand({ size = 44 }: { size?: number }) {
  const skin = '#ffd9b3';
  const shade = '#f2bd8a';
  const line = '#8a5a33';
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      {/* The index finger, up and rounded, with its nail. */}
      <Rect x={27} y={3} width={11} height={30} rx={5.5} fill={skin} stroke={line} strokeWidth={2} />
      <Ellipse cx={32.5} cy={10} rx={3} ry={4} fill="#fff3e2" />
      {/* The palm. */}
      <Path
        d="M18 34c0-5 4-8 9-8h13c6 0 10 4 10 10v8c0 9-7 15-16 15s-16-6-16-15z"
        fill={skin}
        stroke={line}
        strokeWidth={2}
      />
      {/* The curled fingers, as three bumps across the palm's top. */}
      <Circle cx={24} cy={31} r={5.5} fill={skin} stroke={line} strokeWidth={2} />
      <Circle cx={34} cy={30} r={5.5} fill={skin} stroke={line} strokeWidth={2} />
      <Circle cx={44} cy={31} r={5.5} fill={skin} stroke={line} strokeWidth={2} />
      {/* The thumb, tucked across the palm. */}
      <Ellipse cx={22} cy={44} rx={6} ry={9} fill={shade} stroke={line} strokeWidth={2} transform="rotate(24 22 44)" />
      {/* A wooden cuff at the wrist, the kubbs' colour. */}
      <Rect x={20} y={55} width={28} height={7} rx={3} fill="#c99a5b" stroke={line} strokeWidth={2} />
    </Svg>
  );
}
