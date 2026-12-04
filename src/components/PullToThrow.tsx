import { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, Text, View, ViewStyle } from 'react-native';

/** Pull below this many pixels and letting go cancels instead of throwing. */
const DEAD_ZONE = 24;
/** Pull distance past the dead zone that gives full power, pixels. */
const FULL_PULL = 220;

/** Power in [0, 1] for an upward pull of `dy` pixels, or null inside the dead zone. */
function pullPower(dy: number): number | null {
  if (dy < DEAD_ZONE) return null;
  return Math.min(1, (dy - DEAD_ZONE) / FULL_PULL);
}

interface Pull {
  x: number;
  y: number;
  dy: number;
}

interface Props {
  /** Called on every move with the power the throw would have now, or null when it would cancel. */
  onPull: (power: number | null) => void;
  /** Called on release when the pull was past the dead zone. */
  onRelease: (power: number) => void;
}

/**
 * A full-screen layer: press anywhere, pull up to set the power, let go to throw.
 * Pulling back down into the dead zone and letting go cancels. Upward, because in-app browsers on
 * phones take a downward swipe as the gesture that closes the page.
 */
export function PullToThrow({ onPull, onRelease }: Props) {
  const [pull, setPull] = useState<Pull | null>(null);
  const startPageY = useRef(0);

  const grant = (e: GestureResponderEvent) => {
    // Children ignore touches, so locationX/Y are relative to this full-screen layer.
    startPageY.current = e.nativeEvent.pageY;
    setPull({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, dy: 0 });
    onPull(null);
  };
  const move = (e: GestureResponderEvent) => {
    const dy = Math.max(0, startPageY.current - e.nativeEvent.pageY);
    setPull((p) => (p ? { ...p, dy } : p));
    onPull(pullPower(dy));
  };
  const release = (e: GestureResponderEvent) => {
    const power = pullPower(startPageY.current - e.nativeEvent.pageY);
    setPull(null);
    onPull(null);
    if (power !== null) onRelease(power);
  };
  const cancel = () => {
    setPull(null);
    onPull(null);
  };

  const power = pull ? pullPower(pull.dy) : null;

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
          <View style={[styles.band, { left: pull.x - 2, top: pull.y - pull.dy, height: pull.dy }]} />
          <View style={[styles.anchor, { left: pull.x - ANCHOR / 2, top: pull.y - ANCHOR / 2 }]} />
          <View style={[styles.grip, { left: pull.x - GRIP / 2, top: pull.y - pull.dy - GRIP / 2 }]} />
          <Text style={[styles.label, { left: pull.x + GRIP, top: pull.y - pull.dy - 14 }]}>
            {power === null ? '離すとキャンセル' : `パワー ${Math.round(power * 100)}%`}
          </Text>
        </>
      )}
    </View>
  );
}

const ANCHOR = 16;
const GRIP = 30;

// Web only, and missing from React Native's style types: keeps a pull on a mobile browser from
// scrolling the page or triggering pull-to-refresh. Native ignores it.
const NO_BROWSER_PAN = { touchAction: 'none' } as ViewStyle;

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...NO_BROWSER_PAN },
  band: { pointerEvents: 'none', position: 'absolute', width: 4, backgroundColor: 'rgba(255,255,255,0.7)' },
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
