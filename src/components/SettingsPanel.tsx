import { StyleSheet, Text, View } from 'react-native';

import { VOLUME_STEPS, stepVolume } from '../audio/settings';
import { setSoundSettings } from '../audio/sound';
import { useSoundSettings } from '../audio/useGameAudio';
import { Pressable } from './TapPressable';

interface Props {
  onClose: () => void;
}

/**
 * The settings opened by the ⚙ button (issue #126): the music and effects volumes and muting everything (issue #99).
 * The settings are saved as they change.
 */
export function SettingsPanel({ onClose }: Props) {
  const settings = useSoundSettings();
  const { muted } = settings;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>設定</Text>
      <Pressable
        style={[styles.toggle, muted && styles.toggleOff]}
        onPress={() => setSoundSettings({ ...settings, muted: !muted })}
        accessibilityRole="switch"
        accessibilityState={{ checked: !muted }}
        accessibilityLabel="サウンド"
      >
        <Text style={styles.toggleText}>{muted ? 'ミュート中（タップで音を出す）' : 'サウンド オン（タップでミュート）'}</Text>
      </Pressable>
      <Volume
        label="BGM"
        value={settings.music}
        dimmed={muted}
        onChange={(music) => setSoundSettings({ ...settings, music })}
      />
      <Volume
        label="効果音"
        value={settings.effects}
        dimmed={muted}
        onChange={(effects) => setSoundSettings({ ...settings, effects })}
      />
      <Pressable style={styles.close} onPress={onClose}>
        <Text style={styles.closeText}>閉じる</Text>
      </Pressable>
    </View>
  );
}

const STEPS = Array.from({ length: VOLUME_STEPS }, (_, i) => (i + 1) / VOLUME_STEPS);

/** A volume from 0 to 1: −/＋ step it, and tapping a bar sets it there. */
function Volume({
  label,
  value,
  dimmed,
  onChange,
}: {
  label: string;
  value: number;
  dimmed: boolean;
  onChange: (value: number) => void;
}) {
  const step = (by: number) => onChange(stepVolume(value + by / VOLUME_STEPS));
  return (
    <View style={[styles.volume, dimmed && styles.dimmed]}>
      <View style={styles.volumeHeader}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value === 0 ? 'オフ' : `${Math.round(value * 100)}%`}</Text>
      </View>
      <View style={styles.row}>
        <Pressable style={styles.stepButton} onPress={() => step(-1)} accessibilityLabel={`${label}を下げる`}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <View style={styles.bars}>
          {STEPS.map((level) => (
            <Pressable
              key={level}
              style={[styles.bar, { height: 8 + level * 18 }, level <= value + 1e-6 && styles.barOn]}
              onPress={() => onChange(level)}
              hitSlop={{ top: 10, bottom: 10 }}
              accessibilityLabel={`${label} ${Math.round(level * 100)}%`}
            />
          ))}
        </View>
        <Pressable style={styles.stepButton} onPress={() => step(1)} accessibilityLabel={`${label}を上げる`}>
          <Text style={styles.stepText}>＋</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.9)',
    borderRadius: 16,
    paddingHorizontal: 22,
    paddingVertical: 18,
    gap: 14,
    width: 320,
    maxWidth: '92%',
  },
  title: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'center' },
  toggle: { backgroundColor: '#2f9e5a', borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  toggleOff: { backgroundColor: '#7a7a7a' },
  toggleText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  volume: { gap: 6 },
  dimmed: { opacity: 0.45 },
  volumeHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: '#fff', fontSize: 15, fontWeight: '700' },
  value: { color: 'rgba(255,255,255,0.75)', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 28 },
  bar: { width: 14, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)' },
  barOn: { backgroundColor: '#e0a32f' },
  close: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  closeText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
