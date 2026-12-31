import { StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import type { TurnLimitChoice } from '../audio/settings';
import { CPU_DIFFICULTIES, CpuDifficulty } from '../game/cpu';
import { Text } from './AppText';
import { Pressable } from './TapPressable';

interface Props {
  /** How strong the computer is, or null where it is not chosen here (ランダム対戦). */
  difficulty: CpuDifficulty | null;
  onDifficulty: (difficulty: CpuDifficulty) => void;
  turnLimit: TurnLimitChoice;
  onTurnLimit: (turnLimit: TurnLimitChoice) => void;
  onStart: () => void;
  onBack: () => void;
}

const DIFFICULTY_LABEL: Record<CpuDifficulty, string> = { weak: '弱い', normal: '普通', strong: '強い' };
const TURN_LIMITS: readonly { value: TurnLimitChoice; label: string; spoken: string }[] = [
  { value: 5, label: '5', spoken: '5ターン' },
  { value: 10, label: '10', spoken: '10ターン' },
  { value: null, label: '∞', spoken: '無制限' },
];

/**
 * The last step before a match starts: how strong the computer is (CPU対戦 only — it is chosen here,
 * as the match starts, not in the settings) and how many turns each team gets (5, 10, or no limit).
 * Both start from the last choice, so starting is one tap on スタート; the choices are numbers and
 * bars, read at a glance in landscape on one screen.
 */
export function MatchSetup({ difficulty, onDifficulty, turnLimit, onTurnLimit, onStart, onBack }: Props) {
  return (
    <View style={styles.card} testID="match-setup">
      {difficulty !== null && (
        <View style={styles.group}>
          <Text style={styles.label}>CPUの強さ</Text>
          <View style={styles.row}>
            {CPU_DIFFICULTIES.map((d, i) => {
              const chosen = d === difficulty;
              return (
                <Pressable
                  key={d}
                  style={[styles.choice, chosen && styles.chosen]}
                  onPress={() => onDifficulty(d)}
                  accessibilityRole="radio"
                  aria-checked={chosen}
                  accessibilityLabel={`CPUの強さ ${DIFFICULTY_LABEL[d]}`}
                >
                  <Svg width={26} height={18} viewBox="0 0 26 18">
                    {[0, 1, 2].map((bar) => (
                      <Rect
                        key={bar}
                        x={1 + bar * 9}
                        y={14 - bar * 5}
                        width={6}
                        height={4 + bar * 5}
                        rx={1.5}
                        fill={bar <= i ? '#fff' : 'rgba(255,255,255,0.3)'}
                      />
                    ))}
                  </Svg>
                  <Text style={styles.choiceText}>{DIFFICULTY_LABEL[d]}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      <View style={styles.group}>
        <Text style={styles.label}>ターン数</Text>
        <View style={styles.row}>
          {TURN_LIMITS.map(({ value, label, spoken }) => {
            const chosen = value === turnLimit;
            return (
              <Pressable
                key={label}
                style={[styles.choice, chosen && styles.chosen]}
                onPress={() => onTurnLimit(value)}
                accessibilityRole="radio"
                aria-checked={chosen}
                accessibilityLabel={`ターン数 ${spoken}`}
              >
                <Text style={styles.turnText}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.buttons}>
        <Pressable style={styles.button} onPress={onBack} accessibilityRole="button">
          <Text style={styles.buttonText}>戻る</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.primary]} onPress={onStart} accessibilityRole="button" testID="setup-start">
          <Text style={styles.buttonText}>スタート</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    // Opaque, not the selection cards' 0.85: this sheet sits over the lineup and the scenery, and
    // through a translucent fill both showed and the labels were hard to read.
    backgroundColor: 'rgb(20,20,20)',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 14,
    width: '100%',
    maxWidth: 520,
  },
  group: { alignSelf: 'stretch', gap: 8 },
  label: { color: 'rgba(255,255,255,0.85)', fontSize: 13, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  choice: {
    flex: 1,
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 6,
  },
  chosen: { backgroundColor: '#2fa86a', borderColor: '#2fa86a' },
  choiceText: { color: '#fff', fontSize: 15 },
  turnText: { color: '#fff', fontSize: 22 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 10,
    minHeight: 48,
    justifyContent: 'center',
  },
  primary: { backgroundColor: '#e0662f', paddingHorizontal: 34 },
  buttonText: { color: '#fff', fontSize: 16 },
});
