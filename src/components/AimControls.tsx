import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { THROW } from '../game/court';
import { TouchDown } from './TouchDown';

/** The part of the aim the player sets before starting the gauge. */
export interface Setup {
  x: number;
  yaw: number;
  pitch: number;
}

const DEG = Math.PI / 180;
const STAND_STEP = 0.1;
const YAW_STEP = 1 * DEG;
const PITCH_STEP = 1 * DEG;
const REPEAT_DELAY_MS = 350;
const REPEAT_EVERY_MS = 60;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const deg = (rad: number) => Math.round(rad / DEG);
const side = (v: number, unit: string, fmt: (v: number) => string) =>
  Math.abs(v) < 1e-6 ? '中央' : `${v < 0 ? '左' : '右'} ${fmt(Math.abs(v))}${unit}`;

interface Props {
  setup: Setup;
  onChange: (update: (s: Setup) => Setup) => void;
}

/** Stand position, direction and launch angle, each with hold-to-repeat step buttons. */
export function AimControls({ setup, onChange }: Props) {
  const nudge = (key: keyof Setup, step: number, lo: number, hi: number) => () =>
    onChange((s) => ({ ...s, [key]: clamp(Math.round((s[key] + step) / Math.abs(step)) * Math.abs(step), lo, hi) }));

  return (
    <View style={styles.panel}>
      <Row
        label="立ち位置"
        value={side(setup.x, 'm', (v) => v.toFixed(1))}
        less={nudge('x', -STAND_STEP, -THROW.maxStandX, THROW.maxStandX)}
        more={nudge('x', STAND_STEP, -THROW.maxStandX, THROW.maxStandX)}
        lessLabel="◀"
        moreLabel="▶"
      />
      <Row
        label="方向"
        value={side(setup.yaw, '°', (v) => `${deg(v)}`)}
        less={nudge('yaw', -YAW_STEP, -THROW.maxYaw, THROW.maxYaw)}
        more={nudge('yaw', YAW_STEP, -THROW.maxYaw, THROW.maxYaw)}
        lessLabel="◀"
        moreLabel="▶"
      />
      <Row
        label="射角"
        value={`${deg(setup.pitch)}°${setup.pitch < 8 * DEG ? '（低く転がす）' : setup.pitch > 28 * DEG ? '（山なり）' : ''}`}
        less={nudge('pitch', -PITCH_STEP, THROW.minPitch, THROW.maxPitch)}
        more={nudge('pitch', PITCH_STEP, THROW.minPitch, THROW.maxPitch)}
        lessLabel="▼"
        moreLabel="▲"
      />
    </View>
  );
}

interface RowProps {
  label: string;
  value: string;
  less: () => void;
  more: () => void;
  lessLabel: string;
  moreLabel: string;
}

function Row({ label, value, less, more, lessLabel, moreLabel }: RowProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <RepeatButton label={lessLabel} onStep={less} />
      <Text style={styles.value}>{value}</Text>
      <RepeatButton label={moreLabel} onStep={more} />
    </View>
  );
}

/** Steps once on press, then keeps stepping while held. */
function RepeatButton({ label, onStep }: { label: string; onStep: () => void }) {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  const start = () => {
    stop();
    step.current();
    const again = () => {
      step.current();
      timer.current = setTimeout(again, REPEAT_EVERY_MS);
    };
    timer.current = setTimeout(again, REPEAT_DELAY_MS);
  };
  useEffect(() => stop, []);

  return (
    <TouchDown style={styles.step} pressedStyle={styles.stepPressed} onDown={start} onUp={stop}>
      <Text style={styles.stepText}>{label}</Text>
    </TouchDown>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 12, padding: 8, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: '#fff', fontSize: 14, fontWeight: '700', width: 64 },
  value: { color: '#fff', fontSize: 14, width: 128, textAlign: 'center' },
  step: {
    width: 44,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPressed: { backgroundColor: 'rgba(255,255,255,0.45)' },
  stepText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
