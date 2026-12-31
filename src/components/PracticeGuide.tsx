import { ReactNode, useEffect, useState } from 'react';
import { Animated, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { Text } from './AppText';
import { IntroShot, Lesson, Progress } from '../game/tutorial';
import { LessonCleared } from './LessonCleared';
import { EyeIcon, TargetIcon } from './GameIcons';
import { Pressable } from './TapPressable';

// The web build has no native animation driver and warns if asked for one.
const useNativeDriver = Platform.OS !== 'web';

interface Props {
  lesson: Lesson;
  /** 0-based. */
  step: number;
  total: number;
  /** The lesson after this one, or null on the last. */
  next: Lesson | null;
  progress: Progress;
  /** Children under the goal: the kubbs left to throw in, during an inkast. */
  children?: ReactNode;
  onRetry: () => void;
  /** The close-up being shown as the lesson opens, or null while it is played. It waits for a tap. */
  intro?: IntroShot | null;
  /** A tap on the close-up: on to the next explanation, or into the lesson after the last. */
  onAdvanceIntro?: () => void;
  /** Shows the close-ups again (the lesson starts over with them): the way back to a name missed. */
  onReplay?: () => void;
  /** Goes on to the next lesson; on the last one it closes the practice. */
  onNext: () => void;
  onClose: () => void;
  /** Where the panel sits on the screen. */
  panelAt: StyleProp<ViewStyle>;
}

/**
 * The 「ルールを学ぶ」 panel over the practice field: what to do, in a few words, and no more (issue #314). The lesson is
 * learnt by playing it: the names come in bubbles over the things they name (`LessonCallouts`), not in sentences here.
 * Nothing holds play up (issue #241): a failed lesson says why in a word while it starts over by itself, and a cleared
 * one is celebrated and goes on, at once on a tap. Only the last lesson waits, with the way out. やめる is there at
 * every step.
 */
export function PracticeGuide({ lesson, step, total, next, progress, children, onRetry, intro, onAdvanceIntro, onReplay, onNext, onClose, panelAt }: Props) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={panelAt} pointerEvents="box-none">
        <View style={styles.panel}>
          <View style={styles.header}>
            <Text style={styles.step}>
              {step + 1} / {total}
            </Text>
            {!intro && (
              <Pressable style={styles.small} onPress={onRetry} hitSlop={8}>
                <Text style={styles.smallText}>やり直す</Text>
              </Pressable>
            )}
            {!intro && onReplay && progress.kind === 'playing' && (
              <Pressable style={styles.small} onPress={onReplay} hitSlop={8} aria-label="もう一度見る">
                <EyeIcon size={18} />
              </Pressable>
            )}
            <Pressable style={styles.small} onPress={onClose} hitSlop={8}>
              <Text style={styles.smallText}>やめる</Text>
            </Pressable>
          </View>
          {!intro && (
          <View style={[styles.goal, progress.kind === 'cleared' && styles.goalDone]} aria-label={`目標：${lesson.goal}`}>
            {progress.kind === 'cleared' ? (
              <Text style={styles.goalText}>✓</Text>
            ) : (
              <TargetIcon size={18} />
            )}
            <Text style={styles.goalText} numberOfLines={1}>
              {lesson.goal}
            </Text>
          </View>
          )}
          {!intro && children}
        </View>
      </View>

      {intro && (
        <Pressable style={styles.introLayer} onPress={onAdvanceIntro} aria-label="タップで次へ">
          <View style={styles.introCard} pointerEvents="none">
            <Text style={styles.introName}>
              {intro.warn ? '✕ ' : ''}
              {intro.name}
            </Text>
            <Text style={[styles.introRole, intro.warn && styles.introWarn]}>{intro.role}</Text>
          </View>
          <Text style={styles.hint}>タップで次へ ▶</Text>
        </Pressable>
      )}

      {progress.kind === 'failed' && <RetryNote note={progress.note} />}

      {progress.kind === 'cleared' &&
        (next ? (
          <Pressable style={styles.layer} onPress={onNext} aria-label="次のレッスンへ">
            <LessonCleared title="クリア！" sub={`次は「${next.title}」`} />
            <Text style={styles.hint}>タップですぐ次へ ▶</Text>
          </Pressable>
        ) : (
          <View style={styles.layer} pointerEvents="box-none">
            <LessonCleared title="ルール習得！" sub="これで試合ができます" />
            <View style={styles.row}>
              <Pressable style={styles.button} onPress={onRetry}>
                <Text style={styles.buttonText}>もう一度</Text>
              </Pressable>
              <Pressable style={[styles.button, styles.primary]} onPress={onNext}>
                <Text style={styles.buttonText}>おわり</Text>
              </Pressable>
            </View>
          </View>
        ))}
    </View>
  );
}

/** Why the lesson failed, in a word, as it starts over. */
function RetryNote({ note }: { note: string }) {
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver });
    anim.start();
    return () => anim.stop();
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  return (
    <View style={styles.noteAt} pointerEvents="none">
      <Animated.View style={[styles.note, { opacity: pop, transform: [{ scale }] }]}>
        <Text style={styles.noteText}>{note}</Text>
        <Text style={styles.noteSub}>すぐやり直します</Text>
      </Animated.View>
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
  step: { color: '#ffb48a', fontSize: 12, marginRight: 'auto' },
  small: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  smallText: { color: '#fff', fontSize: 13 },
  goal: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(224,102,47,0.85)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  goalDone: { backgroundColor: 'rgba(46,160,90,0.9)' },
  goalText: { color: '#fff', fontSize: 16 },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: '12%',
  },
  introLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
    // Low at the foot of the screen, clear of the piece in close-up at its centre.
    paddingBottom: 16,
    gap: 10,
  },
  introCard: {
    backgroundColor: 'rgba(255,253,247,0.94)',
    borderRadius: 16,
    paddingHorizontal: 22,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  introName: { color: '#1a1a1a', fontSize: 26 },
  introRole: { color: '#b34a1d', fontSize: 16 },
  introWarn: { color: '#c62828' },
  hint: { color: '#fff', fontSize: 14, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden' },
  noteAt: { position: 'absolute', top: '62%', left: 0, right: 0, alignItems: 'center' },
  note: {
    backgroundColor: 'rgba(20,20,20,0.82)',
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  noteText: { color: '#ffb36b', fontSize: 18 },
  noteSub: { color: '#fff', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16 },
});
