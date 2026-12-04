import { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, Text, View, ViewStyle, useWindowDimensions } from 'react-native';

import { THROW } from '../game/court';

/** Pull below this many pixels and letting go cancels instead of throwing. */
const DEAD_ZONE = 24;
/** Pull distance past the dead zone that gives full power, pixels. */
const FULL_PULL = 220;
/** Pulls at or below this angle above the horizontal throw at the lowest launch angle. */
const FLAT = (10 * Math.PI) / 180;
/** Pulls at or above this angle above the horizontal throw at the highest launch angle. */
const STEEP = (80 * Math.PI) / 180;
const DEG = Math.PI / 180;

/** What a pull sets: the rest of the aim comes from the gauges. */
export interface PullAim {
  power: number;
  pitch: number;
}

/**
 * The aim for a pull of `dx` pixels right and `dy` up, or null when letting go would cancel: inside
 * the dead zone, or pulled downward. The distance sets the power, the steepness the launch angle.
 */
function pullAim(dx: number, dy: number): PullAim | null {
  const distance = Math.hypot(dx, dy);
  if (dy < 0 || distance < DEAD_ZONE) return null;
  const steepness = Math.atan2(dy, Math.abs(dx));
  const t = Math.min(1, Math.max(0, (steepness - FLAT) / (STEEP - FLAT)));
  return {
    power: Math.min(1, (distance - DEAD_ZONE) / FULL_PULL),
    pitch: THROW.minPitch + t * (THROW.maxPitch - THROW.minPitch),
  };
}

const describePitch = (pitch: number) => (pitch < 8 * DEG ? '低く転がす' : pitch > 28 * DEG ? '山なり' : '');

interface Pull {
  /** Where the press started, relative to the layer. */
  x: number;
  y: number;
  /** How far the pointer has moved since: right and up, pixels. */
  dx: number;
  dy: number;
}

interface Props {
  /** Called on every move with the aim the throw would have now, or null when it would cancel. */
  onPull: (aim: PullAim | null) => void;
  /** Called on release when the pull would throw. */
  onRelease: (aim: PullAim) => void;
}

/**
 * A full-screen layer: press anywhere and pull up to throw. How far sets the power, how steeply the
 * launch angle: straight up lobs, off to the side skims low. Letting go inside the dead zone, or below
 * the start, cancels. Upward, because in-app browsers on phones take a downward swipe as the gesture
 * that closes the page.
 */
export function PullToThrow({ onPull, onRelease }: Props) {
  const [pull, setPull] = useState<Pull | null>(null);
  const { width } = useWindowDimensions();
  const start = useRef({ pageX: 0, pageY: 0 });
  const travel = (e: GestureResponderEvent) => ({
    dx: e.nativeEvent.pageX - start.current.pageX,
    dy: start.current.pageY - e.nativeEvent.pageY,
  });

  const grant = (e: GestureResponderEvent) => {
    // Children ignore touches, so locationX/Y are relative to this full-screen layer.
    start.current = { pageX: e.nativeEvent.pageX, pageY: e.nativeEvent.pageY };
    setPull({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, dx: 0, dy: 0 });
    onPull(null);
  };
  const move = (e: GestureResponderEvent) => {
    const { dx, dy } = travel(e);
    setPull((p) => (p ? { ...p, dx, dy } : p));
    onPull(pullAim(dx, dy));
  };
  const release = (e: GestureResponderEvent) => {
    const { dx, dy } = travel(e);
    const aim = pullAim(dx, dy);
    setPull(null);
    onPull(null);
    if (aim !== null) onRelease(aim);
  };
  const cancel = () => {
    setPull(null);
    onPull(null);
  };

  const aim = pull ? pullAim(pull.dx, pull.dy) : null;
  const length = pull ? Math.hypot(pull.dx, pull.dy) : 0;
  const note = aim && describePitch(aim.pitch);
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
          {/* The horizontal the steepness is measured from. */}
          <View style={[styles.horizon, { left: pull.x - HORIZON / 2, top: pull.y - 1 }]} />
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
          <Text style={[styles.label, labelX, { top: pull.y - pull.dy - 22 }]}>
            {aim === null
              ? '離すとキャンセル'
              : `パワー ${Math.round(aim.power * 100)}%\n射角 ${Math.round(aim.pitch / DEG)}°${note ? `（${note}）` : ''}`}
          </Text>
        </>
      )}
    </View>
  );
}

const ANCHOR = 16;
const GRIP = 30;
const BAND = 4;
const HORIZON = 120;
/** Room the label needs to the right of the grip, pixels. */
const LABEL_ROOM = 200;

// Web only, and missing from React Native's style types: keeps a pull on a mobile browser from
// scrolling the page or triggering pull-to-refresh. Native ignores it.
const NO_BROWSER_PAN = { touchAction: 'none' } as ViewStyle;

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...NO_BROWSER_PAN },
  horizon: {
    pointerEvents: 'none',
    position: 'absolute',
    width: HORIZON,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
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
    fontWeight: '700',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: 'hidden',
  },
});
