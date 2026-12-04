import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AimControls, Setup } from './src/components/AimControls';
import { HitEffect } from './src/components/HitEffect';
import { KubbScene } from './src/components/KubbScene';
import { PullToThrow } from './src/components/PullToThrow';
import { Aim, BATONS_PER_TURN, INITIAL_AIM } from './src/game/court';
import { classifyHit, Hit, Knocked } from './src/game/hit';
import { KubbWorld } from './src/game/KubbWorld';

type Phase = 'aiming' | 'flying' | 'settled';

export default function App() {
  const [world] = useState(() => new KubbWorld());
  const [phase, setPhase] = useState<Phase>('aiming');
  const [batonsLeft, setBatonsLeft] = useState(BATONS_PER_TURN);
  const [setup, setSetup] = useState<Setup>({ x: INITIAL_AIM.x, yaw: INITIAL_AIM.yaw, pitch: INITIAL_AIM.pitch });
  /** The power the preview assumes before a pull: the last throw's, so the arc shows what to expect. */
  const [expectedPower, setExpectedPower] = useState(INITIAL_AIM.power);
  /** The power of the throw just made, shown until the next one. */
  const [thrownPower, setThrownPower] = useState<number | null>(null);
  // Updated on every pointer move; a ref, so pulling does not re-render the app or the 3D scene.
  const pullPower = useRef<number | null>(null);
  const [knocked, setKnocked] = useState<Knocked>({ kubbs: 0, king: false });
  // `id` remounts HitEffect so back-to-back hits each replay the animation.
  const [hit, setHit] = useState<{ id: number; hit: Hit } | null>(null);

  const canThrow = phase === 'aiming' && batonsLeft > 0;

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
    world.throwBaton({ ...setup, power });
    setBatonsLeft((n) => n - 1);
    setPhase('flying');
  };

  const onBatonSettled = () => {
    // `knocked` still holds the tally from before this throw, so the diff is what this throw felled.
    const after = world.knockedTargets();
    const result = classifyHit(knocked, after);
    if (result) setHit((prev) => ({ id: (prev?.id ?? 0) + 1, hit: result }));
    setKnocked(after);
    setPhase('settled');
  };

  const nextThrow = () => {
    setHit(null);
    setThrownPower(null);
    world.returnBaton();
    setPhase('aiming');
  };

  const reset = () => {
    world.resetAll();
    setBatonsLeft(BATONS_PER_TURN);
    setKnocked({ kubbs: 0, king: false });
    setHit(null);
    setThrownPower(null);
    setPhase('aiming');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KubbScene world={world} preview={preview} onBatonSettled={onBatonSettled} />
      {/* Pulling anywhere off the HUD sets the power; letting go throws. */}
      {canThrow && <PullToThrow onPull={(p) => void (pullPower.current = p)} onRelease={throwWith} />}
      {hit && <HitEffect key={hit.id} hit={hit.hit} />}

      <View style={styles.topBar} pointerEvents="box-none">
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            残りバトン {batonsLeft} / {BATONS_PER_TURN}
          </Text>
          <Text style={styles.badgeSub}>
            倒したクッブ {knocked.kubbs} / 5{knocked.king ? '　キングが倒れた！' : ''}
          </Text>
        </View>
        <Pressable style={styles.button} onPress={reset}>
          <Text style={styles.buttonText}>リセット</Text>
        </Pressable>
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        {thrownPower !== null && phase !== 'aiming' && (
          <Text style={styles.hint}>パワー {Math.round(thrownPower * 100)}%</Text>
        )}
        {canThrow && <Text style={styles.hint}>下へ引っ張ってパワーを決め、離して投げる</Text>}
        {canThrow && <AimControls setup={setup} onChange={setSetup} />}
        {phase === 'settled' &&
          (batonsLeft > 0 ? (
            <Pressable style={[styles.button, styles.primary]} onPress={nextThrow}>
              <Text style={styles.buttonText}>次の投擲へ</Text>
            </Pressable>
          ) : (
            <Text style={styles.hint}>ターン終了！リセットでもう一度</Text>
          ))}
      </View>
    </View>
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
  badge: { backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  badgeText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  badgeSub: { color: '#fff', fontSize: 13, marginTop: 2 },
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
  button: { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
