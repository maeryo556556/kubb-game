import { MutableRefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { GuideHand } from './GuideHand';
import type { ToScreen } from './KubbScene';
import type { KubbWorld } from '../game/KubbWorld';
import { Callout, Gesture, Point, anchorPoint } from '../game/tutorial';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

/** Where the hand pulls up from, as a share of the screen's height, and how far it pulls, px. */
const PULL_FROM = 0.72;
const PULL_BY = 90;
/** How far the hand slides the thrower each way, px. */
const SLIDE_BY = 40;
/** A bubble's width: it is laid out centred over its point. */
const BUBBLE_W = 160;

type OnScreen = { x: number; y: number };

interface Frame {
  names: (OnScreen | null)[];
  /** Where the sliding hand is, under the thrower's hand; null without one. */
  hand: OnScreen | null;
}

const near = (a: OnScreen | null, b: OnScreen | null) =>
  a === b || (a !== null && b !== null && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5);
const sameFrame = (a: Frame | null, b: Frame | null) =>
  a === b || (a !== null && b !== null && near(a.hand, b.hand) && a.names.every((p, i) => near(p, b.names[i])));

interface Props {
  callouts: readonly Callout[];
  gesture?: Gesture;
  world: KubbWorld;
  toScreen: MutableRefObject<ToScreen | null>;
  /** Whether the player is pulling or dragging the thrower right now: the hints step aside meanwhile. */
  busy: () => boolean;
  /** The screen's height, px: the pulling hand is shown at a share of it. */
  height: number;
}

/**
 * Issue #314: the lesson's names, each in a bubble pointing at the thing it names, and a hand doing the move the
 * lesson is played with. They follow the camera frame by frame and go for good with the lesson's first throw: from
 * then on it is learnt by playing.
 */
export function LessonCallouts({ callouts, gesture, world, toScreen, busy, height }: Props) {
  const [frame, setFrame] = useState<Frame | null>(null);
  // Read each frame, so a new function from the parent's render does not start the hints over.
  const busyRef = useRef(busy);
  useLayoutEffect(() => {
    busyRef.current = busy;
  });
  useEffect(() => {
    let thrown = false;
    let id = 0;
    const project = (p: Point | null) => (p && toScreen.current ? toScreen.current(p.x, p.y, p.z) : null);
    const tick = () => {
      if (world.state !== 'holding') thrown = true;
      const next: Frame | null =
        thrown || busyRef.current() || !toScreen.current
          ? null
          : {
              names: callouts.map((c) => project(anchorPoint(world, c.at))),
              hand: gesture === 'slide' ? project(anchorPoint(world, 'held')) : null,
            };
      setFrame((prev) => (sameFrame(prev, next) ? prev : next));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [callouts, gesture, world, toScreen]);

  if (!frame) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {callouts.map((c, i) => {
        const at = frame.names[i];
        return at && <NameBubble key={c.name} name={c.name} at={at} />;
      })}
      {gesture === 'pull' && <Hand way="pull" at={{ x: -1, y: height * PULL_FROM }} />}
      {gesture === 'slide' && frame.hand && <Hand way="slide" at={frame.hand} />}
    </View>
  );
}

/**
 * A name held clear above the thing it names, joined to it by a leader line: the bubble used to sit
 * right over the piece, hiding the very thing being named, so it now floats a stem's length above
 * and the line, not the label, touches the piece.
 */
function NameBubble({ name, at }: { name: string; at: OnScreen }) {
  return (
    <View style={[styles.bubbleAt, { left: at.x - BUBBLE_W / 2, top: at.y }]} aria-label={name}>
      <Text style={styles.bubble} numberOfLines={1}>
        {name}
      </Text>
      <View style={styles.stem} />
      <View style={styles.tail} />
    </View>
  );
}

/** A hand doing the move over and over: pulling up from the bottom of the screen, or sliding the thrower sideways. */
function Hand({ way, at }: { way: Gesture; at: OnScreen }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const to = (toValue: number, duration: number) =>
      Animated.timing(t, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver });
    // A pull starts over from the bottom each time; a slide swings out to each side and back to the middle.
    const anim = Animated.loop(
      way === 'pull' ? Animated.sequence([to(1, 900), Animated.delay(300)]) : Animated.sequence([to(1, 450), to(-1, 900), to(0, 450)]),
    );
    anim.start();
    return () => anim.stop();
  }, [t, way]);
  const move =
    way === 'pull'
      ? { transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -PULL_BY] }) }] }
      : { transform: [{ translateX: t.interpolate({ inputRange: [-1, 1], outputRange: [-SLIDE_BY, SLIDE_BY] }) }] };
  const place = way === 'pull' ? [styles.pullAt, { top: at.y }] : [styles.slideAt, { left: at.x - 40, top: at.y + 30 }];
  return (
    <View style={place} aria-label={way === 'pull' ? '上へ引っ張って投げる' : '左右にドラッグで移動'}>
      <Text style={styles.trail}>{way === 'pull' ? '↑' : '⇠ ⇢'}</Text>
      <Animated.View style={move}>
        <GuideHand />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The bubble, its stem and its tail together: the tail's tip lands on the piece, the label clear above it.
  bubbleAt: { position: 'absolute', width: BUBBLE_W, alignItems: 'center', transform: [{ translateY: -84 }] },
  stem: { width: 2, height: 38, backgroundColor: 'rgba(255,255,255,0.9)' },
  bubble: {
    color: '#1a1a1a',
    backgroundColor: '#fff',
    fontSize: 14,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#fff',
  },
  pullAt: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  slideAt: { position: 'absolute', width: 80, alignItems: 'center' },
  trail: { color: '#fff', fontSize: 28, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
});
