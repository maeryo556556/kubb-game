import { Pressable, StyleSheet, Text } from 'react-native';

/** Diameter of the button; the touch area reaches further through hitSlop. */
export const HELP_BUTTON_SIZE = 36;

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
    width: HELP_BUTTON_SIZE,
    height: HELP_BUTTON_SIZE,
    borderRadius: HELP_BUTTON_SIZE / 2,
    backgroundColor: 'rgba(16,22,30,0.55)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { color: '#fff', fontSize: 18, fontWeight: '800' },
});
