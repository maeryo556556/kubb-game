import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';

interface Props {
  color: string;
  /** Whose turn it is, e.g. 「あなた」. */
  team: string;
  /** Turns left before the limit, or null when the match has none. */
  turnsLeft: number | null;
  /** Online status marks. */
  status?: ReactNode;
  /** The thrower's chip. */
  chip?: ReactNode;
}

/**
 * The HUD's top row (issue #292): 「Xの番」 and 「残りNターン」 come first and never shrink or wrap, so nothing after them,
 * whoever is throwing, moves them.
 */
export function TurnHeader({ color, team, turnsLeft, status, chip }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.fixed} testID="turn-labels">
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.title} numberOfLines={1}>
          {team}の番
        </Text>
        {turnsLeft !== null && (
          <Text style={[styles.title, turnsLeft <= 3 && styles.lastTurns]} numberOfLines={1}>
            残り{turnsLeft}ターン
          </Text>
        )}
      </View>
      {status}
      {chip}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fixed: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  title: { color: '#fff', fontSize: 16, letterSpacing: 0.3 },
  lastTurns: { color: '#ffb020' },
});
