import { ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { Text } from './AppText';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

/**
 * How long the banner slides in, stays, and fades, ms: short, so play goes on under it (issue #190), and gone by the
 * time the computer's first throw leaves the hand (issue #234), so it never sits over the court a throw is aimed at.
 */
export const TURN_BANNER_MS = { in: 160, hold: 700, out: 240 } as const;

interface Props {
  /** Whose turn it is, e.g. 「あなたのターン」. */
  title: string;
  /** A smaller line under it. */
  sub: string;
  color: string;
  /** A picture before the title, e.g. the crown when the king is to be aimed at. */
  icon?: ReactNode;
}

/**
 * A banner across the screen as a turn starts (issue #190): it slides in, stays a moment and fades by itself.
 * Touches pass through it, so it never holds the game up. Remount (via `key`) to show it again.
 */
export function TurnBanner({ title, sub, color, icon }: Props) {
  const [shown] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(shown, { toValue: 1, duration: TURN_BANNER_MS.in, easing: Easing.out(Easing.back(1.4)), useNativeDriver }),
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: TURN_BANNER_MS.in, useNativeDriver }),
        Animated.delay(TURN_BANNER_MS.hold),
        Animated.timing(opacity, { toValue: 0, duration: TURN_BANNER_MS.out, easing: Easing.in(Easing.quad), useNativeDriver }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [shown, opacity]);

  const translateX = shown.interpolate({ inputRange: [0, 1], outputRange: [-340, 0] });
  const scale = shown.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });
  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity, transform: [{ translateX }, { scale }] }]}>
      <View style={[styles.band, { backgroundColor: color }]}>
        <View style={styles.titleRow}>
          {icon}
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {title}
          </Text>
        </View>
        <Text style={styles.sub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {sub}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: '24%', left: 0, right: 0, alignItems: 'center' },
  band: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: {
    color: '#fff',
    fontSize: 30,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  sub: { color: 'rgba(255,255,255,0.9)', fontSize: 14, marginTop: 2 },
});
