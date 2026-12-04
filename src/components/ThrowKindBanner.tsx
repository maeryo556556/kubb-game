import { StyleSheet, Text, View } from 'react-native';

export type ThrowKind = 'inkast' | 'baton';

/**
 * How each kind of throw looks, so a glance at the screen says which one is up: the banner, the hint
 * and the aim marks in the 3D scene all take their colour from here.
 */
export const THROW_KIND: Record<ThrowKind, { title: string; goal: string; color: string }> = {
  baton: { title: 'バトン投擲', goal: '相手陣地のクッブを倒す', color: '#c97a1e' },
  inkast: { title: 'インカスト', goal: '倒されたクッブを相手陣地へ投げ入れる', color: '#8e44c9' },
};

interface Props {
  kind: ThrowKind;
  /** Baton: which of the turn's batons this is (1-based). Inkast: how many kubbs are still to throw in. */
  count: number;
  total: number;
  /** Inkast only: the kubb went out once and is being thrown again. */
  retry?: boolean;
}

/** A large coloured label naming the throw that is up: a baton at the kubbs, or a kubb thrown in. */
export function ThrowKindBanner({ kind, count, total, retry }: Props) {
  const { title, goal, color } = THROW_KIND[kind];
  return (
    <View style={[styles.banner, { backgroundColor: color }]} pointerEvents="none">
      <View style={styles.iconBox}>
        <View style={kind === 'baton' ? styles.baton : styles.kubb} />
      </View>
      <View>
        <Text style={styles.title}>
          {title}
          <Text style={styles.count}>
            {kind === 'baton' ? `  ${count}本目 / ${total}` : `  残り ${count}個`}
          </Text>
        </Text>
        <Text style={styles.goal}>{goal}</Text>
        {retry && <Text style={styles.retry}>場外のため投げ直し（2回目）</Text>}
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
    paddingHorizontal: 14,
    paddingVertical: 8,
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
  title: { color: '#fff', fontSize: 20, fontWeight: '900' },
  count: { fontSize: 15, fontWeight: '700' },
  goal: { color: '#fff', fontSize: 13, fontWeight: '600' },
  retry: { color: '#fff', fontSize: 13, fontWeight: '800', marginTop: 2 },
});
