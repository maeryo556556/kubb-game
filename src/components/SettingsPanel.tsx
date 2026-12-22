import { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Text } from './AppText';
import { DEFAULT_SETTINGS, VOLUME_STEPS, stepVolume } from '../audio/settings';
import { setSettings } from '../audio/sound';
import { useSettings } from '../audio/useGameAudio';
import { Pressable } from './TapPressable';
import { CPU_DIFFICULTIES, CpuDifficulty } from '../game/cpu';

interface Props {
  onClose: () => void;
}

/**
 * The settings opened by the ⚙ button (issue #126): a card each for the music and the effects, with a switch
 * and a volume slider (issue #139), and a switch each for the buzz in the hand and skipping the computer's
 * turns without being asked. Two columns, so the whole panel fits a landscape phone without scrolling. The
 * settings are saved as they change.
 */
export function SettingsPanel({ onClose }: Props) {
  const settings = useSettings();

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title}>設定</Text>
        <Pressable style={styles.close} onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="閉じる">
          <View style={[styles.closeBar, { transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.closeBar, { transform: [{ rotate: '-45deg' }] }]} />
        </Pressable>
      </View>
      <View style={styles.columns}>
        <View style={styles.column}>
          <SoundCard
            label="BGM"
            on={settings.musicOn}
            volume={settings.music}
            onToggle={() => setSettings({ ...settings, musicOn: !settings.musicOn })}
            onVolume={(music) => setSettings({ ...settings, music })}
          />
          <SoundCard
            label="SE"
            on={settings.effectsOn}
            volume={settings.effects}
            onToggle={() => setSettings({ ...settings, effectsOn: !settings.effectsOn })}
            onVolume={(effects) => setSettings({ ...settings, effects })}
          />
        </View>
        <View style={styles.column}>
          <ToggleCard
            label="振動"
            icon={<VibrateIcon on={settings.hapticsOn} />}
            on={settings.hapticsOn}
            onToggle={() => setSettings({ ...settings, hapticsOn: !settings.hapticsOn })}
          />
          <DifficultyCard
            value={settings.cpuDifficulty}
            onChange={(cpuDifficulty) => setSettings({ ...settings, cpuDifficulty })}
          />
          <ToggleCard
            label="CPU自動スキップ"
            icon={<SkipIcon on={settings.cpuAutoSkip} />}
            on={settings.cpuAutoSkip}
            onToggle={() => setSettings({ ...settings, cpuAutoSkip: !settings.cpuAutoSkip })}
          />
        </View>
      </View>
      <Pressable style={styles.reset} onPress={() => setSettings(DEFAULT_SETTINGS)} accessibilityRole="button">
        <Text style={styles.resetText}>初期設定にもどす</Text>
      </Pressable>
    </View>
  );
}

const ON = '#2fa86a';
const OFF = '#c3c9d0';
const INK = '#2b3440';
const GREY = '#a3abb5';

const DIFFICULTY_LABEL: Record<CpuDifficulty, string> = { weak: '弱い', normal: '普通', strong: '強い' };

/**
 * How strong the computer opponent is (issue #377): three choices with one, two and three bars, the chosen
 * one filled. Each choice is well over 44 px tall, so it is easy to hit.
 */
function DifficultyCard({ value, onChange }: { value: CpuDifficulty; onChange: (value: CpuDifficulty) => void }) {
  return (
    <View style={styles.difficultyCard}>
      <Text style={styles.label}>CPUの強さ</Text>
      <View style={styles.difficultyRow}>
        {CPU_DIFFICULTIES.map((d, i) => {
          const chosen = d === value;
          return (
            <Pressable
              key={d}
              style={[styles.difficultyChoice, chosen && styles.difficultyChosen]}
              onPress={() => onChange(d)}
              accessibilityRole="radio"
              aria-checked={chosen}
              accessibilityLabel={`CPUの強さ ${DIFFICULTY_LABEL[d]}`}
            >
              <Svg width={26} height={18} viewBox="0 0 26 18">
                {[0, 1, 2].map((bar) => (
                  <Rect
                    key={bar}
                    x={1 + bar * 9}
                    y={14 - bar * 5}
                    width={6}
                    height={4 + bar * 5}
                    rx={1.5}
                    fill={bar <= i ? (chosen ? '#fff' : INK) : chosen ? 'rgba(255,255,255,0.4)' : OFF}
                  />
                ))}
              </Svg>
              <Text style={[styles.difficultyText, chosen && styles.difficultyTextChosen]}>{DIFFICULTY_LABEL[d]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** One sound's card: its name, a speaker and an on/off switch, and below them its volume. Off greys it out. */
function SoundCard({
  label,
  on,
  volume,
  onToggle,
  onVolume,
}: {
  label: string;
  on: boolean;
  volume: number;
  onToggle: () => void;
  onVolume: (volume: number) => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={[styles.label, !on && styles.labelOff]}>{label}</Text>
        <Pressable
          style={styles.switchRow}
          onPress={onToggle}
          hitSlop={8}
          accessibilityRole="switch"
          aria-checked={on}
          accessibilityLabel={label}
        >
          <Speaker on={on} />
          <Switch on={on} />
        </Pressable>
      </View>
      <Slider label={label} value={volume} on={on} onChange={onVolume} />
    </View>
  );
}

/**
 * A switch-only card: its icon and name, and the switch. The whole card is the switch, well over 44 px tall,
 * so it is easy to hit. Off greys it out.
 */
function ToggleCard({ label, icon, on, onToggle }: { label: string; icon: React.ReactNode; on: boolean; onToggle: () => void }) {
  return (
    <Pressable
      style={styles.toggleCard}
      onPress={onToggle}
      accessibilityRole="switch"
      aria-checked={on}
      accessibilityLabel={label}
    >
      {icon}
      <Text style={[styles.label, styles.toggleLabel, !on && styles.labelOff]} numberOfLines={1}>
        {label}
      </Text>
      <Switch on={on} />
    </Pressable>
  );
}

/** The on/off switch itself, as every card draws it. */
function Switch({ on }: { on: boolean }) {
  return (
    <View style={[styles.switch, { backgroundColor: on ? ON : OFF }]}>
      <View style={[styles.switchThumb, on ? styles.switchThumbOn : styles.switchThumbOff]} />
    </View>
  );
}

/** A phone buzzing: a handset with waves either side, greyed and still when off. */
function VibrateIcon({ on }: { on: boolean }) {
  const color = on ? INK : GREY;
  return (
    <Svg width={28} height={24} viewBox="0 0 28 24">
      <Rect x={10} y={3} width={8} height={18} rx={2} fill="none" stroke={color} strokeWidth={2} />
      {on && (
        <>
          <Path d="M5 7v10M23 7v10" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M1.5 9v6M26.5 9v6" stroke={color} strokeWidth={2.4} strokeLinecap="round" opacity={0.55} />
        </>
      )}
    </Svg>
  );
}

/** The skip-to-next mark of the ⏭ button, for skipping the computer's turns by itself. */
function SkipIcon({ on }: { on: boolean }) {
  const color = on ? INK : GREY;
  return (
    <Svg width={28} height={24} viewBox="0 0 28 24">
      <Path d="M4 4l11 8-11 8zM19 4h4v16h-4z" fill={color} stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

/** A speaker drawn with views, so it looks the same whatever fonts the device has: sounding when on, crossed when off. */
function Speaker({ on }: { on: boolean }) {
  const color = on ? INK : GREY;
  return (
    <View style={styles.speaker}>
      <View style={[styles.speakerBody, { backgroundColor: color }]} />
      <View style={[styles.speakerCone, { borderRightColor: color }]} />
      {on ? (
        <>
          <View style={[styles.wave, styles.waveSmall, { borderRightColor: color }]} />
          <View style={[styles.wave, styles.waveLarge, { borderRightColor: color }]} />
        </>
      ) : (
        <View style={styles.cross}>
          <View style={[styles.crossBar, { backgroundColor: color, transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.crossBar, { backgroundColor: color, transform: [{ rotate: '-45deg' }] }]} />
        </View>
      )}
    </View>
  );
}

const TICKS = Array.from({ length: VOLUME_STEPS + 1 }, (_, i) => i);
const KNOB = 26;

/**
 * A volume from 0 to 1 in VOLUME_STEPS steps: drag the round knob, or tap along the track. The ticks under it
 * mark the steps; no number is shown.
 */
function Slider({ label, value, on, onChange }: { label: string; value: number; on: boolean; onChange: (value: number) => void }) {
  const [width, setWidth] = useState(0);
  // Where the drag started, on screen and along the track, so the knob follows the finger wherever it goes.
  const drag = useRef({ pageX: 0, x: 0 });
  const span = Math.max(1, width - KNOB);
  const set = (x: number) => {
    const next = stepVolume((x - KNOB / 2) / span);
    if (next !== value) onChange(next);
  };
  const grant = (e: GestureResponderEvent) => {
    drag.current = { pageX: e.nativeEvent.pageX, x: e.nativeEvent.locationX };
    set(drag.current.x);
  };
  const move = (e: GestureResponderEvent) => set(drag.current.x + e.nativeEvent.pageX - drag.current.pageX);
  const step = (by: number) => onChange(stepVolume(value + by / VOLUME_STEPS));

  return (
    <View
      style={styles.slider}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grant}
      onResponderMove={move}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${label}の音量`}
      aria-valuemin={0}
      aria-valuemax={VOLUME_STEPS}
      aria-valuenow={Math.round(value * VOLUME_STEPS)}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      {/* Nothing inside takes the touch, so every location is measured from the slider itself. */}
      <View style={styles.track} pointerEvents="none">
        <View style={[styles.trackFill, { width: value * span, backgroundColor: on ? ON : OFF }]} />
      </View>
      <View style={styles.ticks} pointerEvents="none">
        {TICKS.map((i) => (
          <View key={i} style={[styles.tick, (i === 0 || i === VOLUME_STEPS || i === VOLUME_STEPS / 2) && styles.tickMajor]} />
        ))}
      </View>
      <View
        pointerEvents="none"
        style={[styles.knob, { left: value * span, borderColor: on ? ON : OFF }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#eef1f5',
    borderRadius: 20,
    padding: 14,
    gap: 10,
    width: 600,
    maxWidth: '94%',
    boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 32 },
  title: { color: INK, fontSize: 20 },
  close: {
    position: 'absolute',
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#d9dee5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBar: { position: 'absolute', width: 14, height: 2.5, borderRadius: 1.25, backgroundColor: INK },

  columns: { flexDirection: 'row', gap: 12 },
  column: { flex: 1, gap: 10 },
  toggleCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
  },
  toggleLabel: { flex: 1 },
  difficultyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 8,
    boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
  },
  difficultyRow: { flexDirection: 'row', gap: 8 },
  difficultyChoice: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#d9dee5',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  difficultyChosen: { backgroundColor: ON, borderColor: ON },
  difficultyText: { color: INK, fontSize: 15 },
  difficultyTextChosen: { color: '#fff' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
    boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { color: INK, fontSize: 18 },
  labelOff: { color: GREY },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  switch: { width: 48, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center' },
  switchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff',
    boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
  },
  switchThumbOn: { alignSelf: 'flex-end' },
  switchThumbOff: { alignSelf: 'flex-start' },

  speaker: { width: 28, height: 22, flexDirection: 'row', alignItems: 'center' },
  speakerBody: { width: 6, height: 8, borderRadius: 1 },
  // A cone pointing right: a box whose only coloured side is its right border, made into a trapezoid.
  speakerCone: {
    width: 0,
    height: 16,
    borderRightWidth: 7,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  wave: { position: 'absolute', borderRightWidth: 2.5, borderColor: 'transparent', borderRadius: 999 },
  waveSmall: { left: 7, width: 12, height: 12, top: 5 },
  waveLarge: { left: 3, width: 20, height: 20, top: 1 },
  cross: { position: 'absolute', left: 17, top: 6, width: 10, height: 10, alignItems: 'center', justifyContent: 'center' },
  crossBar: { position: 'absolute', width: 11, height: 2.5, borderRadius: 1.25 },

  slider: { height: KNOB + 12, justifyContent: 'flex-start' },
  track: {
    position: 'absolute',
    left: KNOB / 2,
    right: KNOB / 2,
    top: KNOB / 2 - 3,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#e3e7ec',
    overflow: 'hidden',
  },
  trackFill: { height: '100%', borderRadius: 3 },
  ticks: {
    position: 'absolute',
    left: KNOB / 2 - 1,
    right: KNOB / 2 - 1,
    top: KNOB + 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  tick: { width: 2, height: 5, borderRadius: 1, backgroundColor: '#c8ced6' },
  tickMajor: { height: 9, backgroundColor: '#aab2bc' },
  knob: {
    position: 'absolute',
    top: 0,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    borderWidth: 3,
    backgroundColor: '#fff',
    boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
  },

  reset: {
    alignSelf: 'center',
    marginTop: 4,
    paddingHorizontal: 22,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#d9dee5',
  },
  resetText: { color: INK, fontSize: 15 },
});
