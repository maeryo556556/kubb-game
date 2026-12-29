import { useEffect, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Platform, StyleSheet, TextStyle, View } from 'react-native';

import { Text } from './AppText';

import { Hit } from '../game/rules';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

interface Look {
  /** Swedish-flavoured headline. */
  title: string;
  /** Japanese caption under the headline. */
  sub: string;
  /** Smaller extra line under the caption. */
  note?: string;
  color: string;
  size: number;
  /** Fraction of the screen height from the top. */
  top: `${number}%`;
  holdMs: number;
  shake: boolean;
  /** Shrink the headline to the screen width (issue #189): the 3+ kubb headlines are too wide for a phone. */
  fit?: boolean;
}

/** Horizontal padding of the effect on each side. */
const PAD_X = 16;

/**
 * The headline size that keeps a line `naturalWidth` wide at `size` inside `available`; never larger than
 * `size`. Text width grows linearly with font size, so scaling by the ratio fits it (issue #189).
 */
export function fittedFontSize(size: number, naturalWidth: number, available: number): number {
  if (naturalWidth <= 0 || available <= 0 || naturalWidth <= available) return size;
  return Math.floor((size * available) / naturalWidth);
}

const MULTI_TITLE: Record<number, string> = {
  2: 'DUBBELTRÄFF!',
  3: 'TRIPPELTRÄFF!',
  4: 'FYRA TRÄFFAR!',
  5: 'FEM TRÄFFAR!',
};
const MULTI_NOTE: Record<number, string> = { 3: 'SNYGGT!（ナイス！）', 4: 'OTROLIGT!（すごい！）' };

/** How long the effect takes to fade in, and to fade out after its hold, ms. */
const FADE_IN_MS = 120;
const FADE_OUT_MS = 400;

/** How long the effect for `hit` is on screen, from popping in to fading out. */
export function hitEffectMs(hit: Hit): number {
  return FADE_IN_MS + lookOf(hit).holdMs + FADE_OUT_MS;
}

/**
 * How the effect for `hit` looks. A foul king only says that it was one (issue #315): why, and who loses by it, is said
 * once, on the result card (`resultReason`), or in the practice by the lesson's note as it starts over.
 */
export function lookOf(hit: Hit): Look {
  switch (hit.kind) {
    case 'single':
      return { title: 'TRÄFF!', sub: 'ヒット！', color: '#fff3c4', size: 30, top: '42%', holdMs: 700, shake: false };
    case 'multi':
      return {
        title: MULTI_TITLE[hit.count] ?? MULTI_TITLE[5],
        sub: `${hit.count}枚抜き！`,
        note: hit.cleared ? 'PERFEKT!（パーフェクト！）' : MULTI_NOTE[hit.count],
        color: '#ffd23f',
        size: 44 + 8 * Math.min(hit.count - 2, 3),
        top: '32%',
        holdMs: 1300,
        shake: false,
        fit: hit.count >= 3,
      };
    case 'king':
      return hit.legal
        ? { title: 'SEGER!', sub: 'キング撃破！', color: '#7dffb0', size: 52, top: '30%', holdMs: 2200, shake: false }
        : {
            title: 'KUNGEN FALLER!',
            sub: '反則！',
            color: '#ff4d4d',
            size: 44,
            top: '30%',
            holdMs: 2200,
            shake: true,
          };
    case 'restand':
      return {
        title: 'OGILTIGT!',
        sub: 'フィールドクッブが先！',
        note: 'ベースクッブは立て直し',
        color: '#ffb36b',
        size: 34,
        top: '38%',
        holdMs: 1100,
        shake: true,
      };
  }
}

/**
 * HUD text that pops in over the scene when a throw knocks something down. Remount (via `key`) to replay.
 * Unlike the rest of the app it keeps the platform's default typeface, bold (issue #167).
 */
export function HitEffect({ hit }: { hit: Hit }) {
  const look = lookOf(hit);
  const [pop] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(0));
  const [shake] = useState(() => new Animated.Value(0));
  // react-native-web ignores adjustsFontSizeToFit, so a fitted headline is measured off-screen at full size.
  const [naturalWidth, setNaturalWidth] = useState(0);
  const [wrapWidth, setWrapWidth] = useState(0);

  useEffect(() => {
    const shakeSeq = Animated.sequence(
      [8, -8, 6, -6, 3, 0].map((toValue) =>
        Animated.timing(shake, { toValue, duration: 50, useNativeDriver }),
      ),
    );
    const anim = Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver }),
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: FADE_IN_MS, useNativeDriver }),
        Animated.delay(look.holdMs),
        Animated.timing(opacity, { toValue: 0, duration: FADE_OUT_MS, easing: Easing.in(Easing.quad), useNativeDriver }),
      ]),
      ...(look.shake ? [shakeSeq] : []),
    ]);
    anim.start();
    return () => anim.stop();
  }, [pop, opacity, shake, look.holdMs, look.shake]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const fontSize = look.fit ? fittedFontSize(look.size, naturalWidth, wrapWidth - 2 * PAD_X) : look.size;
  const textStyle: TextStyle = { color: look.color, fontSize };

  return (
    <Animated.View
      pointerEvents="none"
      onLayout={look.fit ? (e: LayoutChangeEvent) => setWrapWidth(e.nativeEvent.layout.width) : undefined}
      style={[styles.wrap, { top: look.top, opacity, transform: [{ translateX: shake }, { scale }] }]}
    >
      {look.fit && (
        <View style={styles.measureClip} aria-hidden>
          <View style={styles.measure}>
            <Text
              style={[styles.title, { fontSize: look.size }]}
              numberOfLines={1}
              onLayout={(e) => setNaturalWidth(e.nativeEvent.layout.width)}
            >
              {look.title}
            </Text>
          </View>
        </View>
      )}
      <Text style={[styles.title, textStyle]} numberOfLines={1} adjustsFontSizeToFit>
        {look.title}
      </Text>
      <Text style={[styles.sub, { color: look.color }]}>{look.sub}</Text>
      {look.note && <Text style={[styles.note, { color: look.color }]}>{look.note}</Text>}
    </Animated.View>
  );
}

const outline = {
  textShadowColor: 'rgba(0,0,0,0.75)',
  textShadowOffset: { width: 0, height: 3 },
  textShadowRadius: 6,
} as const;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: PAD_X, alignItems: 'center' },
  // The off-screen headline: clipped to nothing so it cannot widen the page, in a box wide enough that it
  // never wraps or clips, so its layout width is its natural width.
  measureClip: { position: 'absolute', left: 0, right: 0, top: 0, height: 0, overflow: 'hidden', opacity: 0 },
  measure: { width: 4000, alignItems: 'flex-start' },
  title: { fontWeight: '900', textAlign: 'center', ...outline },
  sub: { fontSize: 20, fontWeight: '800', marginTop: 4, textAlign: 'center', ...outline },
  note: { fontSize: 15, fontWeight: '700', marginTop: 2, textAlign: 'center', ...outline },
});
