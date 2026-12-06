import { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, Text, View } from 'react-native';

import { DEFAULT_SOUND_SETTINGS, VOLUME_STEPS, stepVolume } from '../audio/settings';
import { setSoundSettings } from '../audio/sound';
import { useSoundSettings } from '../audio/useGameAudio';
import { Pressable } from './TapPressable';

interface Props {
  onClose: () => void;
}

/**
 * The settings opened by the ⚙ button (issue #126). Issue #139: a card each for the music and the effects,
 * with a switch and a volume slider, read from the icons rather than from words. The settings are saved as
 * they change.
 */
export function SettingsPanel({ onClose }: Props) {
  const settings = useSoundSettings();

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title}>サウンド</Text>
        <Pressable style={styles.close} onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="閉じる">
          <View style={[styles.closeBar, { transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.closeBar, { transform: [{ rotate: '-45deg' }] }]} />
        </Pressable>
      </View>
      <SoundCard
        label="BGM"
        on={settings.musicOn}
        volume={settings.music}
        onToggle={() => setSoundSettings({ ...settings, musicOn: !settings.musicOn })}
        onVolume={(music) => setSoundSettings({ ...settings, music })}
      />
      <SoundCard
        label="SE"
        on={settings.effectsOn}
        volume={settings.effects}
        onToggle={() => setSoundSettings({ ...settings, effectsOn: !settings.effectsOn })}
        onVolume={(effects) => setSoundSettings({ ...settings, effects })}
      />
      <Pressable style={styles.reset} onPress={() => setSoundSettings(DEFAULT_SOUND_SETTINGS)} accessibilityRole="button">
        <Text style={styles.resetText}>初期設定にもどす</Text>
      </Pressable>
    </View>
  );
}

const ON = '#2fa86a';
const OFF = '#c3c9d0';
const INK = '#2b3440';
const GREY = '#a3abb5';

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
          <View style={[styles.switch, { backgroundColor: on ? ON : OFF }]}>
            <View style={[styles.switchThumb, on ? styles.switchThumbOn : styles.switchThumbOff]} />
          </View>
        </Pressable>
      </View>
      <Slider label={label} value={volume} on={on} onChange={onVolume} />
    </View>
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
    padding: 16,
    gap: 12,
    width: 340,
    maxWidth: '92%',
    boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 32 },
  title: { color: INK, fontSize: 20, fontWeight: '900' },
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
  label: { color: INK, fontSize: 18, fontWeight: '900' },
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
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#d9dee5',
  },
  resetText: { color: INK, fontSize: 15, fontWeight: '800' },
});
