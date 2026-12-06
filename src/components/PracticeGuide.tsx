import type { ReactNode } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { Lesson, Progress } from '../game/tutorial';
import { Pressable } from './TapPressable';

interface Props {
  lesson: Lesson;
  /** 0-based. */
  step: number;
  total: number;
  /** The lesson after this one, or null on the last. */
  next: Lesson | null;
  progress: Progress;
  /** Children under the goal: what is left to throw. */
  children?: ReactNode;
  onRetry: () => void;
  /** Goes on to the next lesson; on the last one it closes the practice. */
  onNext: () => void;
  onClose: () => void;
  /** Where the panel sits on the screen. */
  panelAt: StyleProp<ViewStyle>;
}

/**
 * The 「ルールを学ぶ」 panel over the practice field: what the lesson teaches and what to do, and once it
 * is cleared or failed, the way on. やめる is there at every step.
 */
export function PracticeGuide({ lesson, step, total, next, progress, children, onRetry, onNext, onClose, panelAt }: Props) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={panelAt} pointerEvents="box-none">
        <View style={styles.panel}>
          <View style={styles.header}>
            <Text style={styles.step}>
              ルールを学ぶ {step + 1} / {total}
            </Text>
            <Pressable style={styles.small} onPress={onRetry} hitSlop={6}>
              <Text style={styles.smallText}>やり直す</Text>
            </Pressable>
            <Pressable style={styles.small} onPress={onClose} hitSlop={6}>
              <Text style={styles.smallText}>やめる</Text>
            </Pressable>
          </View>
          <Text style={styles.title}>{lesson.title}</Text>
          {lesson.lines.map((line) => (
            <Text key={line} style={styles.line}>
              {line}
            </Text>
          ))}
          <Text style={styles.goal}>目標：{lesson.goal}</Text>
          {children}
        </View>
      </View>

      {progress.kind !== 'playing' && (
        <View style={styles.layer}>
          <View style={styles.card}>
            {progress.kind === 'cleared' ? (
              <>
                <Text style={[styles.result, styles.cleared]}>クリア！</Text>
                <Text style={styles.sub}>
                  {next ? `次は「${next.title}」` : 'これでルールはひと通りです。試合で遊んでみましょう！'}
                </Text>
              </>
            ) : (
              <>
                <Text style={[styles.result, styles.failed]}>もう一度</Text>
                <Text style={styles.sub}>{progress.reason}</Text>
              </>
            )}
            <View style={styles.row}>
              <Pressable style={styles.button} onPress={onClose}>
                <Text style={styles.buttonText}>やめる</Text>
              </Pressable>
              {progress.kind === 'cleared' ? (
                <Pressable style={[styles.button, styles.primary]} onPress={onNext}>
                  <Text style={styles.buttonText}>{next ? '次へ' : 'おわり'}</Text>
                </Pressable>
              ) : (
                <Pressable style={[styles.button, styles.primary]} onPress={onRetry}>
                  <Text style={styles.buttonText}>もう一度</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: 'rgba(16,22,30,0.72)',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
    maxWidth: 420,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { color: '#ffb48a', fontSize: 12, fontWeight: '700', marginRight: 'auto' },
  small: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  smallText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  title: { color: '#fff', fontSize: 18, fontWeight: '900' },
  line: { color: '#fff', fontSize: 13, lineHeight: 19 },
  goal: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
    backgroundColor: 'rgba(224,102,47,0.85)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  card: {
    backgroundColor: 'rgba(20,20,20,0.88)',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 12,
    maxWidth: 340,
  },
  result: { fontSize: 30, fontWeight: '900' },
  cleared: { color: '#ffd54a' },
  failed: { color: '#ff8a65' },
  sub: { color: '#fff', fontSize: 15, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
