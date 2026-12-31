import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

/**
 * The small pictures the game shows beside its words, drawn here in the game's flat colours
 * instead of borrowed from an emoji font, whose look changes with the device. Each takes the
 * size it is shown at; colours are fixed to the game's palette unless a caller passes one.
 */

/** A king kubb's crown, for the king being aimed at or felled. */
export function CrownIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path
        d="M8 46 L12 20 L26 34 L32 14 L38 34 L52 20 L56 46 Z"
        fill="#ffd54a"
        stroke="#b8860b"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path d="M10 52 h44" stroke="#b8860b" strokeWidth={5} strokeLinecap="round" />
      <Circle cx={32} cy={42} r={4} fill="#e0662f" />
    </Svg>
  );
}

/** An eye, for seeing a lesson's close-ups again. */
export function EyeIcon({ size = 20, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path
        d="M4 32 C14 16 24 10 32 10 C40 10 50 16 60 32 C50 48 40 54 32 54 C24 54 14 48 4 32 Z"
        fill="none"
        stroke={color}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <Circle cx={32} cy={32} r={10} fill={color} />
      <Circle cx={35} cy={28} r={3.5} fill="#26323d" />
    </Svg>
  );
}

/** A target, for a lesson's goal. */
export function TargetIcon({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Circle cx={32} cy={32} r={27} fill="#fff" stroke="#d64545" strokeWidth={4} />
      <Circle cx={32} cy={32} r={17} fill="#d64545" />
      <Circle cx={32} cy={32} r={8} fill="#fff" />
      <Circle cx={32} cy={32} r={3.5} fill="#d64545" />
    </Svg>
  );
}

/** A skip mark — a triangle and a bar — for skipping the opening movie. */
export function SkipIcon({ size = 20, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M14 12 L42 32 L14 52 Z" fill={color} stroke={color} strokeWidth={4} strokeLinejoin="round" />
      <Path d="M48 12 h7 v40 h-7 Z" fill={color} />
    </Svg>
  );
}

/** A gear, for the settings button: eight teeth around a hub, drawn so it is the same on every device. */
export function GearIcon({ size = 22, color = '#fff' }: { size?: number; color?: string }) {
  const teeth = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      {teeth.map((a, i) => (
        <Ellipse
          key={i}
          cx={32 + 21 * Math.cos(a)}
          cy={32 + 21 * Math.sin(a)}
          rx={7}
          ry={5}
          fill={color}
          transform={`rotate(${(a * 180) / Math.PI} ${32 + 21 * Math.cos(a)} ${32 + 21 * Math.sin(a)})`}
        />
      ))}
      <Circle cx={32} cy={32} r={19} fill={color} />
      <Circle cx={32} cy={32} r={8} fill="#141414" />
    </Svg>
  );
}
