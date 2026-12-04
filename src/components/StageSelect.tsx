import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GROUNDS, LOCATION_LIST, LOCATIONS, Stage } from '../game/stages';

interface Props {
  stage: Stage;
  /** Called on every pick, so the scene behind can show it. */
  onChange: (stage: Stage) => void;
  onDone: () => void;
  onBack: () => void;
}

/** Picks where the match is played and the ground the court is laid on. */
export function StageSelect({ stage, onChange, onDone, onBack }: Props) {
  const location = LOCATIONS[stage.location];
  const ground = GROUNDS[stage.ground];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>ステージ選択</Text>
      <View style={styles.list}>
        {LOCATION_LIST.map((l) => (
          <Pressable
            key={l.id}
            style={[styles.location, { backgroundColor: l.sky }, l.id === stage.location && styles.selected]}
            onPress={() => onChange({ location: l.id, ground: l.grounds[0] })}
          >
            <Text style={styles.locationName}>{l.name}</Text>
            <Text style={styles.locationText}>{l.description}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>地面</Text>
      <View style={styles.row}>
        {location.grounds.map((id) => (
          <Pressable
            key={id}
            style={[styles.ground, id === stage.ground && styles.selected]}
            onPress={() => onChange({ ...stage, ground: id })}
          >
            <View style={[styles.swatch, { backgroundColor: GROUNDS[id].colors.court }]} />
            <Text style={styles.groundText}>{GROUNDS[id].name}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.feel}>{ground.feel}</Text>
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    maxWidth: 360,
  },
  title: { color: '#fff', fontSize: 22, fontWeight: '900' },
  list: { alignSelf: 'stretch', gap: 8 },
  location: {
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  locationName: { color: '#1d2a33', fontSize: 18, fontWeight: '900' },
  locationText: { color: '#1d2a33', fontSize: 12, marginTop: 2 },
  selected: { borderColor: '#e0662f' },
  label: { color: '#fff', fontSize: 14, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10 },
  ground: {
    alignItems: 'center',
    gap: 4,
    width: 74,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  swatch: { width: 30, height: 30, borderRadius: 6 },
  groundText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  feel: { color: '#fff', fontSize: 13, textAlign: 'center' },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
