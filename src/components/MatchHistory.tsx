import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Text } from './AppText';
import { Pressable } from './TapPressable';
import {
  DIFFICULTY_LABEL,
  HISTORY_LIMIT,
  MATCH_KIND_LABEL,
  MatchRecord,
  tally,
} from '../game/matchHistory';
import { STAGES } from '../game/stages';

interface Props {
  history: readonly MatchRecord[];
  onClose: () => void;
}

const OUTCOME = {
  win: { mark: '勝', color: '#2f9e5a' },
  lose: { mark: '負', color: '#d64545' },
  draw: { mark: '分', color: '#8a94a0' },
} as const;

const BY_LABEL: Record<MatchRecord['by'], string> = {
  king: 'キング',
  foul: '反則',
  limit: 'ターン制限',
};

const when = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * The last matches, newest first, opened from 戦績 under the title menu's mode cards: each row is one
 * match — won or lost, the way it was played and where, the kubbs each side felled, and this player's
 * hit rate — so a run of matches can be looked back over without reading a report. The tally at the
 * head is over the matches kept, not all time.
 */
export function MatchHistory({ history, onClose }: Props) {
  const { height } = useWindowDimensions();
  const t = tally(history);
  return (
    <View style={[styles.panel, { maxHeight: height - 48 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>戦績</Text>
        {history.length > 0 && (
          <Text style={styles.tally}>
            直近{history.length}戦 {t.win}勝{t.lose}敗{t.draw > 0 ? `${t.draw}分` : ''}
          </Text>
        )}
        <Pressable style={styles.close} onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="閉じる">
          <View style={[styles.closeBar, { transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.closeBar, { transform: [{ rotate: '-45deg' }] }]} />
        </Pressable>
      </View>
      {history.length === 0 ? (
        <Text style={styles.empty}>まだ試合の記録がありません</Text>
      ) : (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {history.map((r, i) => (
            <View key={`${r.at}-${i}`} style={styles.row}>
              <View style={[styles.mark, { backgroundColor: OUTCOME[r.outcome].color }]}>
                <Text style={styles.markText}>{OUTCOME[r.outcome].mark}</Text>
              </View>
              <View style={styles.main}>
                <Text style={styles.line} numberOfLines={1}>
                  {MATCH_KIND_LABEL[r.kind]}
                  {r.difficulty ? `（${DIFFICULTY_LABEL[r.difficulty]}）` : ''}・{STAGES[r.stage].place}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {r.squads[0].join('・')} 対 {r.squads[1].join('・')}
                </Text>
              </View>
              <View style={styles.numbers}>
                <Text style={styles.score}>
                  {r.kubbs[0]} - {r.kubbs[1]}
                </Text>
                <Text style={styles.sub}>
                  {BY_LABEL[r.by]}・{r.turns}ターン・命中{r.throws > 0 ? Math.round((r.hits / r.throws) * 100) : 0}%
                </Text>
              </View>
              <Text style={styles.when}>{when(r.at)}</Text>
            </View>
          ))}
        </ScrollView>
      )}
      <Text style={styles.note}>直近{HISTORY_LIMIT}戦まで保存されます</Text>
    </View>
  );
}

const INK = '#26323d';
const MUTED = '#687887';

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#eef1f5',
    borderRadius: 20,
    padding: 14,
    gap: 10,
    width: 640,
    maxWidth: '94%',
    boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 32 },
  title: { color: INK, fontSize: 20 },
  tally: { color: MUTED, fontSize: 14 },
  close: {
    position: 'absolute',
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#d9dee5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBar: { position: 'absolute', width: 14, height: 2.5, borderRadius: 1.25, backgroundColor: INK },
  empty: { color: MUTED, fontSize: 15, textAlign: 'center', paddingVertical: 24 },
  list: { alignSelf: 'stretch' },
  listContent: { gap: 8 },
  row: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
  },
  mark: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#fff', fontSize: 16 },
  main: { flex: 1, minWidth: 0 },
  line: { color: INK, fontSize: 15 },
  sub: { color: MUTED, fontSize: 12, marginTop: 2 },
  numbers: { alignItems: 'flex-end' },
  score: { color: INK, fontSize: 17 },
  when: { color: MUTED, fontSize: 12, width: 64, textAlign: 'right' },
  note: { color: MUTED, fontSize: 12, textAlign: 'center' },
});
