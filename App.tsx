import { StatusBar } from 'expo-status-bar';
import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { HitEffect } from './src/components/HitEffect';
import { KubbScene } from './src/components/KubbScene';
import { Aim, BATONS_PER_TURN, THROW } from './src/game/court';
import { classifyHit, Hit, Knocked } from './src/game/hit';
import { KubbWorld } from './src/game/KubbWorld';

type Phase = 'aiming' | 'flying' | 'settled';

/** Below this power a release counts as a cancelled drag, not a throw. */
const MIN_THROW_POWER = 0.05;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export default function App() {
  const [world] = useState(() => new KubbWorld());
  const [phase, setPhase] = useState<Phase>('aiming');
  const [batonsLeft, setBatonsLeft] = useState(BATONS_PER_TURN);
  const [aim, setAim] = useState<Aim | null>(null);
  const [knocked, setKnocked] = useState<Knocked>({ kubbs: 0, king: false });
  // `id` remounts HitEffect so back-to-back hits each replay the animation.
  const [hit, setHit] = useState<{ id: number; hit: Hit } | null>(null);
  const { width, height } = useWindowDimensions();

  const canThrow = phase === 'aiming' && batonsLeft > 0;
  // PanResponder is created once, so it reads the latest values through a ref.
  const live = useRef({ canThrow, width, height });
  live.current = { canThrow, width, height };

  const pan = useMemo(() => {
    const aimFrom = (dx: number, dy: number): Aim => ({
      yaw: clamp(dx / (live.current.width * 0.35), -1, 1),
      power: clamp(-dy / (live.current.height * 0.45), 0, 1),
    });
    return PanResponder.create({
      onStartShouldSetPanResponder: () => live.current.canThrow,
      onPanResponderGrant: () => setAim({ yaw: 0, power: 0 }),
      onPanResponderMove: (_, g) => setAim(aimFrom(g.dx, g.dy)),
      onPanResponderRelease: (_, g) => {
        setAim(null);
        const released = aimFrom(g.dx, g.dy);
        if (!live.current.canThrow || released.power < MIN_THROW_POWER) return;
        world.throwBaton(released);
        setBatonsLeft((n) => n - 1);
        setPhase('flying');
      },
      onPanResponderTerminate: () => setAim(null),
    });
  }, [world]);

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
    world.returnBaton();
    setPhase('aiming');
  };

  const reset = () => {
    world.resetAll();
    setBatonsLeft(BATONS_PER_TURN);
    setKnocked({ kubbs: 0, king: false });
    setHit(null);
    setAim(null);
    setPhase('aiming');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KubbScene world={world} aim={aim} onBatonSettled={onBatonSettled} />
      <View style={StyleSheet.absoluteFill} {...pan.panHandlers} />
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
        {phase === 'aiming' && batonsLeft > 0 && (
          <Text style={styles.hint}>
            {aim
              ? `角度 ${Math.round((aim.yaw * THROW.maxYaw * 180) / Math.PI)}°　強さ ${Math.round(aim.power * 100)}%`
              : '上へドラッグして強さ、左右で狙いを決めて離すと投げます'}
          </Text>
        )}
        {phase === 'flying' && <Text style={styles.hint}>投擲中…</Text>}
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
  bottom: { position: 'absolute', bottom: 48, left: 16, right: 16, alignItems: 'center' },
  hint: {
    // The hint sits over the drag area; let touches pass through to the throw handler.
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
