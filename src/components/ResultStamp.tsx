// The stamp on the result postcard: a hanko-like circle pressed over the card's corner, saying how
// the match ended for this player — 勝利 in vermilion, 敗北 in indigo, 引分 in grey — turned a little,
// as a hand stamp lands. The title still names the winner; the stamp is the feeling, at a glance.

import { StyleSheet, View } from 'react-native';

import { Team } from '../game/court';
import { Text } from './AppText';

export interface Stamp {
  label: '勝利' | '敗北' | '引分';
  color: string;
}

/** How the match ended for `player`: the stamp's word and ink. */
export function resultStamp(winner: Team | null, player: Team): Stamp {
  if (winner === null) return { label: '引分', color: '#6b7a86' };
  return winner === player ? { label: '勝利', color: '#c73e2e' } : { label: '敗北', color: '#33526e' };
}

export function ResultStamp({ winner, player }: { winner: Team | null; player: Team }) {
  const stamp = resultStamp(winner, player);
  return (
    <View
      style={[styles.stamp, { borderColor: stamp.color }]}
      testID="result-stamp"
      accessible
      accessibilityLabel={stamp.label}
    >
      <View style={[styles.inner, { borderColor: stamp.color }]}>
        <Text style={[styles.word, { color: stamp.color }]}>{stamp.label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-12deg' }],
    opacity: 0.92,
  },
  inner: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  word: { fontSize: 26, letterSpacing: 2 },
});
