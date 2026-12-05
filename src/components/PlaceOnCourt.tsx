import { GestureResponderEvent, StyleSheet, View } from 'react-native';

import { NO_BROWSER_PAN } from './PullToThrow';

interface Props {
  /** Called with where the pointer is on the layer, in pixels, as a press starts and on every move. */
  onPick: (x: number, y: number) => void;
}

/**
 * A full-screen layer for placing an inkast kubb by hand: press anywhere on the court, and drag to
 * move the spot. The spot is only picked here; the player confirms it elsewhere.
 */
export function PlaceOnCourt({ onPick }: Props) {
  // Children ignore touches, so locationX/Y are relative to this full-screen layer, as the canvas is.
  const pick = (e: GestureResponderEvent) => onPick(e.nativeEvent.locationX, e.nativeEvent.locationY);
  return (
    <View
      style={styles.layer}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={pick}
      onResponderMove={pick}
    />
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...NO_BROWSER_PAN },
});
