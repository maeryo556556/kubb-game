import { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';

import { Text } from './AppText';
import { THROW } from '../game/court';

/** Pull below this many pixels and letting go cancels instead of throwing. */
const DEAD_ZONE = 24;
/** Pull distance past the dead zone that gives full power, pixels. */
const FULL_PULL = 220;
/**
 * How far the pull leans from straight up to aim fully left or right. Twice the aim range, so the
 * aim moves half as much as the pull leans and small corrections are easy.
 */
const FULL_TILT = 2 * THROW.maxYaw;

/** What a pull sets: the rest of the aim comes from the gauges. */
export interface PullAim {
  power: number;
  yaw: number;
}

/**
 * The aim for a pull of `dx` pixels right and `dy` up, or null when letting go would cancel: inside
 * the dead zone, or pulled downward. The distance sets the power, the lean from straight up the
 * left/right aim, the same way round: lean right to throw right.
 */
function pullAim(dx: number, dy: number): PullAim | null {
  const distance = Math.hypot(dx, dy);
  if (dy < 0 || distance < DEAD_ZONE) return null;
  const tilt = Math.min(1, Math.max(-1, Math.atan2(dx, dy) / FULL_TILT));
  return { power: Math.min(1, (distance - DEAD_ZONE) / FULL_PULL), yaw: tilt * THROW.maxYaw };
}

interface Pull {
  /** Where the press started, relative to the layer. */
  x: number;
  y: number;
  /** How far the pointer has moved since: right and up, pixels. */
  dx: number;
  dy: number;
}

/** A drag of the thrower along the throwing line, begun by pressing on them. */
export interface StandDrag {
  /** The pointer is `dx` pixels right of where the press started. */
  move: (dx: number) => void;
  end: () => void;
}

interface Props {
  /** Called on every move with the aim the throw would have now, or null when it would cancel. */
  onPull: (aim: PullAim | null) => void;
  /** Called on release when the pull would throw. */
  onRelease: (aim: PullAim) => void;
  /** Called when a press starts at `x`, `y` on the layer: a drag if it landed on the thrower, else null. */
  grab: (x: number, y: number) => StandDrag | null;
  /** Called with true as a pull starts, before it has gone anywhere, and with false as it ends (issue #234). */
  onGrip: (gripping: boolean) => void;
}

/**
 * A full-screen layer: press anywhere and pull up to throw. How far sets the power, the lean to either
 * side the left/right aim. Letting go inside the dead zone, or below the start, cancels. Upward, because in-app browsers on phones take a downward swipe as the gesture
 * that closes the page. A press on the thrower instead drags them left or right along the line.
 */
export function PullToThrow({ onPull, onRelease, grab, onGrip }: Props) {
  const [pull, setPull] = useState<Pull | null>(null);
  const { width } = useWindowDimensions();
  const start = useRef({ pageX: 0, pageY: 0 });
  const stand = useRef<StandDrag | null>(null);
  const travel = (e: GestureResponderEvent) => ({
    dx: e.nativeEvent.pageX - start.current.pageX,
    dy: start.current.pageY - e.nativeEvent.pageY,
  });

  const grant = (e: GestureResponderEvent) => {
    // Children ignore touches, so locationX/Y are relative to this full-screen layer.
    start.current = { pageX: e.nativeEvent.pageX, pageY: e.nativeEvent.pageY };
    stand.current = grab(e.nativeEvent.locationX, e.nativeEvent.locationY);
    if (stand.current) return;
    setPull({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, dx: 0, dy: 0 });
    onPull(null);
    onGrip(true);
  };
  const move = (e: GestureResponderEvent) => {
    const { dx, dy } = travel(e);
    if (stand.current) return stand.current.move(dx);
    setPull((p) => (p ? { ...p, dx, dy } : p));
    onPull(pullAim(dx, dy));
  };
  const release = (e: GestureResponderEvent) => {
    if (stand.current) return cancel();
    const { dx, dy } = travel(e);
    const aim = pullAim(dx, dy);
    setPull(null);
    onPull(null);
    onGrip(false);
    if (aim !== null) onRelease(aim);
  };
  const cancel = () => {
    stand.current?.end();
    stand.current = null;
    setPull(null);
    onPull(null);
    onGrip(false);
  };

  const aim = pull ? pullAim(pull.dx, pull.dy) : null;
  const length = pull ? Math.hypot(pull.dx, pull.dy) : 0;
  const gripX = pull ? pull.x + pull.dx : 0;
  // The label sits beside the grip, on whichever side has room for it.
  const labelX = gripX < width - LABEL_ROOM ? { left: gripX + GRIP } : { right: width - gripX + GRIP };

  return (
    <View
      style={styles.layer}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grant}
      onResponderMove={move}
      onResponderRelease={release}
      onResponderTerminate={cancel}
    >
      {pull && (
        <>
          {/* Straight up, the lean is measured from; the fans mark full left and right. */}
          {GUIDES.map((lean) => (
            <View
              key={lean}
              style={[
                styles.guide,
                lean === 0 && styles.straight,
                {
                  left: pull.x - 1,
                  top: pull.y - GUIDE,
                  transform: [{ translateY: GUIDE / 2 }, { rotate: `${lean}rad` }, { translateY: -GUIDE / 2 }],
                },
              ]}
            />
          ))}
          <View
            style={[
              styles.band,
              {
                left: pull.x + pull.dx / 2 - length / 2,
                top: pull.y - pull.dy / 2 - BAND / 2,
                width: length,
                transform: [{ rotate: `${Math.atan2(-pull.dy, pull.dx)}rad` }],
              },
            ]}
          />
          <View style={[styles.anchor, { left: pull.x - ANCHOR / 2, top: pull.y - ANCHOR / 2 }]} />
          <View style={[styles.grip, { left: pull.x + pull.dx - GRIP / 2, top: pull.y - pull.dy - GRIP / 2 }]} />
          {/* No power or angle read-out (issue #167), only a warning when letting go would cancel. */}
          {aim === null && (
            <Text style={[styles.label, labelX, { top: pull.y - pull.dy - 22 }]}>離すとキャンセル</Text>
          )}
        </>
      )}
    </View>
  );
}

const ANCHOR = 16;
const GRIP = 30;
const BAND = 4;
/** Length of the guide lines up from the anchor, pixels. */
const GUIDE = 140;
const GUIDES = [-FULL_TILT, 0, FULL_TILT];
/** Room the label needs to the right of the grip, pixels. */
const LABEL_ROOM = 200;

// Web only, and missing from React Native's style types: keeps a pull on a mobile browser from
// scrolling the page or triggering pull-to-refresh. Native ignores it.
export const NO_BROWSER_PAN = { touchAction: 'none' } as ViewStyle;

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...NO_BROWSER_PAN },
  guide: {
    pointerEvents: 'none',
    position: 'absolute',
    width: 2,
    height: GUIDE,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  straight: { backgroundColor: 'rgba(255,255,255,0.45)' },
  band: {
    pointerEvents: 'none',
    position: 'absolute',
    height: BAND,
    borderRadius: BAND / 2,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  anchor: {
    pointerEvents: 'none',
    position: 'absolute',
    width: ANCHOR,
    height: ANCHOR,
    borderRadius: ANCHOR / 2,
    borderWidth: 2,
    borderColor: '#fff',
  },
  grip: {
    pointerEvents: 'none',
    position: 'absolute',
    width: GRIP,
    height: GRIP,
    borderRadius: GRIP / 2,
    backgroundColor: 'rgba(224,102,47,0.85)',
    borderWidth: 2,
    borderColor: '#fff',
  },
  label: {
    pointerEvents: 'none',
    position: 'absolute',
    color: '#fff',
    fontSize: 15,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: 'hidden',
  },
});
