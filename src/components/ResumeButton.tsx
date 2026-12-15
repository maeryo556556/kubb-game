import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from './AppText';
import { Pressable } from './TapPressable';

/**
 * ▶ ゲーム再開 at the top of the title menu while a match left for it is kept (issue #332): the match is picked up where
 * it was. The same words as the pause menu's, after the ▶ everyone knows; ringed rather than filled, so it does not
 * read as one more way to start a game.
 */
export function ResumeButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable style={styles.button} onPress={onPress} accessibilityRole="button" testID="resume-kept">
      <View style={styles.icon}>
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path d="M8 5l11 7-11 7z" fill={GREEN} />
        </Svg>
      </View>
      <Text style={styles.text}>ゲーム再開</Text>
    </Pressable>
  );
}

const GREEN = '#2f9e5a';

const styles = StyleSheet.create({
  button: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: GREEN,
    backgroundColor: 'rgba(47,158,90,0.25)',
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  text: { color: '#fff', fontSize: 16 },
});
