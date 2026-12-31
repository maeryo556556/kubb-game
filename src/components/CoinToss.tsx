import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Text } from './AppText';
import { Pressable } from './TapPressable';
import type { CoinSide } from '../game/coinToss';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

/** How long the coin spins before it settles, and how long the result then stays, ms. A tap ends it sooner. */
export const COIN_TOSS_MS = { spin: 1050, hold: 750 } as const;
/** Half-turns the coin makes while it spins: an even count, so it settles on the side it started depicting. */
const HALF_TURNS = 6;

interface Props {
  /** The side the coin lands on, decided before the depiction starts. */
  side: CoinSide;
  /** Who 表 is, and who 裏 is: 「あなた」 and 「CPU」, or the room's maker and joiner. */
  headsLabel: string;
  tailsLabel: string;
  headsColor: string;
  tailsColor: string;
  /** Who throws first, as the result is said: 「あなたが先攻」. */
  winnerLabel: string;
  onDone: () => void;
}

/**
 * The coin toss that opens a match: the coin spins, its faces alternating, and settles on the side that
 * was drawn, with who each side is written under it and the result said outright. It holds the match
 * still behind it (the caller pauses play), and a tap cuts it short, so it never makes anyone wait.
 */
export function CoinToss({ side, headsLabel, tailsLabel, headsColor, tailsColor, winnerLabel, onDone }: Props) {
  const [spin] = useState(() => new Animated.Value(0));
  const [face, setFace] = useState<CoinSide>(side);
  const [settled, setSettled] = useState(false);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  const finishLater = useEffectEvent(finish);

  useEffect(() => {
    const listener = spin.addListener(({ value }) => {
      // Each half-turn shows the other face; the last one lands back on the drawn side.
      const half = Math.min(HALF_TURNS - 1, Math.floor(value * HALF_TURNS));
      setFace(half % 2 === 0 ? side : side === 'heads' ? 'tails' : 'heads');
    });
    const anim = Animated.timing(spin, {
      toValue: 1,
      duration: COIN_TOSS_MS.spin,
      easing: Easing.out(Easing.cubic),
      useNativeDriver,
    });
    anim.start(({ finished }) => {
      if (!finished) return;
      setFace(side);
      setSettled(true);
    });
    const timer = setTimeout(() => finishLater(), COIN_TOSS_MS.spin + COIN_TOSS_MS.hold);
    return () => {
      spin.removeListener(listener);
      anim.stop();
      clearTimeout(timer);
    };
  }, [side, spin]);

  const scaleY = spin.interpolate({
    inputRange: Array.from({ length: HALF_TURNS + 1 }, (_, i) => i / HALF_TURNS),
    outputRange: Array.from({ length: HALF_TURNS + 1 }, (_, i) => (i % 2 === 0 ? 1 : 0.08)),
  });
  const lift = spin.interpolate({ inputRange: [0, 0.45, 1], outputRange: [26, -34, 0] });
  const winnerColor = side === 'heads' ? headsColor : tailsColor;

  return (
    <Pressable
      style={styles.layer}
      onPress={finish}
      accessibilityRole="button"
      accessibilityLabel={`コイントス：${side === 'heads' ? '表' : '裏'}、${winnerLabel}が先攻`}
      testID="coin-toss"
    >
      <Text style={styles.title}>コイントス</Text>
      <Animated.View style={{ transform: [{ translateY: lift }, { scaleY }] }}>
        <CoinFace side={face} color={face === 'heads' ? headsColor : tailsColor} />
      </Animated.View>
      <View style={styles.legend}>
        <Text style={[styles.legendText, settled && side === 'heads' && styles.legendWon]}>
          表：{headsLabel}
        </Text>
        <Text style={[styles.legendText, settled && side === 'tails' && styles.legendWon]}>
          裏：{tailsLabel}
        </Text>
      </View>
      <Text style={[styles.result, { color: winnerColor, opacity: settled ? 1 : 0 }]}>
        {side === 'heads' ? '表' : '裏'}！ {winnerLabel}が先攻
      </Text>
    </Pressable>
  );
}

/** One face of the coin: a kubb for 表, the king's crown for 裏, drawn here in the side's colour. */
function CoinFace({ side, color }: { side: CoinSide; color: string }) {
  return (
    <Svg width={132} height={132} viewBox="0 0 132 132">
      <Circle cx={66} cy={66} r={60} fill="#f6c453" stroke="#b8860b" strokeWidth={5} />
      <Circle cx={66} cy={66} r={49} fill="#ffe1a1" stroke="#d9a441" strokeWidth={2} />
      {side === 'heads' ? (
        <>
          {/* A kubb standing, with its bevel. */}
          <Rect x={54} y={34} width={24} height={52} rx={4} fill="#c48d52" stroke="#8a5a33" strokeWidth={3} />
          <Path d="M54 46h24M54 74h24" stroke="#8a5a33" strokeWidth={3} />
        </>
      ) : (
        /* The king's crown. */
        <Path
          d="M38 82l-4-34 20 14 12-24 12 24 20-14-4 34z"
          fill={color}
          stroke="#8a5a33"
          strokeWidth={3}
          strokeLinejoin="round"
        />
      )}
      <Circle cx={66} cy={98} r={11} fill={color} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: 'rgba(10,18,26,0.45)',
    zIndex: 20,
  },
  title: {
    color: '#fff',
    fontSize: 22,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  legend: { flexDirection: 'row', gap: 18 },
  legendText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  legendWon: { color: '#ffd54a' },
  result: {
    fontSize: 30,
    backgroundColor: 'rgba(255,253,247,0.94)',
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 8,
    overflow: 'hidden',
  },
});
