import { StyleSheet, Text, View } from 'react-native';

import { GROUNDS, STAGE_LIST, STAGES, StageId } from '../game/stages';
import { Pressable } from './TapPressable';

interface Props {
  stage: StageId;
  /** Called on every pick, so the scene behind can show it. */
  onChange: (stage: StageId) => void;
  onDone: () => void;
  onBack: () => void;
}

/** Picks where the match is played; each place has its own ground. */
export function StageSelect({ stage, onChange, onDone, onBack }: Props) {
  const ground = GROUNDS[STAGES[stage].ground];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>ステージ選択</Text>
      <View style={styles.list}>
        {STAGE_LIST.map((s) => (
          <Pressable
            key={s.id}
            style={[styles.stage, { backgroundColor: s.sky }, s.id === stage && styles.selected]}
            onPress={() => onChange(s.id)}
          >
            <PlaceName place={s.place} />
            <Text style={styles.country}>（{s.country}）</Text>
            <View style={styles.groundRow}>
              <View style={[styles.swatch, { backgroundColor: GROUNDS[s.ground].colors.court }]} />
              <Text style={styles.groundText}>地面：{GROUNDS[s.ground].name}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      <Text style={styles.feel}>
        {ground.name}：{ground.feel}
      </Text>
      <View style={styles.row}>
        <Pressable style={styles.button} onPress={onBack}>
          <Text style={styles.buttonText}>戻る</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.primary]} onPress={onDone}>
          <Text style={styles.buttonText}>決定</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Breaks a long place name only at its 「・」, never in the middle of a word. */
function PlaceName({ place }: { place: string }) {
  const parts = place.split('・');
  return (
    <View style={styles.placeName}>
      {parts.map((part, i) => (
        <Text key={i} style={styles.stageName}>
          {i < parts.length - 1 ? `${part}・` : part}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    maxWidth: 480,
  },
  title: { color: '#fff', fontSize: 22, fontWeight: '900' },
  list: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stage: {
    flexBasis: '45%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  placeName: { flexDirection: 'row', flexWrap: 'wrap' },
  stageName: { color: '#1d2a33', fontSize: 18, fontWeight: '900' },
  country: { color: '#1d2a33', fontSize: 13, fontWeight: '700' },
  groundRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  swatch: { width: 16, height: 16, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(0,0,0,0.25)' },
  groundText: { color: '#1d2a33', fontSize: 13, fontWeight: '700' },
  selected: { borderColor: '#e0662f' },
  row: { flexDirection: 'row', gap: 10 },
  feel: { color: '#fff', fontSize: 13, textAlign: 'center' },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
