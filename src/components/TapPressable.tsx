import { Pressable as RNPressable, PressableProps } from 'react-native';

import { playEffect } from '../audio/sound';

/** React Native's Pressable that ticks when pressed (issue #99): every button in the game is one. */
export function Pressable({ onPress, ...props }: PressableProps) {
  return (
    <RNPressable
      {...props}
      onPress={(e) => {
        playEffect('tap');
        onPress?.(e);
      }}
    />
  );
}
