import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { rankCharacters, type RankingKey } from '../game/ranking';
import { RATING_KEYS, RATING_NAME } from '../game/stats';
import { Text } from './AppText';
import { CharacterIcon } from './CharacterIcon';

const TABS: { key: RankingKey; label: string }[] = [
  { key: 'total', label: '合計' },
  ...RATING_KEYS.map((key) => ({ key, label: RATING_NAME[key] })),
];

/** パラメータランキング（issue #269）。編成画面の上に出るモーダルで、閉じても選択状態はそのまま。 */
export function StatRanking({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<RankingKey>('total');
  const ranked = rankCharacters(tab);
  const max = ranked[0]?.value ?? 1;
  // An in-tree overlay, not RN's Modal: the app is landscape-only, and iOS crashes presenting a modal whose
  // supported orientations (portrait by default) do not intersect the app's.
  if (!visible) return null;
  return (
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <View style={styles.header}>
            <Text style={styles.title}>性能ランキング</Text>
            <Pressable onPress={onClose} style={styles.close} accessibilityLabel="閉じる">
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>
          <View style={styles.tabs}>
            {TABS.map(({ key, label }) => (
              <Pressable key={key} onPress={() => setTab(key)} style={[styles.tab, key === tab && styles.tabActive]}>
                <Text style={[styles.tabText, key === tab && styles.tabTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView style={styles.list}>
            {ranked.map(({ character, value, rank }) => (
              <View key={character.id} style={styles.row}>
                <Text style={styles.rank}>{rank}</Text>
                <CharacterIcon id={character.id} size={40} />
                <Text style={styles.name}>{character.name}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { width: `${(value / max) * 100}%` }]} />
                </View>
                <Text style={styles.value}>{value}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  panel: { width: '100%', maxWidth: 420, maxHeight: '92%', backgroundColor: '#22303c', borderRadius: 16, padding: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#fff', fontSize: 18 },
  close: { paddingHorizontal: 10, paddingVertical: 4 },
  closeText: { color: '#fff', fontSize: 18 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 },
  tab: { borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', paddingHorizontal: 10, paddingVertical: 4 },
  tabActive: { backgroundColor: '#f5c542', borderColor: '#f5c542' },
  tabText: { color: '#dfe9f2', fontSize: 13 },
  tabTextActive: { color: '#22303c' },
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  rank: { color: '#f5c542', fontSize: 15, width: 24, textAlign: 'right' },
  name: { color: '#fff', fontSize: 14, width: 86 },
  barTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 4, backgroundColor: '#7ec8e3' },
  value: { color: '#fff', fontSize: 15, width: 32, textAlign: 'right' },
});
