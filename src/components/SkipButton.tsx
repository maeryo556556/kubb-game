import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { THROW_KIND_BANNER_HEIGHT } from './ThrowKindBanner';
import { Pressable } from './TapPressable';

/** Diameter of the button, pixels. */
const SIZE = 52;

/**
 * ⏩ over the bottom right of the screen while the CPU throws (issue #330): one tap and the rest of its turn goes by at
 * once. An icon alone, as a video player's fast-forward: the player knows it without a word.
 */
export function SkipButton({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      style={[styles.button, { right: 16 + insets.right, bottom: 40 + THROW_KIND_BANNER_HEIGHT + 12 + insets.bottom }]}
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel="CPUのターンを早送り"
      testID="skip-cpu-turn"
    >
      <Svg width={28} height={22} viewBox="0 0 28 22">
        <Path d="M2 2l11 9-11 9zM15 2l11 9-11 9z" fill="#fff" stroke="#fff" strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Above the throw card at the foot of the screen (40 px up, THROW_KIND_BANNER_HEIGHT tall), at the thumb's corner.
  button: {
    position: 'absolute',
    right: 16,
    bottom: 40 + THROW_KIND_BANNER_HEIGHT + 12,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: 'rgba(16,22,30,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
