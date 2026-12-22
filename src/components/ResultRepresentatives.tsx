// The two teams' representatives on the result card (issue #371): the winner big and celebrating, the
// loser smaller and crestfallen, each with the motion set for that character in resultMotion.ts. A draw
// shows both the same size, neither celebrating. The pictures are the menu icons; the motion is plain
// Animated, driven by the same parameters a 3D rig would take.

import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';

import { CHARACTERS, CharacterId } from '../game/characters';
import { LOSE_MOTION, ResultMotion, WIN_MOTION, resultPose } from '../game/resultMotion';
import { Text } from './AppText';
import { characterPicture } from './characterPictures';

const WINNER_SIZE = 128;
const LOSER_SIZE = 84;
/** One loop of the shared clock, seconds; each motion runs at its own tempo within it. */
const LOOP_S = 4;

export function ResultRepresentatives({
  /** Each team's representative: the first member of its squad. */
  representatives,
  /** The winning team, or null for a draw. */
  winner,
  teamName,
  teamColor,
}: {
  representatives: readonly [CharacterId, CharacterId];
  winner: 0 | 1 | null;
  teamName: readonly [string, string];
  teamColor: readonly [string, string];
}) {
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(clock, { toValue: LOOP_S, duration: LOOP_S * 1000, easing: Easing.linear, useNativeDriver: true }),
    );
    anim.start();
    return () => anim.stop();
  }, [clock]);

  // The winner stands on the left, the loser on the right; a draw keeps team order.
  const order: readonly [0 | 1, 0 | 1] = winner === 1 ? [1, 0] : [0, 1];
  return (
    <View style={styles.row} testID="result-representatives">
      {order.map((team) => {
        const id = representatives[team];
        const won = winner === team;
        const motion = winner === null ? LOSE_MOTION[id] : won ? WIN_MOTION[id] : LOSE_MOTION[id];
        const size = winner === null ? LOSER_SIZE : won ? WINNER_SIZE : LOSER_SIZE;
        return (
          <View key={team} style={styles.side} testID={`result-representative-${team}`}>
            <Representative id={id} motion={motion} size={size} clock={clock} dimmed={winner !== null && !won} />
            <Text style={[styles.name, { color: teamColor[team] }]} numberOfLines={1}>
              {CHARACTERS[id].name}
            </Text>
            <Text style={styles.motion} numberOfLines={1}>
              {winner === null ? teamName[team] : motion.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Representative({
  id,
  motion,
  size,
  clock,
  dimmed,
}: {
  id: CharacterId;
  motion: ResultMotion;
  size: number;
  clock: Animated.Value;
  dimmed: boolean;
}) {
  // Sample the pose through the loop and let Animated interpolate between the samples.
  const samples = 32;
  const input = Array.from({ length: samples + 1 }, (_, i) => (LOOP_S * i) / samples);
  const poses = input.map((t) => resultPose(motion, t));
  const lift = clock.interpolate({ inputRange: input, outputRange: poses.map((p) => -p.lift * size) });
  const tilt = clock.interpolate({
    inputRange: input,
    outputRange: poses.map((p) => `${(p.tilt * 180) / Math.PI}deg`),
  });
  const scaleY = clock.interpolate({ inputRange: input, outputRange: poses.map((p) => p.scaleY) });
  return (
    <View style={[styles.stage, { width: size, height: size * 1.15 }]}>
      <Animated.View
        style={{
          transform: [{ translateY: lift }, { rotate: tilt }, { scaleY }],
          opacity: dimmed ? 0.75 : 1,
        }}
      >
        <Image
          source={characterPicture(id)}
          style={{ width: size, height: size, borderRadius: size / 8 }}
          resizeMode="cover"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 28 },
  side: { alignItems: 'center', gap: 2 },
  stage: { alignItems: 'center', justifyContent: 'flex-end' },
  name: { fontSize: 15, fontWeight: '700' },
  motion: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
});
