import { Pressable, StyleSheet, Text, View } from 'react-native';

import { THROW } from '../game/court';
import { SeekBar } from './SeekBar';

/** The part of the aim the player sets before pulling back to throw. */
export interface Setup {
  x: number;
  pitch: number;
}
export type SetupKey = keyof Setup;

const DEG = Math.PI / 180;
const BAR_WIDTH = 220;
const BUTTON = 64;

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

const GAUGES: Record<SetupKey, Gauge> = {
  x: {
    label: '立ち位置',
    min: -THROW.maxStandX,
    max: THROW.maxStandX,
    step: 0.1,
    format: (v) => side(v, 'm', (a) => a.toFixed(1)),
  },
  pitch: {
    label: '射角',
    min: THROW.minPitch,
    max: THROW.maxPitch,
    step: DEG,
    format: (v) => `${Math.round(v / DEG)}°`,
    note: (v) => (v < 8 * DEG ? '低く転がす' : v > 28 * DEG ? '山なり' : ''),
  },
};
const KEYS = Object.keys(GAUGES) as SetupKey[];

interface Props {
  setup: Setup;
  onChange: (update: (s: Setup) => Setup) => void;
  /** The gauge being adjusted, or null. */
  open: SetupKey | null;
  onToggle: (key: SetupKey) => void;
}

/**
 * Round buttons down the right edge, one per setting, showing its value. Pressing one opens its seek
 * bar beside it; pressing it again closes it.
 */
export function AimControls({ setup, onChange, open, onToggle }: Props) {
  return (
    <View style={styles.panel} pointerEvents="box-none">
      {KEYS.map((key) => {
        const gauge = GAUGES[key];
        const note = gauge.note?.(setup[key]);
        return (
          <View key={key} style={styles.row} pointerEvents="box-none">
            {key === open && (
              <View style={styles.gauge}>
                <SeekBar
                  value={setup[key]}
                  min={gauge.min}
                  max={gauge.max}
                  step={gauge.step}
                  onChange={(value) => onChange((s) => ({ ...s, [key]: value }))}
                  width={BAR_WIDTH}
                />
                {note ? <Text style={styles.note}>{note}</Text> : null}
              </View>
            )}
            <Pressable style={[styles.button, key === open && styles.active]} onPress={() => onToggle(key)}>
              <Text style={styles.label}>{gauge.label}</Text>
              <Text style={styles.value}>{gauge.format(setup[key])}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', right: 12, top: '42%', alignItems: 'flex-end', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gauge: { backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 12, paddingHorizontal: 10, alignItems: 'center' },
  note: { color: '#fff', fontSize: 12, marginBottom: 4 },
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
  active: { borderColor: '#e0662f', backgroundColor: 'rgba(224,102,47,0.6)' },
  label: { color: '#fff', fontSize: 10, fontWeight: '700' },
  value: { color: '#fff', fontSize: 12, fontWeight: '800' },
});
