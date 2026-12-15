import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Pressable } from './TapPressable';

const STAR = 'M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z';
const GOLD = '#ffd54a';

interface Props {
  /** The squad being picked is full and is not the favorite yet: the star saves it. */
  canSave: boolean;
  /** The squad being picked is the favorite: the star is filled. */
  saved: boolean;
  /** There is a favorite to call back, and it is not what is picked. */
  canRecall: boolean;
  /** There is a favorite at all: without one there is nothing to call back, so no button for it. */
  hasFavorite: boolean;
  onSave: () => void;
  onRecall: () => void;
}

/**
 * The favorite team (issue #328), in two icons and no words: a star that saves the squad picked as the favorite, filled
 * once it is, and a star with an arrow down into the slots that picks the favorite again. The second is there only once
 * a favorite is saved.
 */
export function FavoriteButtons({ canSave, saved, canRecall, hasFavorite, onSave, onRecall }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.button, !canSave && !saved && styles.disabled]}
        onPress={onSave}
        disabled={!canSave}
        accessibilityRole="button"
        accessibilityLabel={saved ? 'お気に入りに保存済み' : 'お気に入りに保存'}
        accessibilityState={{ disabled: !canSave, checked: saved }}
        hitSlop={6}
        testID="favorite-save"
      >
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d={STAR} fill={saved ? GOLD : 'none'} stroke={GOLD} strokeWidth={1.8} strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {hasFavorite && (
        <Pressable
          style={[styles.button, !canRecall && styles.disabled]}
          onPress={onRecall}
          disabled={!canRecall}
          accessibilityRole="button"
          accessibilityLabel="お気に入りを呼び出す"
          accessibilityState={{ disabled: !canRecall }}
          hitSlop={6}
          testID="favorite-recall"
        >
          <Svg width={26} height={20} viewBox="0 0 31 24">
            <Path d={STAR} fill={GOLD} stroke={GOLD} strokeWidth={1.2} strokeLinejoin="round" />
            <Path d="M27 6v14M23 16l4 4 4-4" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', top: 8, left: 10, flexDirection: 'row', gap: 6 },
  button: {
    width: 38,
    height: 30,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
});
