// The loading screen shown while the game starts (Boot's module steps, then
// App's models). It is drawn before three.js and friends are evaluated, so it
// may only stand on react-native itself: the kastpinna's flight, the king's
// wobble and the team's bounce are plain Animated loops, and the characters
// are the same icon pictures the menus use.
//
// The wait should not feel like a wait: something is always moving, the
// throw lands on the king once per loop, and the kubb blocks along the pitch
// fill in as loading actually advances, so progress can be read at a glance
// without a line of text. The step name stays, small, at the bottom — it is
// what names a startup failure on a device.

import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

const TEAM = [
  require('../../assets/characters/viking.png'),
  require('../../assets/characters/lumberjack.png'),
  require('../../assets/characters/rabbit.png'),
];

/** Kubb blocks along the pitch that fill in with progress. */
const BLOCKS = 7;

export default function LoadingScreen({
  /** 0..1 as far as it is known; omit while the remaining wait is unmeasured. */
  progress,
  /** Small print naming what is loading, for reading failures off a device. */
  step,
}: {
  progress?: number;
  step?: string;
}) {
  const { width } = useWindowDimensions();
  const sceneWidth = Math.min(width - 48, 560);

  // One loop is one throw: the kastpinna arcs from the team to the king,
  // the king wobbles on the hit, and everyone bounces along meanwhile.
  const [throwLoop] = useState(() => new Animated.Value(0));
  const [bounce] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const throwAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(throwLoop, {
          toValue: 1,
          duration: 1100,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(450),
        Animated.timing(throwLoop, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    const bounceAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(bounce, {
          toValue: 0,
          duration: 380,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    throwAnim.start();
    bounceAnim.start();
    return () => {
      throwAnim.stop();
      bounceAnim.stop();
    };
  }, [throwLoop, bounce]);

  const pinnaX = throwLoop.interpolate({
    inputRange: [0, 1],
    outputRange: [sceneWidth * 0.18, sceneWidth * 0.82],
  });
  const pinnaY = throwLoop.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [0, -72, -6],
  });
  const pinnaSpin = throwLoop.interpolate({
    inputRange: [0, 1],
    outputRange: ['-40deg', '320deg'],
  });
  // The king takes the hit at the end of the throw and wobbles back upright.
  const kingWobble = throwLoop.interpolate({
    inputRange: [0, 0.92, 0.97, 1],
    outputRange: ['0deg', '0deg', '7deg', '0deg'],
  });
  const filled = progress === undefined ? BLOCKS : Math.round(progress * BLOCKS);

  return (
    <View style={styles.screen}>
      <View style={[styles.scene, { width: sceneWidth }]}>
        <View style={styles.team}>
          {TEAM.map((source, i) => (
            <Animated.View
              key={i}
              style={{
                transform: [
                  {
                    translateY: bounce.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, i === 1 ? -5 : -9],
                    }),
                  },
                ],
              }}
            >
              <Image source={source} style={styles.character} resizeMode="contain" />
            </Animated.View>
          ))}
        </View>
        <Animated.View
          style={[
            styles.pinna,
            { transform: [{ translateX: pinnaX }, { translateY: pinnaY }, { rotate: pinnaSpin }] },
          ]}
        />
        <Animated.View style={[styles.king, { transform: [{ rotate: kingWobble }] }]}>
          <View style={styles.kingCrown}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.kingSpike} />
            ))}
          </View>
          <View style={styles.kingCollar} />
          <View style={styles.kingBody} />
        </Animated.View>
        <View style={styles.ground} />
      </View>
      <View style={styles.blocks}>
        {Array.from({ length: BLOCKS }, (_, i) => (
          <View key={i} style={[styles.block, i < filled ? styles.blockFilled : styles.blockEmpty]} />
        ))}
      </View>
      <Text style={styles.text}>よみこみちゅう…</Text>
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
  scene: { height: 170, justifyContent: 'flex-end' },
  team: {
    position: 'absolute',
    left: 0,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  character: { width: 62, height: 62, marginRight: -14 },
  pinna: {
    position: 'absolute',
    left: 0,
    bottom: 58,
    width: 44,
    height: 11,
    borderRadius: 6,
    backgroundColor: WOOD,
    borderWidth: 1.5,
    borderColor: WOOD_DARK,
  },
  king: { position: 'absolute', right: 6, bottom: 14, alignItems: 'center' },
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
  ground: {
    height: 12,
    borderRadius: 6,
    backgroundColor: '#b7dd9a',
    borderWidth: 1.5,
    borderColor: '#8fbf6e',
  },
  blocks: { flexDirection: 'row', gap: 8, marginTop: 26 },
  block: { width: 20, height: 28, borderRadius: 3, borderWidth: 1.5 },
  blockFilled: { backgroundColor: WOOD, borderColor: WOOD_DARK },
  blockEmpty: { backgroundColor: 'rgba(255,255,255,0.55)', borderColor: '#b9cfe2' },
  text: { color: '#23405e', fontSize: 17, fontWeight: '700', marginTop: 16 },
  step: { color: '#7d97ad', fontSize: 11, marginTop: 6 },
});
