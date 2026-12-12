import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

const COLORS = ['#ffd23f', '#7dffb0', '#ff8a65', '#8ad0ff', '#ffffff', '#e0662f'] as const;
const PIECES = 26;
const FALL_MS = 1800;

/** Where piece `i` of the confetti starts and how it falls: spread evenly, varied by a fixed pattern, not at random. */
function piece(i: number) {
  const wobble = (n: number) => ((i * n) % 17) / 17;
  return {
    x: (i + 0.5) / PIECES + (wobble(7) - 0.5) * 0.04,
    delay: wobble(5) * 350,
    drift: (wobble(11) - 0.5) * 80,
    spin: (wobble(3) > 0.5 ? 1 : -1) * (360 + wobble(13) * 360),
    color: COLORS[i % COLORS.length],
    wide: i % 3 === 0,
  };
}

function Confetti() {
  const { width, height } = useWindowDimensions();
  const [fall] = useState(() => Array.from({ length: PIECES }, () => new Animated.Value(0)));

  useEffect(() => {
    const anim = Animated.parallel(
      fall.map((v, i) =>
        Animated.sequence([
          Animated.delay(piece(i).delay),
          Animated.timing(v, { toValue: 1, duration: FALL_MS, easing: Easing.in(Easing.quad), useNativeDriver }),
        ]),
      ),
    );
    anim.start();
    return () => anim.stop();
  }, [fall]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {fall.map((v, i) => {
        const p = piece(i);
        const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [-20, height * 0.9] });
        const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] });
        const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] });
        const opacity = v.interpolate({ inputRange: [0, 0.05, 0.8, 1], outputRange: [0, 1, 1, 0] });
        return (
          <Animated.View
            key={i}
            style={[
              styles.piece,
              p.wide ? styles.wide : null,
              { left: p.x * width, backgroundColor: p.color, opacity, transform: [{ translateY }, { translateX }, { rotate }] },
            ]}
          />
        );
      })}
    </View>
  );
}

/**
 * The celebration as a lesson is cleared (issue #241): confetti and a word that pops in, below the hit effect and
 * the praise so they show together. Mounted for each clear, so it plays afresh.
 */
export function LessonCleared({ title, sub }: { title: string; sub: string }) {
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const anim = Animated.spring(pop, { toValue: 1, friction: 4, tension: 150, useNativeDriver });
    anim.start();
    return () => anim.stop();
  }, [pop]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Confetti />
      <Animated.View style={[styles.word, { opacity: pop, transform: [{ scale }] }]}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </Animated.View>
    </View>
  );
}

const outline = {
  textShadowColor: 'rgba(0,0,0,0.75)',
  textShadowOffset: { width: 0, height: 3 },
  textShadowRadius: 6,
} as const;

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, width: 8, height: 12, borderRadius: 2 },
  wide: { width: 12, height: 7 },
  word: { position: 'absolute', top: '64%', left: 0, right: 0, paddingHorizontal: 16, alignItems: 'center' },
  // The platform's default typeface, bold, as the hit effect and the praise have it (issue #167).
  title: { color: '#ffd23f', fontSize: 40, fontWeight: '900', textAlign: 'center', ...outline },
  sub: { color: '#fff', fontSize: 16, fontWeight: '800', marginTop: 4, textAlign: 'center', ...outline },
});
