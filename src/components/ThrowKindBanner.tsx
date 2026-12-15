import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';

export type ThrowKind = 'inkast' | 'baton';

/**
 * How each kind of throw looks, so a glance at the screen says which one is up: the banner, the hint
 * and the aim marks in the 3D scene all take their colour from here.
 */
export const THROW_KIND: Record<ThrowKind, { title: string; color: string }> = {
  baton: { title: 'カストピンナ投擲', color: '#c97a1e' },
  inkast: { title: 'インカスト', color: '#8e44c9' },
};

/** The banner's fixed height, so what is stacked above it can clear it without measuring (issue #208). */
export const THROW_KIND_BANNER_HEIGHT = 56;

interface Props {
  kind: ThrowKind;
  /** How many kubbs are still to throw in; shown on the inkast banner only. */
  inkastLeft: number;
}

/**
 * A large coloured label naming the throw that is up: a baton at the kubbs, or a kubb thrown in. The baton banner gives
 * no count (issue #295): the HUD's baton icons already show how many are left.
 */
export function ThrowKindBanner({ kind, inkastLeft }: Props) {
  const { title, color } = THROW_KIND[kind];
  return (
    <View style={[styles.banner, { backgroundColor: color }]} pointerEvents="none">
      <View style={styles.iconBox}>
        <View style={kind === 'baton' ? styles.baton : styles.kubb} />
      </View>
      <View>
        <Text style={styles.title}>
          {title}
          {kind === 'inkast' && <Text style={styles.count}>{`  残り ${inkastLeft}個`}</Text>}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    height: THROW_KIND_BANNER_HEIGHT,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A baton lies diagonally; a kubb stands upright as a block.
  baton: { width: 7, height: 28, borderRadius: 3.5, backgroundColor: '#8a5a2b', transform: [{ rotate: '35deg' }] },
  kubb: { width: 14, height: 24, borderRadius: 2, backgroundColor: '#d8b27a', borderWidth: 1.5, borderColor: '#6b4a1f' },
  title: { color: '#fff', fontSize: 20 },
  count: { fontSize: 15 },
});
