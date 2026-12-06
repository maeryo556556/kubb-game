import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { MatchState, Team, countIn } from '../game/rules';
import { THROW_KIND } from './ThrowKindBanner';

const WOOD = '#d9b77a';

/** One rod per baton of the turn; the ones already thrown are faded. */
export function BatonIcons({ left, total }: { left: number; total: number }) {
  return (
    <View style={styles.row}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.baton, i >= left && styles.spent]} />
      ))}
      <Text style={styles.count}>
        {left}/{total}
      </Text>
    </View>
  );
}

/** One block per kubb still to be thrown in. */
export function InkastIcons({ count, color }: { count: number; color: string }) {
  return (
    <View style={styles.row}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.kubb, { backgroundColor: color }]} />
      ))}
      <Text style={styles.count}>{count}</Text>
    </View>
  );
}

/** A small kubb in the inkast colour, marking the member who throws the kubbs in. */
export function InkastMark({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.inkastMark, style]} />;
}

/** The kubbs in one team's half: an outlined block per base kubb, a plain block per field kubb, then a faded block per kubb felled there this turn. */
export function KubbIcons({ rules, team, label, color }: { rules: MatchState; team: Team; label: string; color: string }) {
  const { base, field } = countIn(rules, team);
  const standing = base + field;
  const down = rules.down.filter((id) => rules.kubbs[id].half === team).length;
  return (
    <View style={styles.row}>
      <Text style={styles.half}>{label}</Text>
      {Array.from({ length: standing + down }, (_, i) => (
        <View
          key={i}
          style={[styles.kubb, { backgroundColor: color }, i < base && styles.base, i >= standing && styles.spent]}
        />
      ))}
      <Text style={styles.count}>{standing}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 18 },
  baton: { width: 5, height: 18, borderRadius: 2.5, backgroundColor: WOOD },
  kubb: { width: 9, height: 15, borderRadius: 2 },
  base: { borderWidth: 1.5, borderColor: '#fff' },
  spent: { opacity: 0.25 },
  inkastMark: {
    width: 8,
    height: 11,
    borderRadius: 1.5,
    borderWidth: 1,
    borderColor: '#fff',
    backgroundColor: THROW_KIND.inkast.color,
  },
  half: { color: 'rgba(255,255,255,0.72)', fontSize: 12, width: 44 },
  count: { color: '#fff', fontSize: 12, fontWeight: '700', marginLeft: 4, fontVariant: ['tabular-nums'] },
});
