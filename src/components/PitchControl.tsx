import { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './AppText';
import { THROW } from '../game/court';
import { Pressable } from './TapPressable';

const DEG = Math.PI / 180;
const BUTTON = 64;
/** Radius of the fan, pixels. */
const FAN = 130;
const PAD = 16;
const FAN_WIDTH = FAN + 2 * PAD;
const FAN_HEIGHT = FAN * Math.sin(THROW.maxPitch) + 2 * PAD;
/** The fan's centre, from the box's top-left: its bottom-left corner, so angles rise from the right. */
const PIVOT = { x: PAD, y: FAN_HEIGHT - PAD };
const KNOB = 26;
/** Fan rays, one per degree across the range. */
const RAYS = Array.from(
  { length: Math.round((THROW.maxPitch - THROW.minPitch) / DEG) + 1 },
  (_, i) => THROW.minPitch + i * DEG,
);
const ICON = { size: 30, pivot: { x: 4, y: 24 } } as const;

/**
 * Style for a bar along the ray at `angle` (rad, up from rightward) out of `pivot`, from `from` to
 * `to` pixels along it.
 */
function ray(pivot: { x: number; y: number }, angle: number, from: number, to: number, thickness: number): ViewStyle {
  const mid = (from + to) / 2;
  const length = to - from;
  return {
    position: 'absolute',
    width: length,
    height: thickness,
    left: pivot.x + mid * Math.cos(angle) - length / 2,
    top: pivot.y - mid * Math.sin(angle) - thickness / 2,
    transform: [{ rotate: `${-angle}rad` }],
  };
}

const note = (pitch: number) => (pitch < 8 * DEG ? '低く転がす' : pitch > 28 * DEG ? '山なり' : '');

interface Props {
  pitch: number;
  onChange: (pitch: number) => void;
  /** Whether the fan is out. */
  open: boolean;
  onToggle: () => void;
}

/**
 * A round button on the right edge whose icon is the launch angle itself. Pressing it opens a fan
 * beside it: drag round the arc to raise or lower the throw. Pressing it again closes it.
 */
export function PitchControl({ pitch, onChange, open, onToggle }: Props) {
  const insets = useSafeAreaInsets();
  const hint = note(pitch);
  return (
    <View style={[styles.panel, { right: 12 + insets.right }]} pointerEvents="box-none">
      {open && (
        <View style={styles.gauge}>
          <PitchFan pitch={pitch} onChange={onChange} />
          <Text style={styles.note}>
            射角 {Math.round(pitch / DEG)}°{hint ? `・${hint}` : ''}
          </Text>
        </View>
      )}
      <Pressable
        style={[styles.button, open && styles.active]}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`射角 ${Math.round(pitch / DEG)}度`}
      >
        <View style={styles.icon}>
          <View style={[styles.iconLine, ray(ICON.pivot, 0, 0, ICON.size - 6, 2)]} />
          <View style={[styles.iconLine, styles.iconArc, ray(ICON.pivot, pitch, 0, ICON.size - 4, 3)]} />
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <View key={f} style={[styles.iconDot, ray(ICON.pivot, pitch * f, 11, 13, 2)]} />
          ))}
        </View>
        <Text style={styles.value}>{Math.round(pitch / DEG)}°</Text>
      </Pressable>
    </View>
  );
}

/**
 * A quarter fan the width of the pitch range, on the raw responder system so it behaves the same on
 * native and web. Pressing anywhere on it points the needle there; dragging turns it round the centre.
 */
function PitchFan({ pitch, onChange }: { pitch: number; onChange: (pitch: number) => void }) {
  const [dragging, setDragging] = useState(false);
  /** The fan's centre in page coordinates, fixed when a press starts. */
  const pivot = useRef({ x: 0, y: 0 });

  const emit = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    const angle = Math.atan2(pivot.current.y - pageY, pageX - pivot.current.x);
    // Behind the centre counts as the nearer end of the range.
    const clamped = angle < THROW.minPitch || angle > Math.PI / 2 + THROW.maxPitch / 2 ? THROW.minPitch : angle;
    const next = Math.min(THROW.maxPitch, Math.round(clamped / DEG) * DEG);
    if (next !== pitch) onChange(next);
  };
  // Children ignore touches, so locationX/Y here are relative to the fan's box.
  const grant = (e: GestureResponderEvent) => {
    const { pageX, pageY, locationX, locationY } = e.nativeEvent;
    pivot.current = { x: pageX - locationX + PIVOT.x, y: pageY - locationY + PIVOT.y };
    setDragging(true);
    emit(e);
  };
  const end = () => setDragging(false);

  return (
    <View
      style={styles.fan}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grant}
      onResponderMove={emit}
      onResponderRelease={end}
      onResponderTerminate={end}
    >
      {RAYS.map((a) => (
        <View key={a} style={[styles.ray, a <= pitch + 1e-6 && styles.rayOn, ray(PIVOT, a, 18, FAN, 2)]} />
      ))}
      {RAYS.filter((_, i) => i % 5 === 0).map((a) => (
        <View key={a} style={[styles.tick, ray(PIVOT, a, FAN - 10, FAN + 4, 2)]} />
      ))}
      <View style={[styles.needle, ray(PIVOT, pitch, 0, FAN, 4)]} />
      <View
        style={[
          styles.knob,
          dragging && styles.knobActive,
          { left: PIVOT.x + FAN * Math.cos(pitch) - KNOB / 2, top: PIVOT.y - FAN * Math.sin(pitch) - KNOB / 2 },
        ]}
      />
      <View style={[styles.hub, { left: PIVOT.x - 5, top: PIVOT.y - 5 }]} />
    </View>
  );
}

const ORANGE = '#e0662f';
const NO_TOUCH = { pointerEvents: 'none' } as const;

const styles = StyleSheet.create({
  panel: { position: 'absolute', right: 12, top: '42%', flexDirection: 'row', alignItems: 'center', gap: 8 },
  gauge: { backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 12, alignItems: 'center', paddingBottom: 6 },
  fan: { width: FAN_WIDTH, height: FAN_HEIGHT },
  ray: { ...NO_TOUCH, backgroundColor: 'rgba(255,255,255,0.14)' },
  rayOn: { backgroundColor: 'rgba(224,102,47,0.55)' },
  tick: { ...NO_TOUCH, backgroundColor: 'rgba(255,255,255,0.8)' },
  needle: { ...NO_TOUCH, backgroundColor: ORANGE, borderRadius: 2 },
  knob: {
    ...NO_TOUCH,
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: ORANGE,
  },
  knobActive: { transform: [{ scale: 1.2 }] },
  hub: { ...NO_TOUCH, position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff' },
  note: { color: '#fff', fontSize: 12 },
  button: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: BUTTON / 2,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: { borderColor: ORANGE, backgroundColor: 'rgba(224,102,47,0.6)' },
  icon: { width: ICON.size, height: ICON.size },
  iconLine: { backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 1 },
  iconArc: { backgroundColor: '#fff' },
  iconDot: { backgroundColor: '#fff' },
  value: { color: '#fff', fontSize: 11 },
});
