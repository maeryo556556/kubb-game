import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { Text } from './AppText';

export type ThrowKind = 'inkast' | 'baton';

/**
 * How each kind of throw looks, so a glance at the screen says which one is up: the banner, the hint
 * and the aim marks in the 3D scene all take their colour from here.
 */
export const THROW_KIND: Record<ThrowKind, { title: string; color: string }> = {
  baton: { title: 'カストピンナ投擲', color: '#c97a1e' },
  inkast: { title: 'インカスト', color: '#8e44c9' },
};

/** The banner's fixed height, so what is stacked above it can clear it without measuring (issue #208). */
export const THROW_KIND_BANNER_HEIGHT = 56;

interface Props {
  kind: ThrowKind;
}

/**
 * A large coloured label naming the throw that is up: a baton at the kubbs, or a kubb thrown in. No count (issues #295,
 * #309): the HUD's icons already show how many are left.
 */
export function ThrowKindBanner({ kind }: Props) {
  const { title, color } = THROW_KIND[kind];
  // The banner flips in as the throw kind changes (inkast to baton and back), so the change is seen
  // even out of the corner of the eye; it settles in a quarter second and never blocks a throw.
  const [flip] = useState(() => new Animated.Value(1));
  const lastKind = useRef(kind);
  useEffect(() => {
    if (lastKind.current === kind) return;
    lastKind.current = kind;
    flip.setValue(0);
    Animated.timing(flip, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.back(1.6)),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [kind, flip]);
  const rotateX = flip.interpolate({ inputRange: [0, 1], outputRange: ['70deg', '0deg'] });
  const translateY = flip.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return (
    <Animated.View
      style={[styles.banner, { backgroundColor: color, opacity: flip, transform: [{ perspective: 600 }, { rotateX }, { translateY }] }]}
      pointerEvents="none"
    >
      <View style={styles.iconBox}>
        <View style={kind === 'baton' ? styles.baton : styles.kubb} />
      </View>
      <Text style={styles.title}>{title}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    height: THROW_KIND_BANNER_HEIGHT,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A baton lies diagonally; a kubb stands upright as a block.
  baton: { width: 7, height: 28, borderRadius: 3.5, backgroundColor: '#8a5a2b', transform: [{ rotate: '35deg' }] },
  kubb: { width: 14, height: 24, borderRadius: 2, backgroundColor: '#d8b27a', borderWidth: 1.5, borderColor: '#6b4a1f' },
  title: { color: '#fff', fontSize: 20 },
});
