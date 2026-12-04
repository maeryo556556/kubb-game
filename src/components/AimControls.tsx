import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { THROW } from '../game/court';
import { SeekBar } from './SeekBar';

/** The part of the aim the player sets before pulling back to throw. */
export interface Setup {
  x: number;
  yaw: number;
  pitch: number;
}

const DEG = Math.PI / 180;
const BAR_WIDTH = 148;

const deg = (rad: number) => Math.round(rad / DEG);
const side = (v: number, unit: string, fmt: (v: number) => string) =>
  Math.abs(v) < 1e-6 ? '中央' : `${v < 0 ? '左' : '右'} ${fmt(Math.abs(v))}${unit}`;

interface Props {
  setup: Setup;
  onChange: (update: (s: Setup) => Setup) => void;
}

/** Stand position, direction and launch angle, each on a seek bar. */
export function AimControls({ setup, onChange }: Props) {
  const set = (key: keyof Setup) => (value: number) => onChange((s) => ({ ...s, [key]: value }));

  return (
    <View style={styles.panel}>
      <Row label="立ち位置" value={side(setup.x, 'm', (v) => v.toFixed(1))}>
        <SeekBar
          value={setup.x}
          min={-THROW.maxStandX}
          max={THROW.maxStandX}
          step={0.1}
          onChange={set('x')}
          width={BAR_WIDTH}
        />
      </Row>
      <Row label="方向" value={side(setup.yaw, '°', (v) => `${deg(v)}`)}>
        <SeekBar
          value={setup.yaw}
          min={-THROW.maxYaw}
          max={THROW.maxYaw}
          step={DEG}
          onChange={set('yaw')}
          width={BAR_WIDTH}
        />
      </Row>
      <Row
        label="射角"
        value={`${deg(setup.pitch)}°${setup.pitch < 8 * DEG ? '（低く転がす）' : setup.pitch > 28 * DEG ? '（山なり）' : ''}`}
      >
        <SeekBar
          value={setup.pitch}
          min={THROW.minPitch}
          max={THROW.maxPitch}
          step={DEG}
          onChange={set('pitch')}
          width={BAR_WIDTH}
        />
      </Row>
    </View>
  );
}

function Row({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {children}
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { color: '#fff', fontSize: 14, fontWeight: '700', width: 64 },
  value: { color: '#fff', fontSize: 12, width: 100 },
});
