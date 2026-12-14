import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { characterPicture } from './characterPictures';
import type { CharacterId } from '../game/characters';

/**
 * How a small icon frames its picture (issue #281). Each picture is a 256×256 bust with the head a little above the
 * middle, so a small round icon shows it 1.5 times as large, centred on the face: the pose and the background are
 * cut, the face and headwear stay. Checked by eye on all 15 pictures.
 */
const ZOOM = 1.5;
const FACE = { x: 128 / 256, y: 100 / 256 };

/** Where the picture sits inside a round icon `size` pixels across: its side and its offset from the icon's corner. */
export function faceCrop(size: number) {
  const picture = size * ZOOM;
  return { picture, left: size / 2 - FACE.x * picture, top: size / 2 - FACE.y * picture };
}

interface Props {
  id: CharacterId;
  /** Outer diameter, ring included, pixels. */
  size: number;
  /** A ring around the face, in a color of the team's or the character's. */
  ring?: { color: string; width: number };
  style?: StyleProp<ViewStyle>;
}

/** A character's face in a circle, for the places too small to show their whole picture. */
export function CharacterIcon({ id, size, ring, style }: Props) {
  const inner = size - 2 * (ring?.width ?? 0);
  const crop = faceCrop(inner);
  return (
    <View
      style={[
        styles.frame,
        { width: size, height: size, borderRadius: size / 2 },
        ring && { borderWidth: ring.width, borderColor: ring.color },
        style,
      ]}
    >
      <Image
        source={characterPicture(id)}
        style={{ position: 'absolute', width: crop.picture, height: crop.picture, left: crop.left, top: crop.top }}
        resizeMode="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.22)' },
});
