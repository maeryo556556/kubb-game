import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AimControls, Setup } from './src/components/AimControls';
import { HitEffect } from './src/components/HitEffect';
import { KubbScene } from './src/components/KubbScene';
import { PullToThrow } from './src/components/PullToThrow';
import { Aim, BATONS_PER_TURN, INITIAL_AIM, PLAYER_BASELINE_Z } from './src/game/court';
import { Match } from './src/game/Match';
import { MatchState, Team, TEAM_NAME, countIn, other } from './src/game/rules';

const TEAM_COLOR: Record<Team, string> = { 0: '#e0662f', 1: '#2f7fe0' };

export default function App() {
  const [match] = useState(() => new Match());
  // Re-render whenever the match changes; the match itself is the state.
  const version = useSyncExternalStore(match.subscribe, () => match.version);
  const { world, rules, phase } = match;
  const [setup, setSetup] = useState<Setup>({ x: INITIAL_AIM.x, yaw: INITIAL_AIM.yaw, pitch: INITIAL_AIM.pitch });
  /** The power the preview assumes before a pull: the last throw's, so the arc shows what to expect. */
  const [expectedPower, setExpectedPower] = useState(INITIAL_AIM.power);
  /** The power of the throw just made, shown until the next one. */
  const [thrownPower, setThrownPower] = useState<number | null>(null);
  // Updated on every pointer move; a ref, so pulling does not re-render the app or the 3D scene.
  const pullPower = useRef<number | null>(null);

  const canThrow = phase === 'aiming';
  const inkast = match.throwing === 'inkast';

  useEffect(() => world.standAt(setup.x), [world, setup.x]);

  // The 3D scene reads the preview every frame; this ref hands it the latest state without re-rendering it.
  const live = useRef({ setup, expectedPower, canThrow });
  live.current = { setup, expectedPower, canThrow };
  const preview = useCallback((): Aim | null => {
    const { setup, expectedPower, canThrow } = live.current;
    if (!canThrow) return null;
    return { ...setup, power: pullPower.current ?? expectedPower };
  }, []);

  const throwWith = (power: number) => {
    setThrownPower(power);
    setExpectedPower(power);
    match.throw({ ...setup, power });
  };

  const turn = rules.turn;
  const advanced = !inkast && world.throwLine < PLAYER_BASELINE_Z - 1e-3;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KubbScene world={world} preview={preview} onSettled={() => match.settle()} />
      {/* Pulling anywhere off the HUD sets the power; letting go throws. */}
      {canThrow && <PullToThrow onPull={(p) => void (pullPower.current = p)} onRelease={throwWith} />}
      {match.hit && <HitEffect key={version} hit={match.hit} />}

      <View style={styles.topBar} pointerEvents="box-none">
        <View style={[styles.badge, { borderLeftColor: TEAM_COLOR[turn] }]}>
          <Text style={styles.badgeText}>
            {TEAM_NAME[turn]}の番 <Text style={styles.badgeSub}>（ターン {rules.turnNumber}）</Text>
          </Text>
          <Text style={styles.badgeLine}>
            {inkast
              ? `インカスト 残り ${rules.inkast.length} 本${match.inkastTry === 2 ? '（投げ直し）' : ''}`
              : `残りバトン ${rules.batonsLeft} / ${BATONS_PER_TURN}`}
          </Text>
          <Kubbs rules={rules} team={0} />
          <Kubbs rules={rules} team={1} />
        </View>
        <Pressable style={styles.button} onPress={() => match.restart()}>
          <Text style={styles.buttonText}>リセット</Text>
        </Pressable>
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        {match.notice && <Text style={[styles.hint, styles.notice]}>{match.notice}</Text>}
        {thrownPower !== null && phase === 'flying' && (
          <Text style={styles.hint}>パワー {Math.round(thrownPower * 100)}%</Text>
        )}
        {canThrow && (
          <Text style={styles.hint}>
            {inkast
              ? '倒されたクッブを相手陣地へ投げ入れる（インカスト）'
              : advanced
                ? 'アドバンテージライン（黄線）から投げられます'
                : '下へ引っ張ってパワーを決め、離して投げる'}
          </Text>
        )}
        {canThrow && <AimControls setup={setup} onChange={setSetup} />}
        {phase === 'settled' && (
          <Pressable style={[styles.button, styles.primary]} onPress={() => match.nextThrow()}>
            <Text style={styles.buttonText}>次の投擲へ</Text>
          </Pressable>
        )}
        {phase === 'turnOver' && (
          <>
            <Text style={styles.hint}>
              ターン終了！ 端末を{TEAM_NAME[other(turn)]}に渡してください
            </Text>
            <Pressable
              style={[styles.button, { backgroundColor: TEAM_COLOR[other(turn)] }]}
              onPress={() => match.nextTurn()}
            >
              <Text style={styles.buttonText}>{TEAM_NAME[other(turn)]}のターンへ</Text>
            </Pressable>
          </>
        )}
      </View>

      {phase === 'over' && rules.winner && (
        <View style={styles.resultLayer}>
          <View style={styles.resultCard}>
            <Text style={[styles.resultTitle, { color: TEAM_COLOR[rules.winner.team] }]}>
              {TEAM_NAME[rules.winner.team]}の勝ち！
            </Text>
            <Text style={styles.resultSub}>
              {rules.winner.by === 'king'
                ? `${TEAM_NAME[rules.winner.team]}がキングを倒しました（ターン ${rules.turnNumber}）`
                : `${TEAM_NAME[other(rules.winner.team)]}がクッブを残したままキングを倒したため反則負け`}
            </Text>
            <Pressable style={[styles.button, styles.primary]} onPress={() => match.restart()}>
              <Text style={styles.buttonText}>もう一試合</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

/** How many kubbs still stand in one team's half. */
function Kubbs({ rules, team }: { rules: MatchState; team: Team }) {
  const { base, field } = countIn(rules, team);
  return (
    <Text style={styles.badgeLine}>
      <Text style={{ color: TEAM_COLOR[team], fontWeight: '800' }}>■</Text> {TEAM_NAME[team]}陣 残り {base + field}
      （ベース {base}・フィールド {field}）
    </Text>
  );
}

const styles = StyleSheet.create({
  // userSelect: stops a mouse drag on web from selecting the HUD text.
  root: { flex: 1, backgroundColor: '#9fd3f5', userSelect: 'none' },
  topBar: {
    position: 'absolute',
    top: 56,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  badge: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 12,
    borderLeftWidth: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  badgeText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  badgeSub: { color: '#fff', fontSize: 13, fontWeight: '400' },
  badgeLine: { color: '#fff', fontSize: 13, marginTop: 2 },
  bottom: { position: 'absolute', bottom: 40, left: 16, right: 16, alignItems: 'center', gap: 10 },
  hint: {
    // Hints sit over the pull area; let touches through.
    pointerEvents: 'none',
    color: '#fff',
    fontSize: 15,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
    textAlign: 'center',
  },
  notice: { backgroundColor: 'rgba(160,60,20,0.8)', fontWeight: '700' },
  button: { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  resultLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  resultCard: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 12,
    maxWidth: 340,
  },
  resultTitle: { fontSize: 32, fontWeight: '900' },
  resultSub: { color: '#fff', fontSize: 15, textAlign: 'center' },
});
