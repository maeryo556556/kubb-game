import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';

interface Props {
  color: string;
  /** Whose turn it is, e.g. 「あなた」. */
  team: string;
  /**
   * The team's mark shape: colour alone does not tell the teams apart for every eye, so one team is
   * a circle and the other a triangle, here and wherever the turn is marked.
   */
  shape?: 'circle' | 'triangle';
  /** Turns left before the limit, or null when the match has none. */
  turnsLeft: number | null;
  /** Online status marks. */
  status?: ReactNode;
  /** The thrower's chip. */
  chip?: ReactNode;
}

/**
 * The HUD's top row (issue #292): a band in the team's colour, its shape mark, then 「Xの番」 and the
 * turns left small beside it. The labels come first and never shrink or wrap, so nothing after them,
 * whoever is throwing, moves them.
 */
export function TurnHeader({ color, team, shape = 'circle', turnsLeft, status, chip }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.fixed} testID="turn-labels">
        <View style={[styles.band, { backgroundColor: color }]} testID="turn-band" />
        {shape === 'circle' ? (
          <View style={[styles.circle, { backgroundColor: color }]} testID="turn-mark-circle" />
        ) : (
          <View style={[styles.triangle, { borderBottomColor: color }]} testID="turn-mark-triangle" />
        )}
        <Text style={styles.title} numberOfLines={1}>
          {team}の番
        </Text>
        {turnsLeft !== null && (
          <Text style={[styles.turns, turnsLeft <= 3 && styles.lastTurns]} numberOfLines={1}>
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
  // The team colour as a band down the row's left edge, the same width whichever team it is.
  band: { width: 6, alignSelf: 'stretch', minHeight: 22, borderRadius: 3 },
  circle: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: '#fff' },
  triangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  title: { color: '#fff', fontSize: 16, letterSpacing: 0.3 },
  // The turn count rides small beside the turn itself; it only shouts in the last three turns.
  turns: { color: 'rgba(255,255,255,0.72)', fontSize: 12 },
  lastTurns: { color: '#ffb020', fontSize: 13 },
});
