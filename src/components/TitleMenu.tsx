import { StyleSheet } from 'react-native';

import { Text } from './AppText';
import { ResumeButton } from './ResumeButton';
import { Pressable } from './TapPressable';

interface Props {
  /** Picks up the match left for the title menu (issue #332); null while none is kept. */
  onResume: (() => void) | null;
  onQuick: () => void;
  onCpu: () => void;
  onOnline: () => void;
}

/**
 * The ways to start a game on the title menu: against the computer, quickly or set up, or online. Two people passing
 * one device is gone (issue #333): a match is against the computer or another device.
 */
export function TitleMenu({ onResume, onQuick, onCpu, onOnline }: Props) {
  return (
    <>
      {onResume && <ResumeButton onPress={onResume} />}
      <Pressable style={[styles.button, styles.quick]} onPress={onQuick}>
        <Text style={styles.text}>ランダム対戦</Text>
        <Text style={styles.sub}>おまかせのチームでCPUとすぐ対戦</Text>
      </Pressable>
      <Pressable style={[styles.button, styles.cpu]} onPress={onCpu}>
        <Text style={styles.text}>CPU対戦</Text>
        <Text style={styles.sub}>ステージとチームを選んで対戦</Text>
      </Pressable>
      <Pressable style={[styles.button, styles.online]} onPress={onOnline}>
        <Text style={styles.text}>フレンド対戦</Text>
        <Text style={styles.sub}>部屋番号で別の端末と遊ぶ</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  quick: { backgroundColor: '#2f9e5a' },
  cpu: { backgroundColor: '#e0662f' },
  online: { backgroundColor: '#7a4fd0' },
  text: { color: '#fff', fontSize: 16 },
  sub: { color: '#fff', fontSize: 12, marginTop: 2 },
});
