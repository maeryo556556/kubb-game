import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { Pressable } from './TapPressable';

interface Props {
  /** The one short question, e.g. 「CPUのターンをスキップ？」. */
  title: string;
  /** The confirming button's words, e.g. 「スキップ」. */
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * One question, two buttons, nothing else to read: asked while the game stands still behind it
 * (skipping the computer's turn, throwing a kept match away for a new game), so a tap that would
 * change the match for good is never a single stray tap.
 */
export function ConfirmDialog({ title, confirm, onConfirm, onCancel }: Props) {
  return (
    <View style={styles.card} testID="confirm-dialog">
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      <View style={styles.row}>
        <Pressable style={styles.button} onPress={onCancel} accessibilityRole="button" testID="confirm-no">
          <Text style={styles.buttonText}>やめる</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.primary]} onPress={onConfirm} accessibilityRole="button" testID="confirm-yes">
          <Text style={styles.buttonText}>{confirm}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.9)',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 14,
    width: '100%',
    maxWidth: 440,
  },
  title: { color: '#fff', fontSize: 18, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  button: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 10,
    minHeight: 48,
    justifyContent: 'center',
  },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16 },
});
