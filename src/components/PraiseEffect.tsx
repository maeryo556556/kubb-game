import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text } from 'react-native';

import { Praise } from '../game/praise';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

interface Look {
  title: string;
  sub: string;
  color: string;
}

export function lookOf(praise: Praise): Look {
  switch (praise.kind) {
    case 'inkastIn':
      return {
        title: 'INNE!',
        sub: praise.count > 1 ? `インカスト${praise.count}本とも成功！` : 'インカスト成功！',
        color: '#b9f5c9',
      };
    case 'inkastSaved':
      return { title: 'RÄDDAD!', sub: '投げ直しで陣内へ！', color: '#b9f5c9' };
    case 'kingDodge':
      return { title: 'PUH!', sub: 'ギリギリでキングを回避！', color: '#bfe4ff' };
  }
}

/** How long a praise stays up, ms: brief, so it never holds up the next throw. */
const HOLD_MS = 800;

/**
 * A short word of praise for a small feat (issue #235): smaller and quicker than the hit effect, and below it, so
 * the two can show together. Remount (via `key`) to replay.
 */
export function PraiseEffect({ praise }: { praise: Praise }) {
  const look = lookOf(praise);
  const [pop] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver }),
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 100, useNativeDriver }),
        Animated.delay(HOLD_MS),
        Animated.timing(opacity, { toValue: 0, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [pop, opacity]);

  const translateY = pop.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity, transform: [{ translateY }, { scale }] }]}>
      <Text style={[styles.title, { color: look.color }]}>{look.title}</Text>
      <Text style={[styles.sub, { color: look.color }]}>{look.sub}</Text>
    </Animated.View>
  );
}

const outline = {
  textShadowColor: 'rgba(0,0,0,0.75)',
  textShadowOffset: { width: 0, height: 2 },
  textShadowRadius: 5,
} as const;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: '56%', left: 0, right: 0, paddingHorizontal: 16, alignItems: 'center' },
  // The platform's default typeface, bold, as the hit effect has it (issue #167).
  title: { fontSize: 24, fontWeight: '900', textAlign: 'center', ...outline },
  sub: { fontSize: 15, fontWeight: '800', marginTop: 2, textAlign: 'center', ...outline },
});
