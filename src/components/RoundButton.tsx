import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { Pressable } from './TapPressable';

/** Diameter of a button; the touch area reaches further through hitSlop. */
const SIZE = 40;

/** What a corner button shows: ？ 遊び方 opens the rules, ☰ the menu, ⚙ the settings (issues #126, #130). */
export type RoundIcon = 'help' | 'menu' | 'settings';

const LABEL: Record<RoundIcon, string> = { help: '遊び方', menu: 'メニュー', settings: '設定' };
// The same dark panel as the selection cards (stage, character, setup), with no ring or shadow, so
// the corner buttons sit on the same layer as the cards instead of floating above them. The fill is
// opaque, not the cards' 0.85: the cards lie on the dimmed layer over the scenery while the corner
// buttons lie above that dimming, so a translucent fill let the bright scenery through and the
// buttons read as a layer nearer than the card. Help keeps its accent colour because it is the way
// into the rules.
const COLOR: Record<RoundIcon, string> = {
  help: 'rgb(31,111,235)',
  menu: 'rgb(20,20,20)',
  settings: 'rgb(20,20,20)',
};

interface Props {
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
    // No ring and no shadow: the flat panel matches the cards' layer (see COLOR above). The dark
    // 0.85 background alone keeps the white glyph legible over the sky and the scenery.
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: { width: 'auto', paddingLeft: 10, paddingRight: 14 },
  pillContent: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pillText: { color: '#fff', fontSize: 15 },
  mark: { color: '#fff', fontSize: 22 },
  // The ⚙ glyph sits small in its em box, so it is set larger to fill the button like the ☰ and the ？ (issue #141).
  // Its ink also sits 2px below the line box's middle, so it is drawn 2px higher to centre it in the button (issue #155).
  gear: { color: '#fff', fontSize: 28, lineHeight: 32, transform: [{ translateY: -2 }] },
  bars: { gap: 4 },
  bar: { width: 20, height: 3, borderRadius: 1.5, backgroundColor: '#fff' },
});
