import { useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, StyleSheet, View } from 'react-native';

const TRACK_HEIGHT = 6;
const THUMB_SIZE = 24;
/** Height of the touch area; taller than the track so it is easy to grab. */
const HIT_HEIGHT = 40;

interface Props {
  value: number;
  min: number;
  max: number;
  /** Values snap to multiples of this, counted from `min`. */
  step: number;
  onChange: (value: number) => void;
  width: number;
}

/**
 * A horizontal slider on the raw responder system, so it behaves the same on native and web.
 * Touching the track jumps the thumb there; dragging moves it by the finger's travel.
 */
export function SeekBar({ value, min, max, step, onChange, width }: Props) {
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ startPageX: 0, startValue: 0 });
  const trackWidth = useRef(width - THUMB_SIZE);

  const snap = (v: number) => {
    const snapped = min + Math.round((v - min) / step) * step;
    return Math.min(max, Math.max(min, snapped));
  };
  const toValue = (px: number) => min + (px / trackWidth.current) * (max - min);
  const emit = (v: number) => {
    const next = snap(v);
    if (next !== value) onChange(next);
  };

  // The thumb and fill ignore touches, so locationX here is always relative to this view.
  const grant = (e: GestureResponderEvent) => {
    const start = toValue(e.nativeEvent.locationX - THUMB_SIZE / 2);
    drag.current = { startPageX: e.nativeEvent.pageX, startValue: start };
    setDragging(true);
    emit(start);
  };
  // Moves use pageX travel: once the finger leaves the bar, locationX no longer refers to it on web.
  const move = (e: GestureResponderEvent) => {
    const { startPageX, startValue } = drag.current;
    emit(startValue + toValue(e.nativeEvent.pageX - startPageX) - min);
  };
  const end = () => setDragging(false);
  const layout = (e: LayoutChangeEvent) => {
    trackWidth.current = e.nativeEvent.layout.width - THUMB_SIZE;
  };

  const thumbLeft = ((value - min) / (max - min)) * (width - THUMB_SIZE);

  return (
    <View
      style={[styles.hit, { width }]}
      onLayout={layout}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grant}
      onResponderMove={move}
      onResponderRelease={end}
      onResponderTerminate={end}
    >
      <View style={styles.track} />
      <View style={[styles.fill, { width: thumbLeft }]} />
      <View style={[styles.thumb, dragging && styles.thumbActive, { left: thumbLeft }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: HIT_HEIGHT, justifyContent: 'center' },
  track: {
    pointerEvents: 'none',
    position: 'absolute',
    left: THUMB_SIZE / 2,
    right: THUMB_SIZE / 2,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  fill: {
    pointerEvents: 'none',
    position: 'absolute',
    left: THUMB_SIZE / 2,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: '#e0662f',
  },
  thumb: {
    pointerEvents: 'none',
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#e0662f',
  },
  thumbActive: { transform: [{ scale: 1.2 }] },
});
