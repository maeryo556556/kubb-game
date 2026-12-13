import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { Pressable } from './TapPressable';

/** Diameter of a button; the touch area reaches further through hitSlop. */
const SIZE = 40;

/** What a corner button shows: ？ 遊び方 opens the rules, ☰ the menu, ⚙ the settings (issues #126, #130). */
export type RoundIcon = 'help' | 'menu' | 'settings';

const LABEL: Record<RoundIcon, string> = { help: '遊び方', menu: 'メニュー', settings: '設定' };
// Same translucent dark panel as the HUD, so the corner buttons sit on the // same layer as the information instead of floating above it. Help keeps // its accent colour because it is the way into the rules. const COLOR: Record<RoundIcon, string> = {   help: 'rgba(31,111,235,0.85)',   menu: 'rgba(16,22,30,0.72)',   settings: 'rgba(16,22,30,0.72)', };

const COLOR: Record<RoundIcon, string> = { help: 'rgba(31,111,235,0.85)', menu: 'rgba(16,22,30,0.72)', settings: 'rgba(16,22,30,0.72)' };interface Props {
  icon: RoundIcon;
  onPress: () => void;
}

/**
 * A small round button in a corner of the screen; the help one is a pill that spells out what it opens. Memoised, so
 * the buttons stay as they are while the HUD re-renders through a throw (issue #142).
 */
export const RoundButton = memo(function RoundButton({ icon, onPress }: Props) {
  return (
    <Pressable
      style={[styles.button, icon === 'help' && styles.pill, { backgroundColor: COLOR[icon] }]}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={LABEL[icon]}
    >
      {icon === 'menu' ? (
        // Three bars drawn as views, so the ☰ looks the same whatever fonts the device has.
        <View style={styles.bars}>
          <View style={styles.bar} />
          <View style={styles.bar} />
          <View style={styles.bar} />
        </View>
      ) : icon === 'help' ? (
        <View style={styles.pillContent}>
          <Text style={styles.mark}>？</Text>
          <Text style={styles.pillText}>遊び方</Text>
        </View>
      ) : (
        // U+FE0E asks for the plain glyph rather than the emoji.
        <Text style={styles.gear}>⚙︎</Text>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    // Opaque, ringed and lifted so it stays legible over the sky, the scenery and the dimmed menu.
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: { width: 'auto', paddingLeft: 10, paddingRight: 14 },
  pillContent: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pillText: { color: '#fff', fontSize: 15 },
  mark: { color: '#fff', fontSize: 22 },
  // The ⚙ glyph sits small in its em box, so it is set larger to fill the button like the ☰ and the ？ (issue #141).
  // Its ink also sits 2px below the line box's middle, so it is drawn 2px higher to centre it in the ring (issue #155).
  gear: { color: '#fff', fontSize: 28, lineHeight: 32, transform: [{ translateY: -2 }] },
  bars: { gap: 4 },
  bar: { width: 20, height: 3, borderRadius: 1.5, backgroundColor: '#fff' },
});
