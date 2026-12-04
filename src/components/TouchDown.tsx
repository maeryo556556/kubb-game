import { ReactNode, useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

interface Props {
  /** Fires the moment the finger lands, so timing taps are judged without press-delay lag. */
  onDown: () => void;
  onUp?: () => void;
  style?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * A touch target driven by the raw responder system. Pressable reports press-in after a
 * delay and drops it entirely for a quick tap on web, which breaks a timing gauge.
 */
export function TouchDown({ onDown, onUp, style, pressedStyle, children }: Props) {
  const [pressed, setPressed] = useState(false);
  const up = () => {
    setPressed(false);
    onUp?.();
  };
  return (
    <View
      style={[style, pressed && pressedStyle]}
      onStartShouldSetResponder={() => true}
      onResponderGrant={() => {
        setPressed(true);
        onDown();
      }}
      onResponderRelease={up}
      onResponderTerminate={up}
    >
      {children}
    </View>
  );
}
