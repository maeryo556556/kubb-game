import { Image, ImageSourcePropType, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Text } from './AppText';
import { ResumeButton } from './ResumeButton';
import { Pressable } from './TapPressable';

interface Props {
  /** Picks up the match left for the title menu (issue #332); null while none is kept. */
  onResume: (() => void) | null;
  onQuick: () => void;
  onCpu: () => void;
  onOnline: () => void;
  /** Opens the last matches; a quiet line under the cards, not a fourth way to start. */
  onHistory: () => void;
}

/**
 * How tall a mode card may be in landscape: what the window height leaves after everything else on the
 * title screen — the layer's padding, the card's own padding, the Kubb title, the gaps, the 戦績 line,
 * and the resume button while a match is kept. Sizing to that, instead of a floor the kept match then
 * overflows, keeps the whole menu on one screen and the illustrations unclipped.
 */
export function titleCardHeight(windowHeight: number, hasResume: boolean, verticalInsets = 0): number {
  const chrome = 24 + verticalInsets + 40 + 38 + 24 + 32 + 8 + (hasResume ? 62 : 0);
  return Math.max(132, Math.min(272, windowHeight - chrome));
}

interface Mode {
  title: string;
  sub: string;
  color: string;
  picture: ImageSourcePropType;
  onPress: () => void;
}

/**
 * The ways to start a game on the title menu: against the computer, quickly or set up, or online. Two people passing
 * one device is gone (issue #333): a match is against the computer or another device.
 *
 * The three modes are cards in one row, each with its own scene illustration over a coloured band carrying the
 * mode's name large and one short line under it: the picture says what the mode is, so no explanation is read.
 * Sized to the window height in landscape (the iOS app), so the whole menu fits one screen without scrolling,
 * shorter while the resume button is above the cards.
 */
export function TitleMenu({ onResume, onQuick, onCpu, onOnline, onHistory }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const landscape = width > height;
  const cardHeight = landscape ? titleCardHeight(height, onResume !== null, insets.top + insets.bottom) : 300;

  const modes: Mode[] = [
    { title: 'ランダム対戦', sub: 'すぐ遊ぶ', color: '#2f9e5a', picture: require('../../assets/title/random.webp'), onPress: onQuick },
    { title: 'CPU対戦', sub: '選んで遊ぶ', color: '#e0662f', picture: require('../../assets/title/cpu.webp'), onPress: onCpu },
    { title: 'フレンド対戦', sub: '部屋番号で', color: '#7a4fd0', picture: require('../../assets/title/friend.webp'), onPress: onOnline },
  ];

  return (
    <>
      {onResume && <ResumeButton onPress={onResume} />}
      <View style={styles.row}>
        {modes.map((mode) => (
          <Pressable
            key={mode.title}
            style={[styles.card, { height: cardHeight, backgroundColor: mode.color }]}
            onPress={mode.onPress}
            accessibilityRole="button"
          >
            <Image source={mode.picture} style={styles.picture} resizeMode="cover" />
            <View style={styles.band}>
              <View style={styles.words}>
                <Text style={styles.text} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {mode.title}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {mode.sub}
                </Text>
              </View>
              <View style={styles.play}>
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Path d="M8 5l11 7-11 7z" fill={mode.color} />
                </Svg>
              </View>
            </View>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.history} onPress={onHistory} hitSlop={8} accessibilityRole="button">
        <Text style={styles.historyText}>戦績</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch', flexDirection: 'row', gap: 12 },
  history: {
    alignSelf: 'flex-end',
    minHeight: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyText: { color: '#fff', fontSize: 14 },
  card: { flex: 1, borderRadius: 16, overflow: 'hidden', minHeight: 44 },
  picture: { flex: 1, width: '100%' },
  band: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  words: { flex: 1 },
  text: { color: '#fff', fontSize: 20 },
  sub: { color: '#fff', fontSize: 12, marginTop: 2, opacity: 0.92 },
  play: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
});
