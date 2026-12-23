// The room code, told big: monospace and spaced so it can be read aloud or typed on the other
// device without a look-alike slip, with a copy button under it. The code only — no share sheet, no
// QR, no URL (issue #345).

import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Text } from './AppText';
import { CheckIcon } from './OnlineParts';
import { Pressable } from './TapPressable';

/** A monospace face per platform, so every character of the code is the same width. */
export const MONO_FONT = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

type CopyState = 'idle' | 'copied' | 'failed';

export function RoomCodeDisplay({ code, compact = false }: { code: string; compact?: boolean }) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await Clipboard.setStringAsync(code);
      setState('copied');
    } catch {
      setState('failed');
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2000);
  }

  const label = state === 'copied' ? 'コピーしました' : state === 'failed' ? 'コピーできません' : 'コピー';
  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      {!compact && <Text style={styles.caption}>部屋番号</Text>}
      <Text
        style={[styles.code, compact && styles.codeCompact]}
        accessibilityLabel={`部屋番号 ${code}`}
        testID="room-code"
        numberOfLines={1}
      >
        {code}
      </Text>
      <Pressable
        onPress={() => void copy()}
        style={[styles.copy, compact && styles.copyCompact, state === 'copied' && styles.copied]}
        accessibilityRole="button"
        accessibilityLabel="部屋番号をコピー"
        testID="room-code-copy"
      >
        {state === 'copied' ? <CheckIcon size={20} /> : <CopyIcon />}
        <Text style={styles.copyText}>{label}</Text>
      </Pressable>
    </View>
  );
}

function CopyIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Rect x={9} y={9} width={11} height={11} rx={2} fill="none" stroke="#fff" strokeWidth={2.2} />
      <Path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  wrapCompact: { flexDirection: 'row', gap: 10 },
  caption: { color: 'rgba(255,255,255,0.72)', fontSize: 13, letterSpacing: 3 },
  code: {
    color: '#ffd54a',
    fontFamily: MONO_FONT,
    fontSize: 46,
    letterSpacing: 8,
    // The spacing trails the last character too; nudge back so the code sits centred.
    marginRight: -8,
  },
  codeCompact: { fontSize: 22, letterSpacing: 4, marginRight: -4 },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    minWidth: 168,
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#2f9e5a',
  },
  copyCompact: { minWidth: 0, minHeight: 44, paddingHorizontal: 14 },
  copied: { backgroundColor: '#257a45' },
  copyText: { color: '#fff', fontSize: 15 },
});
