// The loading screen shown while the game starts (Boot's module steps, then
// App's models). It is drawn before three.js and friends are evaluated, so it
// may only stand on react-native itself.
//
// Issue #371: the wait turned out to be a blink, so the screen is kept plain:
// the king alone, breathing gently, with three kubb blocks filling in as
// loading advances. No cast, no throw, nothing to read. The step name stays,
// small, at the bottom — it is what names a startup failure on a device.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

/** Kubb blocks under the king that fill in with progress. */
const BLOCKS = 3;

export default function LoadingScreen({
  /** 0..1 as far as it is known; omit while the remaining wait is unmeasured. */
  progress,
  /** Small print naming what is loading, for reading failures off a device. */
  step,
}: {
  progress?: number;
  step?: string;
}) {
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [breath]);

  const filled = progress === undefined ? BLOCKS : Math.round(progress * BLOCKS);

  return (
    <View style={styles.screen}>
      <Animated.View
        style={[
          styles.king,
          {
            transform: [
              { translateY: breath.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) },
            ],
          },
        ]}
      >
        <View style={styles.kingCrown}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.kingSpike} />
          ))}
        </View>
        <View style={styles.kingCollar} />
        <View style={styles.kingBody} />
      </Animated.View>
      <View style={styles.blocks}>
        {Array.from({ length: BLOCKS }, (_, i) => (
          <View key={i} style={[styles.block, i < filled ? styles.blockFilled : styles.blockEmpty]} />
        ))}
      </View>
      {step ? <Text style={styles.step}>{step}</Text> : null}
    </View>
  );
}

const WOOD = '#c98d4b';
const WOOD_DARK = '#a96f33';

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6F4FE',
    padding: 24,
  },
  king: { alignItems: 'center' },
  kingCrown: { flexDirection: 'row', gap: 3 },
  kingSpike: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 13,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: WOOD_DARK,
  },
  kingCollar: { width: 38, height: 9, backgroundColor: WOOD_DARK, borderRadius: 2 },
  kingBody: {
    width: 32,
    height: 76,
    backgroundColor: WOOD,
    borderWidth: 1.5,
    borderColor: WOOD_DARK,
    borderTopWidth: 0,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  blocks: { flexDirection: 'row', gap: 8, marginTop: 22 },
  block: { width: 16, height: 22, borderRadius: 3, borderWidth: 1.5 },
  blockFilled: { backgroundColor: WOOD, borderColor: WOOD_DARK },
  blockEmpty: { backgroundColor: 'rgba(255,255,255,0.55)', borderColor: '#b9cfe2' },
  step: { color: '#7d97ad', fontSize: 11, marginTop: 14 },
});
