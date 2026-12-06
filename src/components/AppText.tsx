import { Text as NativeText, StyleSheet, TextProps } from 'react-native';

/** The app's one typeface (issue #149). Yusei Magic ships a single Regular weight (OFL, assets/fonts/YuseiMagic-OFL.txt). */
export const FONT_FAMILY = 'YuseiMagic';

/** Passed to expo-font's `useFonts` before the first screen renders. */
export const FONTS = { [FONT_FAMILY]: require('../../assets/fonts/YuseiMagic-Regular.ttf') };

/**
 * `Text` in the app's typeface. The weight is pinned to normal: the font has no bold face, and asking for one gets a
 * synthetic bold on web and Android, so emphasis comes from size and colour instead.
 */
export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[style, styles.font]} />;
}

const styles = StyleSheet.create({
  font: { fontFamily: FONT_FAMILY, fontWeight: 'normal' },
});
