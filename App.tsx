import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AimControls, Setup } from './src/components/AimControls';
import { HitEffect } from './src/components/HitEffect';
import { KubbScene } from './src/components/KubbScene';
import { ShotGauge } from './src/components/ShotGauge';
import { TouchDown } from './src/components/TouchDown';
import { Aim, BATONS_PER_TURN, INITIAL_AIM } from './src/game/court';
import { classifyHit, Hit, Knocked } from './src/game/hit';
import { KubbWorld } from './src/game/KubbWorld';
import { GAUGE_NORMAL, GaugeRun, judgeTiming, readGauge, ShotResult, Timing } from './src/game/shotGauge';

type Phase = 'aiming' | 'flying' | 'settled';

const GAUGE = GAUGE_NORMAL;

const TIMING_LABEL: Record<Timing, string> = {
  just: 'ジャスト！',
  early: '早い！ 左へそれた',
  late: '遅い！ 右へそれた',
};

export default function App() {
  const [world] = useState(() => new KubbWorld());
  const [phase, setPhase] = useState<Phase>('aiming');
  const [batonsLeft, setBatonsLeft] = useState(BATONS_PER_TURN);
  const [setup, setSetup] = useState<Setup>({ x: INITIAL_AIM.x, yaw: INITIAL_AIM.yaw, pitch: INITIAL_AIM.pitch });
  /** The power the preview assumes before the gauge runs: the last throw's, so the arc shows what to expect. */
  const [expectedPower, setExpectedPower] = useState(INITIAL_AIM.power);
  const [gauge, setGauge] = useState<GaugeRun | null>(null);
  const [shot, setShot] = useState<ShotResult | null>(null);
  const [knocked, setKnocked] = useState<Knocked>({ kubbs: 0, king: false });
  // `id` remounts HitEffect so back-to-back hits each replay the animation.
  const [hit, setHit] = useState<{ id: number; hit: Hit } | null>(null);

  const canThrow = phase === 'aiming' && batonsLeft > 0;

  useEffect(() => world.standAt(setup.x), [world, setup.x]);

  // The 3D scene reads the preview every frame; this ref hands it the latest state without re-rendering it.
  const live = useRef({ setup, expectedPower, gauge, canThrow });
  live.current = { setup, expectedPower, gauge, canThrow };
  const preview = useCallback((): Aim | null => {
    const { setup, expectedPower, gauge, canThrow } = live.current;
    if (!canThrow) return null;
    let power = expectedPower;
    if (gauge) {
      const reading = readGauge(gauge, performance.now(), GAUGE);
      power = reading.stage === 'power' ? reading.position : reading.power;
    }
    return { ...setup, power: Math.min(1, Math.max(0, power)) };
  }, []);

  const release = (result: ShotResult) => {
    setGauge(null);
    setShot(result);
    setExpectedPower(result.power);
    world.throwBaton({ ...setup, yaw: setup.yaw + result.errorYaw, power: result.power });
    setBatonsLeft((n) => n - 1);
    setPhase('flying');
  };

  /** One button drives the whole shot: start the gauge, lock the power, then hit the just zone. */
  const tap = () => {
    if (!canThrow) return;
    const now = performance.now();
    if (!gauge) {
      setShot(null);
      setGauge({ startedAt: now });
      return;
    }
    const reading = readGauge(gauge, now, GAUGE);
    if (reading.stage === 'power') {
      setGauge({ ...gauge, power: { value: reading.position, at: now } });
    } else if (reading.stage === 'accuracy') {
      release(judgeTiming(reading.power, reading.position, GAUGE));
    } else {
      release(judgeTiming(reading.power, null, GAUGE));
    }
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
    setShot(null);
    world.returnBaton();
    setPhase('aiming');
  };

  const reset = () => {
    world.resetAll();
    setBatonsLeft(BATONS_PER_TURN);
    setKnocked({ kubbs: 0, king: false });
    setHit(null);
    setShot(null);
    setGauge(null);
    setPhase('aiming');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KubbScene world={world} preview={preview} onBatonSettled={onBatonSettled} />
      {/* While the gauge runs, a tap anywhere counts, as in golf games. */}
      {gauge && <TouchDown style={StyleSheet.absoluteFill} onDown={tap} />}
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
        {shot && phase !== 'aiming' && (
          <Text style={[styles.hint, shot.timing === 'just' && styles.just]}>
            {TIMING_LABEL[shot.timing]}　パワー {Math.round(shot.power * 100)}%
          </Text>
        )}
        {canThrow && !gauge && <AimControls setup={setup} onChange={setSetup} />}
        {canThrow && gauge && (
          <ShotGauge run={gauge} config={GAUGE} onMissed={(power) => release(judgeTiming(power, null, GAUGE))} />
        )}
        {canThrow && !gauge && (
          <TouchDown style={[styles.button, styles.primary, styles.shotButton]} onDown={tap}>
            <Text style={styles.buttonText}>ショット！</Text>
          </TouchDown>
        )}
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
    // While the gauge runs, the hint sits over the tap-anywhere area; let touches through.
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
  shotButton: { paddingHorizontal: 48, paddingVertical: 14 },
  just: { backgroundColor: 'rgba(30,150,80,0.85)', fontWeight: '700' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
