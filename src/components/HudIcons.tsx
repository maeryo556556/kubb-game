import { memo, useEffect, useState } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { Text } from './AppText';
import { MatchState, Team, countIn } from '../game/rules';
import { THROW_KIND } from './ThrowKindBanner';

const WOOD = '#d9b77a';
const WOOD_DARK = '#a97e46';

// The icons take plain numbers and are memoised, so the HUD re-rendering as a throw settles redraws only the ones
// that change (issue #142). The icons are the count: no number beside them (issue #309); a screen reader reads it
// from the row's label.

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

/** A small kubb in the inkast colour, marking the member who throws the kubbs in. */
export function InkastMark({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.inkastMark, style]} />;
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

const BALANCE_WIDTH = 96;

/**
 * Who is ahead, at a glance (issue #235): a bar in both teams' colours, each team's share as wide as the kubbs its
 * opponent still has to fell, so the team ahead holds more of it, with a word naming that team. The split slides
 * when a throw changes it.
 */
export const AdvantageBar = memo(function AdvantageBar({
  left0,
  left1,
  color0,
  color1,
  label,
  labelColor,
}: {
  /** Kubbs team 0, then team 1, still has to fell before the king. */
  left0: number;
  left1: number;
  color0: string;
  color1: string;
  /** Names the team ahead, or says they are level. */
  label: string;
  labelColor: string;
}) {
  const total = left0 + left1;
  const share = total > 0 ? left1 / total : 0.5;
  const [split] = useState(() => new Animated.Value(share));
  useEffect(() => {
    const anim = Animated.timing(split, {
      toValue: share,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      // Width cannot run on the native driver.
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [split, share]);
  const width = split.interpolate({ inputRange: [0, 1], outputRange: [0, BALANCE_WIDTH] });
  return (
    <View style={styles.row} accessibilityLabel={label}>
      <View style={[styles.balance, { backgroundColor: color1 }]}>
        <Animated.View style={[styles.balanceFill, { width, backgroundColor: color0 }]} />
        <View style={styles.balanceMid} />
      </View>
      <Text style={[styles.lead, { color: labelColor }]}>{label}</Text>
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
  inkastMark: {
    width: 8,
    height: 11,
    borderRadius: 1.5,
    borderWidth: 1,
    borderColor: '#fff',
    backgroundColor: THROW_KIND.inkast.color,
  },
  balance: { width: BALANCE_WIDTH, height: 6, borderRadius: 3, overflow: 'hidden', marginLeft: 1 },
  balanceFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  // The even split, so a lead reads as how far the colours have pushed past it.
  balanceMid: {
    position: 'absolute',
    left: BALANCE_WIDTH / 2 - 0.5,
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  lead: { fontSize: 12, marginLeft: 6 },
  half: { color: 'rgba(255,255,255,0.72)', fontSize: 12, width: 44 },
});
