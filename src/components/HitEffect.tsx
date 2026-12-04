import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, TextStyle } from 'react-native';

import { Hit, TARGET_KUBBS } from '../game/hit';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

interface Look {
  title: string;
  sub?: string;
  color: string;
  size: number;
  /** Fraction of the screen height from the top. */
  top: `${number}%`;
  holdMs: number;
  shake: boolean;
}

const MULTI_SUB: Record<number, string> = { 3: 'ナイス！', 4: 'すごい！' };

function lookOf(hit: Hit): Look {
  switch (hit.kind) {
    case 'single':
      return { title: 'ヒット！', color: '#fff3c4', size: 30, top: '42%', holdMs: 700, shake: false };
    case 'multi':
      return {
        title: `${hit.count}枚抜き！`,
        sub: hit.count >= TARGET_KUBBS ? 'パーフェクト！' : MULTI_SUB[hit.count],
        color: '#ffd23f',
        size: 44 + 8 * Math.min(hit.count - 2, 3),
        top: '32%',
        holdMs: 1300,
        shake: false,
      };
    case 'king':
      return hit.legal
        ? { title: 'キング撃破！', sub: '勝利！', color: '#7dffb0', size: 52, top: '30%', holdMs: 2200, shake: false }
        : {
            title: 'キングが倒れた！',
            sub: hit.kubbs > 0 ? `クッブ${hit.kubbs}本と同時…反則負け` : 'クッブが残っている…反則負け',
            color: '#ff4d4d',
            size: 44,
            top: '30%',
            holdMs: 2200,
            shake: true,
          };
  }
}

/** HUD text that pops in over the scene when a throw knocks something down. Remount (via `key`) to replay. */
export function HitEffect({ hit }: { hit: Hit }) {
  const look = lookOf(hit);
  const pop = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const shakeSeq = Animated.sequence(
      [8, -8, 6, -6, 3, 0].map((toValue) =>
        Animated.timing(shake, { toValue, duration: 50, useNativeDriver }),
      ),
    );
    const anim = Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver }),
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver }),
        Animated.delay(look.holdMs),
        Animated.timing(opacity, { toValue: 0, duration: 400, easing: Easing.in(Easing.quad), useNativeDriver }),
      ]),
      ...(look.shake ? [shakeSeq] : []),
    ]);
    anim.start();
    return () => anim.stop();
  }, [pop, opacity, shake, look.holdMs, look.shake]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const textStyle: TextStyle = { color: look.color, fontSize: look.size };

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.wrap, { top: look.top, opacity, transform: [{ translateX: shake }, { scale }] }]}
    >
      <Text style={[styles.title, textStyle]}>{look.title}</Text>
      {look.sub && <Text style={[styles.sub, { color: look.color }]}>{look.sub}</Text>}
    </Animated.View>
  );
}

const outline = {
  textShadowColor: 'rgba(0,0,0,0.75)',
  textShadowOffset: { width: 0, height: 3 },
  textShadowRadius: 6,
} as const;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  title: { fontWeight: '900', textAlign: 'center', ...outline },
  sub: { fontSize: 20, fontWeight: '800', marginTop: 4, textAlign: 'center', ...outline },
});
