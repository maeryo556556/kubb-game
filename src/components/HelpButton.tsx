import { StyleSheet, Text } from 'react-native';

import { Pressable } from './TapPressable';

/** Diameter of the button; the touch area reaches further through hitSlop. */
const SIZE = 40;

interface Props {
  onPress: () => void;
}

/** A small round 「？」 in a corner of the screen that opens the rules. */
export function HelpButton({ onPress }: Props) {
  return (
    <Pressable
      style={styles.button}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="ルールを学ぶ"
    >
      <Text style={styles.mark}>？</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    // Opaque, ringed and lifted so it stays legible over the sky, the scenery and the dimmed menu.
    backgroundColor: '#1f6feb',
    borderWidth: 2,
    borderColor: '#fff',
    boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { color: '#fff', fontSize: 20, fontWeight: '800' },
});
