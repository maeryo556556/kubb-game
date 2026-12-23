import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { StatTag, ratingLines, statTags } from '../game/formation';
import { GroundId } from '../game/stages';
import { RATING_MAX, Range, Stats } from '../game/stats';

/** Range chips' colors: rose close in, blue far out, violet between (issue #163). */
const RANGE_TAG: Record<Range, { bg: string; fg: string }> = {
  short: { bg: '#c9415d', fg: '#fff' },
  allround: { bg: '#8a5cc9', fg: '#fff' },
  long: { bg: '#2f7bd0', fg: '#fff' },
};
/** Favorite-ground chips' colors, each after its ground; grey for none. */
const GROUND_TAG: Record<GroundId | 'none', { bg: string; fg: string }> = {
  grass: { bg: '#3f9a3a', fg: '#fff' },
  sand: { bg: '#e0c27a', fg: '#3b2a0a' },
  snow: { bg: '#e8f0f8', fg: '#2f5d8a' },
  soil: { bg: '#8c6440', fg: '#fff' },
  none: { bg: 'rgba(255,255,255,0.15)', fg: '#fff' },
};

function tagColors(tag: StatTag) {
  return tag.kind === 'range' ? RANGE_TAG[tag.range] : GROUND_TAG[tag.ground ?? 'none'];
}

/** Their range and their favorite ground as colored chips, under the bars and beside the radar alike. */
export function StatTags({ stats }: { stats: Stats }) {
  return (
    <View style={styles.tags}>
      {statTags(stats).map((tag) => {
        const { bg, fg } = tagColors(tag);
        return (
          <Text key={tag.kind} style={[styles.tag, { backgroundColor: bg, color: fg }]} numberOfLines={1}>
            {tag.label}
          </Text>
        );
      })}
    </View>
  );
}

/**
 * A character's six ratings, each as one unbroken bar filled to its value and ticked at every point, with no numbers
 * (issue #163); then their range and their favorite ground as colored chips. In a match (issue #225); the team
 * select shows the same ratings as a radar instead, and the exact values live in the parameter list.
 */
export function StatsBars({ name, stats, color }: { name: string; stats: Stats; color: string }) {
  return (
    <View style={styles.stats} accessibilityLabel={`${name}の能力値`}>
      {ratingLines(stats).map(({ key, name: rating, value }) => (
        <View key={key} style={styles.statRow} accessibilityLabel={`${rating} ${value}`}>
          <Text style={styles.statName}>{rating}</Text>
          <View style={styles.bar} testID={`bar-${key}`}>
            <View style={[styles.fill, { width: `${(value / RATING_MAX) * 100}%`, backgroundColor: color }]} />
            {Array.from({ length: RATING_MAX - 1 }, (_, n) => (
              <View key={n} style={[styles.tick, { left: `${((n + 1) / RATING_MAX) * 100}%` }]} />
            ))}
          </View>
        </View>
      ))}
      <StatTags stats={stats} />
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { gap: 3 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 11 },
  statName: { color: '#fff', fontSize: 10, lineHeight: 11, width: 74 },
  bar: { flex: 1, height: 8, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.15)' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 1, marginLeft: -0.5, backgroundColor: 'rgba(20,20,20,0.45)' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 2 },
  tag: {
    color: '#fff',
    fontSize: 10,
    lineHeight: 14,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
