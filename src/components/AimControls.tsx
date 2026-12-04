import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { THROW } from '../game/court';
import { SeekBar } from './SeekBar';

/** The part of the aim the player sets before pulling back to throw. */
export interface Setup {
  x: number;
  yaw: number;
  pitch: number;
}

const DEG = Math.PI / 180;
const BAR_WIDTH = 260;

const deg = (rad: number) => Math.round(rad / DEG);
const side = (v: number, unit: string, fmt: (v: number) => string) =>
  Math.abs(v) < 1e-6 ? '中央' : `${v < 0 ? '左' : '右'} ${fmt(Math.abs(v))}${unit}`;

interface Gauge {
  label: string;
  min: number;
  max: number;
  step: number;
  /** The current value as the button shows it. */
  format: (v: number) => string;
  /** A note under the open gauge about what the value means, if any. */
  note?: (v: number) => string;
}

const GAUGES: Record<keyof Setup, Gauge> = {
  x: {
    label: '立ち位置',
    min: -THROW.maxStandX,
    max: THROW.maxStandX,
    step: 0.1,
    format: (v) => side(v, 'm', (a) => a.toFixed(1)),
  },
  yaw: {
    label: '方向',
    min: -THROW.maxYaw,
    max: THROW.maxYaw,
    step: DEG,
    format: (v) => side(v, '°', (a) => `${deg(a)}`),
  },
  pitch: {
    label: '射角',
    min: THROW.minPitch,
    max: THROW.maxPitch,
    step: DEG,
    format: (v) => `${deg(v)}°`,
    note: (v) => (v < 8 * DEG ? '低く転がす' : v > 28 * DEG ? '山なり' : ''),
  },
};
const KEYS = Object.keys(GAUGES) as (keyof Setup)[];

interface Props {
  setup: Setup;
  onChange: (update: (s: Setup) => Setup) => void;
}

/** A button per setting showing its value; pressing one opens its seek bar, pressing it again closes it. */
export function AimControls({ setup, onChange }: Props) {
  const [open, setOpen] = useState<keyof Setup | null>(null);
  const gauge = open && GAUGES[open];
  const note = open && GAUGES[open].note?.(setup[open]);

  return (
    <View style={styles.panel}>
      {open && gauge && (
        <View style={styles.gauge}>
          <SeekBar
            value={setup[open]}
            min={gauge.min}
            max={gauge.max}
            step={gauge.step}
            onChange={(value) => onChange((s) => ({ ...s, [open]: value }))}
            width={BAR_WIDTH}
          />
          {note ? <Text style={styles.note}>{note}</Text> : null}
        </View>
      )}
      <View style={styles.buttons}>
        {KEYS.map((key) => (
          <Pressable
            key={key}
            style={[styles.button, key === open && styles.active]}
            onPress={() => setOpen((o) => (o === key ? null : key))}
          >
            <Text style={styles.label}>{GAUGES[key].label}</Text>
            <Text style={styles.value}>{GAUGES[key].format(setup[key])}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { alignItems: 'center', gap: 6 },
  gauge: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 2,
    alignItems: 'center',
  },
  note: { color: '#fff', fontSize: 12, marginBottom: 4 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    minWidth: 88,
  },
  active: { borderColor: '#e0662f', backgroundColor: 'rgba(224,102,47,0.35)' },
  label: { color: '#fff', fontSize: 13, fontWeight: '700' },
  value: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
