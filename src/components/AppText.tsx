import { StyleSheet, Text as NativeText, TextProps, TextStyle } from 'react-native';

/**
 * The app's one typeface: M PLUS Rounded 1c, Medium (500) for ordinary text and Bold (700) where a style asks
 * for a bold weight (OFL, assets/fonts/MPLUSRounded1c-OFL.txt). Each weight is registered under its own family
 * name, as expo-font loads one file per name and React Native does not pick a face by fontWeight alone.
 */
export const FONT_FAMILY = 'MPLUSRounded1c-Medium';
export const FONT_FAMILY_BOLD = 'MPLUSRounded1c-Bold';

/** Passed to expo-font's `useFonts` before the first screen renders. */
export const FONTS = {
  [FONT_FAMILY]: require('../../assets/fonts/MPLUSRounded1c-Medium.ttf'),
  [FONT_FAMILY_BOLD]: require('../../assets/fonts/MPLUSRounded1c-Bold.ttf'),
};

/** Whether a style's weight asks for the Bold face: 'bold', or a numeric weight of 600 or more. */
function wantsBold(style: TextProps['style']): boolean {
  const weight = (StyleSheet.flatten(style) as TextStyle | undefined)?.fontWeight;
  if (weight === 'bold') return true;
  const numeric = typeof weight === 'number' ? weight : Number(weight);
  return Number.isFinite(numeric) && numeric >= 600;
}

/**
 * `Text` in the app's typeface. The face follows the style's fontWeight (see wantsBold); the weight itself is
 * pinned to normal so no platform synthesises a bolder cut on top of the real Bold face.
 */
export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[style, wantsBold(style) ? styles.bold : styles.font]} />;
}

const styles = StyleSheet.create({
  font: { fontFamily: FONT_FAMILY, fontWeight: 'normal' },
  bold: { fontFamily: FONT_FAMILY_BOLD, fontWeight: 'normal' },
});
