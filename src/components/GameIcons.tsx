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

/**
 * A wooden kubb with blue wings and no badge behind it, for the member who throws the kubbs in:
 * the wings say the kubb flies in, and the wide silhouette stays readable at badge size.
 */
export function WingedKubbIcon({ width = 24 }: { width?: number }) {
  const feathers = [
    'M38 20 L6 8 L12 26 L38 32 Z',
    'M38 30 L10 24 L16 40 L38 42 Z',
    'M38 40 L18 38 L22 50 L38 50 Z',
    'M58 20 L90 8 L84 26 L58 32 Z',
    'M58 30 L86 24 L80 40 L58 42 Z',
    'M58 40 L78 38 L74 50 L58 50 Z',
  ];
  return (
    <Svg width={width} height={(width * 2) / 3} viewBox="0 0 96 64">
      {feathers.map((d, i) => (
        <Path
          key={d}
          d={d}
          fill={i % 2 === 0 ? '#8cc8fa' : '#3478d8'}
          stroke="#fff"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      ))}
      <Path
        d="M33 16 L38 10 L58 10 L63 16 L63 58 L33 58 Z"
        fill="#c48d52"
        stroke="#fff"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path d="M33 16 L63 16" stroke="#fff" strokeWidth={2.5} />
      <Path d="M41 22 L41 52" stroke="#e8be8a" strokeWidth={4} strokeLinecap="round" />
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
