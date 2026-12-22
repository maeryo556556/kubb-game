import { Pressable as RNPressable, PressableProps } from 'react-native';

import { playEffect } from '../audio/sound';
import { tapBuzz } from '../haptics/haptics';

/**
 * React Native's Pressable that ticks and buzzes when pressed (issue #99): every button in the game is one.
 * The buzz comes after the press, so switching the buzz on in the settings answers with one, and switching
 * it off does not.
 */
export function Pressable({ onPress, ...props }: PressableProps) {
  return (
    <RNPressable
      {...props}
      onPress={(e) => {
        playEffect('tap');
        onPress?.(e);
        tapBuzz();
      }}
    />
  );
}
