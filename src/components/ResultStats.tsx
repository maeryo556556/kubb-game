// Each team's record over the match, on the result postcard like a postage stamp: kubbs felled, batons that
// hit out of batons thrown (and the rate), and the best single throw. Icons carry the meaning and the numbers
// are the record — the one place numbers are shown, after the match; the HUD during it keeps issue #309's
// icons-only count. Not a score: nothing here decided the match.

import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Team } from '../game/court';
import { MatchStats, TeamStats, hitRate } from '../game/matchStats';
import { Text } from './AppText';

const TEAMS: readonly Team[] = [0, 1];
const WOOD = '#d9b77a';
const MUTED = '#687887';
const INK = '#26323d';

export function ResultStats({
  stats,
  teamName,
  teamColor,
}: {
  stats: MatchStats;
  teamName: readonly [string, string];
  teamColor: readonly [string, string];
}) {
  return (
    <View style={styles.panel} testID="result-stats">
      <Text style={styles.caption}>試合記録</Text>
      <View style={styles.row}>
        <View style={styles.teamCell} />
        <Head icon={<FelledIcon />} label="倒したクッブ" />
        <Head icon={<TargetIcon />} label="命中" />
        <Head icon={<StarIcon />} label="ベスト" />
      </View>
      {TEAMS.map((team) => (
        <TeamRow key={team} stats={stats[team]} name={teamName[team]} color={teamColor[team]} />
      ))}
    </View>
  );
}

function Head({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.cell}>
      {icon}
      <Text style={styles.headLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function TeamRow({ stats, name, color }: { stats: TeamStats; name: string; color: string }) {
  const rate = Math.round(hitRate(stats) * 100);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${name} 倒したクッブ${stats.kubbsFelled}本、命中${stats.batonHits}/${stats.batonThrows}（${rate}%）、ベスト${stats.bestThrow}本`}
    >
      <View style={styles.teamCell}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={[styles.teamName, { color }]} numberOfLines={1}>
          {name}
        </Text>
      </View>
      <Text style={styles.value}>{stats.kubbsFelled}</Text>
      <Text style={styles.value}>
        {stats.batonHits}/{stats.batonThrows}
        <Text style={styles.rate}> {rate}%</Text>
      </Text>
      <Text style={styles.value}>{stats.bestThrow}</Text>
    </View>
  );
}

/** A kubb on its side, as the HUD draws one felled. */
function FelledIcon() {
  return <View style={styles.felled} />;
}

/** A target: the batons that hit. */
function TargetIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9} fill="none" stroke="#26323d" strokeWidth={2} />
      <Circle cx={12} cy={12} r={4.5} fill="none" stroke="#26323d" strokeWidth={2} />
      <Circle cx={12} cy={12} r={1.6} fill="#ffd54a" />
    </Svg>
  );
}

/** A star: the best single throw. */
function StarIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path
        d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"
        fill="#ffd54a"
        stroke="#ffd54a"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  panel: {
    // Beside the representatives on a wide card, under them on a narrow one.
    flexGrow: 1,
    flexBasis: 280,
    minWidth: 250,
    // A stamp on the postcard: cream paper, a dashed perforation edge.
    backgroundColor: '#fffdf4',
    borderRadius: 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#b9a888',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 4,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  teamCell: { flexDirection: 'row', alignItems: 'center', gap: 6, width: 92 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  teamName: { fontSize: 15 },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  headLabel: { color: MUTED, fontSize: 12 },
  felled: { width: 16, height: 9, borderRadius: 2, backgroundColor: WOOD },
  caption: { color: MUTED, fontSize: 11, letterSpacing: 2 },
  value: { flex: 1, color: INK, fontSize: 17, textAlign: 'center' },
  rate: { color: MUTED, fontSize: 13 },
});
