import { useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Text } from './AppText';
import { GROUND_IDS, GROUNDS, GroundId, STAGE_LIST, STAGES, StageId } from '../game/stages';
import { STAGE_PICTURES } from './stagePictures';
import { CountryFlag } from './CountryFlag';
import { Pressable } from './TapPressable';

interface Props {
  stage: StageId;
  /** Called on every pick; the scenery behind stays the backdrop, the pick shows on the cards. */
  onChange: (stage: StageId) => void;
  onDone: () => void;
  onBack: () => void;
}

/**
 * Picks where the match is played; each place has its own ground. The cards are travel postcards: a
 * white frame, the country's flag as a stamp, the place over its spaced roman name, and the ground as
 * one line over a watermark kanji and a bar in the ground's accent colour. How each ground plays in
 * full is read in one place, the list the 「地面について」 button opens (issue #154).
 */
export function StageSelect({ stage, onChange, onDone, onBack }: Props) {
  const [groundsOpen, setGroundsOpen] = useState(false);
  const { width, height } = useWindowDimensions();
  // Landscape (the iOS app): all four stages in one row, sized to the height, so nothing scrolls.
  const landscape = width > height;

  if (groundsOpen) return <GroundGuide current={STAGES[stage].ground} onClose={() => setGroundsOpen(false)} />;

  return (
    <View style={[styles.card, landscape && styles.cardLandscape]}>
      <Text style={styles.title}>ステージ選択</Text>
      <View style={styles.list}>
        {STAGE_LIST.map((s) => (
          <Pressable
            key={s.id}
            testID={`stage-${s.id}`}
            style={[styles.stage, landscape && styles.stageLandscape, s.id === stage && styles.selected]}
            onPress={() => onChange(s.id)}
          >
            <View style={styles.picture}>
              <Image source={STAGE_PICTURES[s.id]} style={styles.pictureImage} resizeMode="cover" />
              <View style={styles.stamp}>
                <CountryFlag country={s.country} height={16} />
              </View>
            </View>
            <View style={styles.body}>
              <Text
                style={[styles.watermark, { color: GROUNDS[s.ground].accent, opacity: s.ground === 'snow' ? 0.5 : 0.3 }]}
                pointerEvents="none"
              >
                {GROUNDS[s.ground].name}
              </Text>
              <Text style={styles.stageName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {s.place}
              </Text>
              <Text style={styles.roman} numberOfLines={1}>
                {s.roman} · {s.country.toUpperCase()}
              </Text>
              <Text style={styles.groundText} numberOfLines={1}>
                {GROUNDS[s.ground].name}の地面 — {GROUNDS[s.ground].tagline}
              </Text>
            </View>
            <View style={[styles.groundBar, { backgroundColor: GROUNDS[s.ground].accent }]} />
          </Pressable>
        ))}
      </View>
      <View style={[styles.row, landscape && styles.rowLandscape]}>
        <Pressable
          testID="ground-guide-open"
          style={styles.guideButton}
          onPress={() => setGroundsOpen(true)}
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          accessibilityRole="button"
        >
          <Text style={styles.guideButtonText}>地面について</Text>
        </Pressable>
        {landscape && <View style={styles.spacer} />}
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
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  return (
    <View testID="ground-guide" style={[styles.card, landscape && styles.cardLandscape]}>
      <Text style={styles.title}>地面について</Text>
      <View style={[styles.guideList, landscape && styles.guideListLandscape]}>
        {GROUND_IDS.map((id) => {
          const g = GROUNDS[id];
          return (
            <View key={id} testID={`ground-${id}`} style={[styles.guideItem, landscape && styles.guideItemLandscape, id === current && styles.selected]}>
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 640,
  },
  cardLandscape: { maxWidth: 920, paddingVertical: 12, gap: 8 },
  title: { color: '#fff', fontSize: 22 },
  list: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  /** A travel postcard: white frame around the picture, the writing below it. */
  stage: {
    flexBasis: '45%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
    overflow: 'hidden',
    backgroundColor: '#fffdf7',
    padding: 6,
    paddingBottom: 0,
  },
  /** The shots are 16:7: the scenery and the far end of the court. */
  picture: { alignSelf: 'stretch', aspectRatio: 16 / 7, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.15)', borderRadius: 4 },
  /** The country's flag as a postage stamp in the picture's corner. */
  stamp: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#fff',
    padding: 3,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(0,0,0,0.35)',
  },
  /** Sized by its frame: left alone, the web build draws a required image at its file's own size. */
  pictureImage: { width: '100%', height: '100%' },
  body: { paddingHorizontal: 4, paddingTop: 8, paddingBottom: 10 },
  /**
   * The place is the card's headline. The longest, 「ゴットランド・フォーレ島」 (12 full-width characters),
   * shrinks to fit a half-width card on a narrow phone instead of wrapping (issue #117).
   */
  stageName: { color: '#26313a', fontSize: 16, lineHeight: 21 },
  /** Spaced capitals under the place, like the caption on a postcard. */
  roman: { color: '#8a7f6a', fontSize: 9, letterSpacing: 2, marginTop: 2 },
  groundText: { color: '#5a4a38', fontSize: 11, marginTop: 6 },
  /** The ground's kanji, large and faint behind the writing. Snow's is steel blue at higher opacity:
   *  in its court colour it would be white on white and vanish. */
  watermark: { position: 'absolute', right: 0, bottom: -6, fontSize: 46, lineHeight: 52 },
  /** The ground's accent along the card's foot. */
  groundBar: { height: 6, marginHorizontal: -6 },
  swatch: { width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(0,0,0,0.25)' },
  stageLandscape: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
  selected: { borderColor: '#e0662f' },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  rowLandscape: { alignSelf: 'stretch' },
  spacer: { flex: 1 },
  guideButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  guideButtonText: { color: '#fff', fontSize: 13 },
  guideList: { alignSelf: 'stretch', gap: 8 },
  guideListLandscape: { flexDirection: 'row' },
  guideItemLandscape: { flex: 1 },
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
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16 },
});
