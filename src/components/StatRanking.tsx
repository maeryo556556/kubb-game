// The parameter list over the team select: every character sorted by the parameter on the tab,
// highest first, the value itself at the end of the row. No ranks — this is where exact values are
// compared, while the select's radar shows the shape. Members already picked are ringed in the team
// colour with their throwing order, so the list reads against the squad being built. Closing it
// leaves the picks as they were.

import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { CharacterId, Squad } from '../game/characters';
import { PARAMETER_KEYS, ParameterKey, sortByParameter } from '../game/ranking';
import { RATING_MAX, RATING_NAME } from '../game/stats';
import { Text } from './AppText';
import { CharacterIcon } from './CharacterIcon';
import { Pressable } from './TapPressable';

const TABS: { key: ParameterKey; label: string }[] = PARAMETER_KEYS.map((key) => ({
  key,
  label: key === 'total' ? '合計' : RATING_NAME[key],
}));

export function StatList({
  visible,
  onClose,
  picked = [],
  color = '#f5c542',
}: {
  visible: boolean;
  onClose: () => void;
  /** The squad picked so far, in throwing order: its members are marked in the list. */
  picked?: Squad;
  color?: string;
}) {
  const [tab, setTab] = useState<ParameterKey>('accuracy');
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const sorted = sortByParameter(tab);
  const max = tab === 'total' ? sorted[0]?.value ?? 1 : RATING_MAX;
  // An in-tree overlay, not RN's Modal: the app is landscape-only, and iOS crashes presenting a modal whose
  // supported orientations (portrait by default) do not intersect the app's.
  if (!visible) return null;
  return (
    <View style={styles.backdrop}>
      <View style={[styles.panel, landscape && styles.panelLandscape]} testID="stat-list">
        <View style={styles.header}>
          <Text style={styles.title}>能力値一覧</Text>
          <Pressable
            onPress={onClose}
            style={styles.close}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="閉じる"
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>
        <View style={styles.tabs}>
          {TABS.map(({ key, label }) => (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              style={[styles.tab, key === tab && styles.tabActive]}
              hitSlop={{ top: 8, bottom: 8, left: 3, right: 3 }}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: key === tab }}
              testID={`stat-tab-${key}`}
            >
              <Text style={[styles.tabText, key === tab && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {/* Every character on one screen, no scrolling: three columns across in landscape, two in portrait.
            Column-major would need the rows dealt by hand; row-major keeps the sorted order reading across. */}
        <View style={styles.list}>
          {sorted.map(({ character, value }) => {
            const at = picked.indexOf(character.id as CharacterId);
            return (
              <View
                key={character.id}
                style={[
                  styles.row,
                  landscape ? styles.rowLandscape : styles.rowPortrait,
                  at >= 0 && { borderColor: color, backgroundColor: 'rgba(255,255,255,0.1)' },
                ]}
                accessible
                accessibilityLabel={`${character.name} ${value}${at >= 0 ? ` 選択中 ${at + 1}番目` : ''}`}
                testID={`stat-row-${character.id}`}
              >
                <CharacterIcon
                  id={character.id}
                  size={landscape ? 28 : 32}
                  ring={at >= 0 ? { color, width: 2 } : undefined}
                />
                <Text style={[styles.name, landscape && styles.nameLandscape]} numberOfLines={1}>
                  {character.name}
                </Text>
                {at >= 0 && (
                  <Text style={[styles.order, { backgroundColor: color }]}>{at + 1}</Text>
                )}
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { width: `${(value / max) * 100}%` }]} />
                </View>
                <Text style={styles.value}>{value}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  panel: { width: '100%', maxWidth: 640, maxHeight: '96%', backgroundColor: '#22303c', borderRadius: 16, padding: 14 },
  panelLandscape: { maxWidth: 920, padding: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: '#fff', fontSize: 18 },
  close: { paddingHorizontal: 10, paddingVertical: 4, marginLeft: 'auto' },
  closeText: { color: '#fff', fontSize: 18 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 },
  tab: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 32,
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: '#f5c542', borderColor: '#f5c542' },
  tabText: { color: '#dfe9f2', fontSize: 13 },
  tabTextActive: { color: '#22303c' },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 3,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  rowLandscape: { flexBasis: '32%', flexGrow: 1 },
  rowPortrait: { flexBasis: '48%', flexGrow: 1 },
  name: { color: '#fff', fontSize: 13, width: 78 },
  nameLandscape: { width: 72, fontSize: 12 },
  order: {
    color: '#fff',
    fontSize: 11,
    width: 18,
    height: 18,
    lineHeight: 18,
    borderRadius: 9,
    overflow: 'hidden',
    textAlign: 'center',
  },
  barTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 4, backgroundColor: '#7ec8e3' },
  value: { color: '#fff', fontSize: 16, width: 32, textAlign: 'right' },
});
