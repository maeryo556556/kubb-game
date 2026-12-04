import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GaugeConfig, GaugeRun, readGauge } from '../game/shotGauge';

const BAR_WIDTH = 300;
const BAR_HEIGHT = 26;

interface Props {
  run: GaugeRun;
  config: GaugeConfig;
  /** Called once when the marker runs past the just zone without a second tap. */
  onMissed: (power: number) => void;
}

/** The timing bar. Re-renders itself every frame while a run is in progress. */
export function ShotGauge({ run, config, onMissed }: Props) {
  const [now, setNow] = useState(() => performance.now());
  const missedRef = useRef(onMissed);
  missedRef.current = onMissed;

  useEffect(() => {
    let frame = 0;
    let done = false;
    const tick = () => {
      const t = performance.now();
      const reading = readGauge(run, t, config);
      if (reading.stage === 'missed') {
        if (!done) missedRef.current(reading.power);
        done = true;
        return;
      }
      setNow(t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, config]);

  // The bar spans the overrun past the impact point on the left up to full power on the right.
  const span = 1 + config.overrun;
  const px = (position: number) => ((position + config.overrun) / span) * BAR_WIDTH;
  const reading = readGauge(run, now, config);
  const marker = reading.stage === 'missed' ? -config.overrun : reading.position;
  const locked = reading.stage === 'power' ? null : reading.power;
  const fillTo = locked ?? marker;

  return (
    // The gauge only shows; taps go to the tap-anywhere layer underneath.
    <View style={styles.wrap}>
      <Text style={styles.hint}>
        {reading.stage === 'power' ? `タップでパワー決定　${Math.round(marker * 100)}%` : '緑のゾーンでタップ！'}
      </Text>
      <View style={styles.bar}>
        <View style={[styles.fill, { left: px(0), width: Math.max(0, px(fillTo) - px(0)) }]} />
        <View
          style={[
            styles.just,
            { left: px(-config.justHalfWidth), width: px(config.justHalfWidth) - px(-config.justHalfWidth) },
          ]}
        />
        <View style={[styles.tick, { left: px(0) - 1 }]} />
        {locked !== null && <View style={[styles.lockedMark, { left: px(locked) - 2 }]} />}
        <View style={[styles.marker, { left: px(marker) - 3 }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8, pointerEvents: 'none' },
  hint: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  bar: {
    width: BAR_WIDTH,
    height: BAR_HEIGHT,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 2,
    borderColor: '#fff',
    overflow: 'hidden',
  },
  fill: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#e0662f' },
  just: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#3ddc84' },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: '#fff' },
  lockedMark: { position: 'absolute', top: 0, bottom: 0, width: 4, backgroundColor: '#ffe14d' },
  marker: { position: 'absolute', top: -2, bottom: -2, width: 6, backgroundColor: '#fff', borderRadius: 2 },
});
