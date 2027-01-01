import { memo } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { Text } from './AppText';
import { WingedKubbIcon } from './GameIcons';
import { MatchState, Team, countIn } from '../game/rules';

const WOOD = '#d9b77a';
const WOOD_DARK = '#a97e46';

// The icons take plain numbers and are memoised, so the HUD re-rendering as a throw settles redraws only the ones
// that change (issue #142). The icons are the count: no number beside them (issue #309); a screen reader reads it
// from the row's label.

/** Batons the HUD shows as left: one in the air is already spent, though the rules count it when it settles. */
export function batonsLeftShown(left: number, inFlight: boolean): number {
  return Math.max(0, left - (inFlight ? 1 : 0));
}

/**
 * One kastpinne per baton of the turn, big enough to count at a glance: a wooden rod with a band in
 * the throwing team's colour near its tip. The ones already thrown are shorter, grey and faded, so
 * what is left reads by shape and brightness, not colour alone.
 */
export const BatonIcons = memo(function BatonIcons({
  left,
  total,
  color = WOOD_DARK,
}: {
  left: number;
  total: number;
  /** The throwing team's colour, for the band on each baton still to throw. */
  color?: string;
}) {
  return (
    <View style={[styles.row, styles.batonRow]} accessible accessibilityLabel={`カストピンナ 残り${left}本`}>
      {Array.from({ length: total }, (_, i) => {
        const spent = i >= left;
        return (
          <View key={i} testID={spent ? 'baton-spent' : 'baton-left'} style={[styles.baton, spent && styles.spent]}>
            <View style={[styles.batonBand, { backgroundColor: spent ? '#8a8a8a' : color }]} />
          </View>
        );
      })}
    </View>
  );
});

/** One block per kubb still to be thrown in. */
export const InkastIcons = memo(function InkastIcons({ count, color }: { count: number; color: string }) {
  return (
    <View style={[styles.row, styles.batonRow]} accessible accessibilityLabel={`インカスト 残り${count}個`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.kubb, { backgroundColor: color }]} />
      ))}
    </View>
  );
});

/** The winged kubb, marking the member who throws the kubbs in. */
export function InkastMark({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style} testID="inkast-mark">
      <WingedKubbIcon />
    </View>
  );
}

/** How many base and field kubbs stand in `team`'s half, and how many were felled there this turn. */
export function kubbsIn(rules: MatchState, team: Team): { base: number; field: number; down: number } {
  return { ...countIn(rules, team), down: rules.down.filter((id) => rules.kubbs[id].half === team).length };
}

/** A kubb's icon, pixels: upright while it stands, on its side once felled. */
export const KUBB_ICON = { standing: { width: 9, height: 15 }, lying: { width: 14, height: 8 } } as const;

/**
 * The kubbs in one team's half, as `kubbsIn` counts them, told apart by sight alone as on the court (issue #311): base
 * kubbs stand on a white line, their baseline; field kubbs stand apart from it, out in the field; kubbs felled this
 * turn lie on their side, faded. No number (issue #309); a screen reader reads the counts from the row's label.
 */
export const KubbIcons = memo(function KubbIcons({
  base,
  field,
  down,
  label,
  color,
}: ReturnType<typeof kubbsIn> & { label: string; color: string }) {
  const kubbs = (n: number, kind: 'base' | 'field' | 'down') =>
    Array.from({ length: n }, (_, i) => (
      <View key={i} testID={`kubb-${kind}`} style={[kind === 'down' ? styles.lying : styles.standing, { backgroundColor: color }]} />
    ));
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${label} ベース${base}・フィールド${field}${down > 0 ? `・倒れた${down}` : ''}`}
    >
      <Text style={styles.half}>{label}</Text>
      {base > 0 && (
        <View style={styles.onBaseline} testID="kubb-baseline">
          {kubbs(base, 'base')}
        </View>
      )}
      {field > 0 && <View style={styles.group}>{kubbs(field, 'field')}</View>}
      {down > 0 && <View style={[styles.group, styles.felled]}>{kubbs(down, 'down')}</View>}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 18 },
  batonRow: { gap: 5, minHeight: 24, paddingLeft: 14 },
  baton: {
    width: 8,
    height: 24,
    borderRadius: 4,
    backgroundColor: WOOD,
    borderWidth: 1,
    borderColor: WOOD_DARK,
    overflow: 'hidden',
  },
  batonBand: { height: 5, marginTop: 3 },
  kubb: { width: 9, height: 15, borderRadius: 2 },
  spent: { opacity: 0.3, height: 16, backgroundColor: '#9a9a9a', borderColor: '#777' },
  // Felled kubbs lie faded, but still plain to see on the HUD's dark panel.
  felled: { opacity: 0.4 },
  // A half's kubbs, by kind: each group stands on the row's foot, the base ones on their line, a gap between groups.
  group: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginLeft: 3, paddingBottom: 2, height: KUBB_ICON.standing.height + 2 },
  onBaseline: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: KUBB_ICON.standing.height + 2,
    paddingHorizontal: 1,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(255,255,255,0.9)',
  },
  standing: { ...KUBB_ICON.standing, borderRadius: 2 },
  lying: { ...KUBB_ICON.lying, borderRadius: 2 },
  half: { color: 'rgba(255,255,255,0.72)', fontSize: 12, width: 44 },
});
