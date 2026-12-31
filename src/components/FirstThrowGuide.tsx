// The first baton throw's guide: a hand pulling up, over and over, with the few words for it, while the
// player aims their first baton in a match. It steps aside while a pull is under way and is gone for good
// once one baton has been thrown (the settings remember), so it teaches by letting the player do it and
// never nags again. The guided practice (「ルールを学ぶ」) is its own thing and shows its own hand.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { GuideHand } from './GuideHand';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

/** How far the hand pulls up each time, px. */
const PULL_BY = 84;

/**
 * Whether the guide shows: the player can throw a baton (not a kubb thrown in) in a real match, and has
 * never thrown one. `canThrow` already says the match is on screen, unpaused, and theirs to throw.
 */
export function firstThrowGuideShown({
  done,
  canThrow,
  inkast,
  practice,
  pitchOpen,
}: {
  done: boolean;
  canThrow: boolean;
  inkast: boolean;
  practice: boolean;
  /** The pitch fan is out: no pull can be made until it closes, so the hand would mislead. */
  pitchOpen: boolean;
}): boolean {
  return !done && canThrow && !inkast && !practice && !pitchOpen;
}

export function FirstThrowGuide({ busy }: { busy: () => boolean }) {
  const [hidden, setHidden] = useState(false);
  const [t] = useState(() => new Animated.Value(0));
  // Read each frame, so a new function from the parent's render does not start the guide over.
  const busyRef = useRef(busy);
  useLayoutEffect(() => {
    busyRef.current = busy;
  });
  useEffect(() => {
    let id = 0;
    const tick = () => {
      setHidden((prev) => (prev === busyRef.current() ? prev : busyRef.current()));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver }),
        Animated.delay(350),
        Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [t]);
  if (hidden) return null;
  const move = { transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -PULL_BY] }) }] };
  return (
    <View style={styles.at} pointerEvents="none" testID="first-throw-guide">
      <Text style={styles.trail}>↑</Text>
      <Animated.View style={move}>
        <GuideHand size={48} />
      </Animated.View>
      <Text style={styles.hint}>引いて離すと投げる</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Low over the pull area, clear of the throw card at the foot of the screen.
  at: { position: 'absolute', left: 0, right: 0, bottom: '18%', alignItems: 'center', gap: 2 },
  trail: { color: '#fff', fontSize: 28, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  hint: {
    color: '#fff',
    fontSize: 15,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
  },
});
