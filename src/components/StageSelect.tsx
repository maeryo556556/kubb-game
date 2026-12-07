import { useState } from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { GROUND_IDS, GROUNDS, GroundId, STAGE_LIST, STAGES, StageId } from '../game/stages';
import { Pressable } from './TapPressable';

interface Props {
  stage: StageId;
  /** Called on every pick, so the scene behind can show it. */
  onChange: (stage: StageId) => void;
  onDone: () => void;
  onBack: () => void;
}

/**
 * Picks where the match is played; each place has its own ground. Issue #154: the cards name the ground
 * only; how each ground plays is read in one place, the list the 「地面について」 button opens.
 */
export function StageSelect({ stage, onChange, onDone, onBack }: Props) {
  const [groundsOpen, setGroundsOpen] = useState(false);

  if (groundsOpen) return <GroundGuide current={STAGES[stage].ground} onClose={() => setGroundsOpen(false)} />;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>ステージ選択</Text>
      <View style={styles.list}>
        {STAGE_LIST.map((s) => (
          <Pressable
            key={s.id}
            testID={`stage-${s.id}`}
            style={[styles.stage, { backgroundColor: s.sky }, s.id === stage && styles.selected]}
            onPress={() => onChange(s.id)}
          >
            <View style={styles.picture}>
              <Image source={PICTURES[s.id]} style={styles.pictureImage} resizeMode="cover" />
            </View>
            <View style={styles.body}>
              <Text style={styles.stageName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {s.place}
              </Text>
              <Text style={styles.country}>in {s.country}</Text>
              <View style={styles.groundRow}>
                <View style={[styles.swatch, { backgroundColor: GROUNDS[s.ground].colors.court }]} />
                <Text style={styles.groundText}>地面：{GROUNDS[s.ground].name}</Text>
              </View>
            </View>
          </Pressable>
        ))}
      </View>
      <Pressable testID="ground-guide-open" style={styles.guideButton} onPress={() => setGroundsOpen(true)} accessibilityRole="button">
        <Text style={styles.guideButtonText}>地面について</Text>
      </Pressable>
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

/** How each of the four grounds plays, side by side; the ground of the picked stage is marked. */
function GroundGuide({ current, onClose }: { current: GroundId; onClose: () => void }) {
  return (
    <View testID="ground-guide" style={styles.card}>
      <Text style={styles.title}>地面について</Text>
      <View style={styles.guideList}>
        {GROUND_IDS.map((id) => {
          const g = GROUNDS[id];
          return (
            <View key={id} testID={`ground-${id}`} style={[styles.guideItem, id === current && styles.selected]}>
              <View style={styles.guideHeader}>
                <View style={[styles.swatch, { backgroundColor: g.colors.court }]} />
                <Text style={styles.guideName}>{g.name}</Text>
              </View>
              <Text style={styles.guideFeel}>{g.feel}</Text>
            </View>
          );
        })}
      </View>
      <Pressable testID="ground-guide-close" style={styles.button} onPress={onClose} accessibilityRole="button">
        <Text style={styles.buttonText}>閉じる</Text>
      </Pressable>
    </View>
  );
}

/**
 * The scenery each stage is played in, as the game draws it: shot from the thrower's view by
 * `scripts/capture-stages.mjs`. Re-shoot them after changing a stage's scenery.
 */
const PICTURES: Record<StageId, ImageSourcePropType> = {
  tachikawa: require('../../assets/stages/tachikawa.jpg'),
  gotland: require('../../assets/stages/gotland.jpg'),
  snowfield: require('../../assets/stages/snowfield.jpg'),
  garden: require('../../assets/stages/garden.jpg'),
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    maxWidth: 480,
  },
  title: { color: '#fff', fontSize: 22 },
  list: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stage: {
    flexBasis: '45%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  /** The shots are 16:7: the scenery and the far end of the court. */
  picture: { alignSelf: 'stretch', aspectRatio: 16 / 7, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.15)' },
  /** Sized by its frame: left alone, the web build draws a required image at its file's own size. */
  pictureImage: { width: '100%', height: '100%' },
  body: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 10 },
  /**
   * Small enough that the longest place, 「ゴットランド・フォーレ島」 (12 full-width characters), stays on
   * one line in a half-width card on a 375px-wide phone (issue #117). Narrower phones shrink it to fit.
   */
  stageName: { color: '#1d2a33', fontSize: 11, lineHeight: 15 },
  country: { color: '#1d2a33', fontSize: 11 },
  groundRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  swatch: { width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(0,0,0,0.25)' },
  groundText: { color: '#1d2a33', fontSize: 11 },
  selected: { borderColor: '#e0662f' },
  row: { flexDirection: 'row', gap: 10 },
  guideButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  guideButtonText: { color: '#fff', fontSize: 13 },
  guideList: { alignSelf: 'stretch', gap: 8 },
  guideItem: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  guideHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  guideName: { color: '#fff', fontSize: 16 },
  guideFeel: { color: '#fff', fontSize: 13 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16 },
});
