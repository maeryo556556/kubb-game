import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { rankCharacters, type RankingKey } from '../game/ranking';
import { RATING_KEYS, RATING_NAME } from '../game/stats';
import { Text } from './AppText';
import { CharacterIcon } from './CharacterIcon';
import { Pressable } from './TapPressable';

const TABS: { key: RankingKey; label: string }[] = [
  { key: 'total', label: '合計' },
  ...RATING_KEYS.map((key) => ({ key, label: RATING_NAME[key] })),
];

/** パラメータランキング（issue #269）。編成画面の上に出るモーダルで、閉じても選択状態はそのまま。 */
export function StatRanking({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<RankingKey>('total');
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const ranked = rankCharacters(tab);
  const max = ranked[0]?.value ?? 1;
  // An in-tree overlay, not RN's Modal: the app is landscape-only, and iOS crashes presenting a modal whose
  // supported orientations (portrait by default) do not intersect the app's.
  if (!visible) return null;
  return (
      <View style={styles.backdrop}>
        <View style={[styles.panel, landscape && styles.panelLandscape]}>
          <View style={styles.header}>
            <Text style={styles.title}>性能ランキング</Text>
            <Pressable onPress={onClose} style={styles.close} hitSlop={10} accessibilityRole="button" accessibilityLabel="閉じる">
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>
          <View style={styles.tabs}>
            {TABS.map(({ key, label }) => (
              <Pressable
                key={key}
                onPress={() => setTab(key)}
                style={[styles.tab, key === tab && styles.tabActive]}
                hitSlop={{ top: 10, bottom: 10, left: 3, right: 3 }}
                accessibilityRole="button"
                accessibilityState={{ selected: key === tab }}
              >
                <Text style={[styles.tabText, key === tab && styles.tabTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {/* Every character on one screen, no scrolling: three columns across in landscape, two in portrait. */}
          <View style={styles.list}>
            {ranked.map(({ character, value, rank }) => (
              <View key={character.id} style={[styles.row, landscape ? styles.rowLandscape : styles.rowPortrait]}>
                <Text style={styles.rank}>{rank}</Text>
                <CharacterIcon id={character.id} size={landscape ? 28 : 32} />
                <Text style={[styles.name, landscape && styles.nameLandscape]} numberOfLines={1}>
                  {character.name}
                </Text>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { width: `${(value / max) * 100}%` }]} />
                </View>
                <Text style={styles.value}>{value}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  panel: { width: '100%', maxWidth: 640, maxHeight: '96%', backgroundColor: '#22303c', borderRadius: 16, padding: 14 },
  panelLandscape: { maxWidth: 920, padding: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#fff', fontSize: 18 },
  close: { paddingHorizontal: 10, paddingVertical: 4 },
  closeText: { color: '#fff', fontSize: 18 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 },
  tab: { borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', paddingHorizontal: 10, paddingVertical: 4 },
  tabActive: { backgroundColor: '#f5c542', borderColor: '#f5c542' },
  tabText: { color: '#dfe9f2', fontSize: 13 },
  tabTextActive: { color: '#22303c' },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3 },
  rowLandscape: { flexBasis: '32%', flexGrow: 1 },
  rowPortrait: { flexBasis: '48%', flexGrow: 1 },
  rank: { color: '#f5c542', fontSize: 15, width: 24, textAlign: 'right' },
  name: { color: '#fff', fontSize: 13, width: 78 },
  nameLandscape: { width: 72, fontSize: 12 },
  barTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 4, backgroundColor: '#7ec8e3' },
  value: { color: '#fff', fontSize: 15, width: 32, textAlign: 'right' },
});
