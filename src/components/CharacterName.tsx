import { StyleProp, TextStyle } from 'react-native';

import { Text } from './AppText';
import { NAME_MIN_FONT, nameLabel } from './faceGrid';

interface Props {
  name: string;
  /** The box the name has, pixels. */
  width: number;
  height: number;
  /** The largest size it is drawn at, and the smallest it is drawn at on one line before it takes two, pixels. */
  max: number;
  min?: number;
  style?: StyleProp<TextStyle>;
}

/**
 * A character's name sized to `width` by `height` pixels: on one line, or on two when one would be smaller than `min`
 * (issue #286). The size is worked out to fit exactly, so the phone's larger-text setting is not applied on top of it.
 */
export function CharacterName({ name, width, height, max, min = NAME_MIN_FONT, style }: Props) {
  const label = nameLabel(name, width, height, max, min);
  return (
    <Text
      style={[style, { height, fontSize: label.fontSize, lineHeight: label.lineHeight }]}
      numberOfLines={label.lines}
      allowFontScaling={false}
    >
      {label.text}
    </Text>
  );
}
