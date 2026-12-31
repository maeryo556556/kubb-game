import { StyleSheet, View } from 'react-native';

import type { CpuTurnSummary } from '../game/skipSummary';
import { Text } from './AppText';
import { CrownIcon } from './GameIcons';
import { Pressable } from './TapPressable';

/**
 * What the computer did on the turn that was skipped, in one short card: the kubbs it felled, the
 * king if it decided the match, a penalty kubb waiting to be placed, and what still stands in the
 * player's half. One tap anywhere on it goes on to the player's turn.
 */
export function SkipSummary({ summary, onClose }: { summary: CpuTurnSummary; onClose: () => void }) {
  return (
    <Pressable style={styles.card} onPress={onClose} accessibilityRole="button" accessibilityLabel="次へ" testID="skip-summary">
      <Text style={styles.title}>CPUのターン</Text>
      <View style={styles.lines}>
        <Text style={styles.line}>倒したクッブ {summary.felled}</Text>
        {summary.king !== null && (
          <View style={styles.kingRow}>
            <CrownIcon size={20} />
            <Text style={[styles.line, styles.king]}>
              {summary.king === 'win' ? 'キングを倒した' : 'キングに当たってファウル'}
            </Text>
          </View>
        )}
        {summary.limit && <Text style={styles.line}>ターン制限で決着</Text>}
        {summary.penaltyPlacement && <Text style={styles.line}>ペナルティクッブを置く番です</Text>}
      </View>
      <Text style={styles.line}>自陣クッブ残り {summary.standing}</Text>
      <Text style={styles.next}>タップで次へ ▶</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.9)',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 400,
    minHeight: 44,
  },
  title: { color: 'rgba(255,255,255,0.72)', fontSize: 13 },
  lines: { alignItems: 'center', gap: 2 },
  line: { color: '#fff', fontSize: 17 },
  king: { color: '#ffd54a' },
  kingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  next: { color: 'rgba(255,255,255,0.72)', fontSize: 12 },
});
