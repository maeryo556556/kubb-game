import { StyleSheet, Text, View } from 'react-native';

import { CHARACTERS, Squad } from '../game/characters';
import { MatchState, Team, countIn } from '../game/rules';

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

/** The team in throwing order, with the member who throws now ringed and raised. */
export function SquadIcons({ squad, current, color }: { squad: Squad; current: number; color: string }) {
  return (
    <View style={styles.row}>
      {squad.map((id, i) => {
        const c = CHARACTERS[id].colors;
        return (
          <View
            key={i}
            style={[
              styles.member,
              { backgroundColor: c.body, borderColor: c.headwear },
              i === current && [styles.current, { outlineColor: color }],
            ]}
          />
        );
      })}
    </View>
  );
}

/**
 * The kubbs in one team's half: a block per standing kubb (field kubbs ringed in white), then a
 * faded block per kubb felled there this turn.
 */
export function KubbIcons({ rules, team, label, color }: { rules: MatchState; team: Team; label: string; color: string }) {
  const { base, field } = countIn(rules, team);
  const down = rules.down.filter((id) => rules.kubbs[id].half === team).length;
  const blocks = [
    ...Array<'field'>(field).fill('field'),
    ...Array<'base'>(base).fill('base'),
    ...Array<'down'>(down).fill('down'),
  ];
  return (
    <View style={styles.row}>
      <Text style={styles.half}>{label}</Text>
      {blocks.map((kind, i) => (
        <View
          key={i}
          style={[styles.kubb, { backgroundColor: color }, kind === 'field' && styles.field, kind === 'down' && styles.spent]}
        />
      ))}
      <Text style={styles.count}>{base + field}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4, minHeight: 18 },
  baton: { width: 5, height: 18, borderRadius: 2.5, backgroundColor: WOOD },
  kubb: { width: 9, height: 15, borderRadius: 2 },
  field: { borderWidth: 1.5, borderColor: '#fff' },
  spent: { opacity: 0.25 },
  member: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, opacity: 0.6 },
  current: { width: 20, height: 20, borderRadius: 10, opacity: 1, outlineWidth: 2, outlineStyle: 'solid' },
  half: { color: '#fff', fontSize: 12, width: 44 },
  count: { color: '#fff', fontSize: 12, fontWeight: '700', marginLeft: 4 },
});
