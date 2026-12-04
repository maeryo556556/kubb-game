import { Canvas, useFrame } from '@react-three/fiber/native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Group } from 'three';

import { CHARACTER_LIST, CHARACTERS, Character, CharacterId, pickOpponent } from '../game/characters';
import { Team } from '../game/rules';
import { ThrowerModel, armAngle } from './ThrowerModel';

/** A full preview loop: holding, then a throw and its follow-through. */
const DEMO_PERIOD_S = 2.6;
const DEMO_HOLD_S = 1.1;
const PREVIEW_SIZE = 180;

interface Props {
  /** Teams that people pick for, in order; any other team gets a character picked for it. */
  pickers: readonly Team[];
  /** What to call each team. */
  teamName: Record<Team, string>;
  teamColor: Record<Team, string>;
  onDone: (cast: Record<Team, CharacterId>) => void;
  onBack: () => void;
}

/** Each person in turn picks the character who throws for their team. */
export function CharacterSelect({ pickers, teamName, teamColor, onDone, onBack }: Props) {
  const [picked, setPicked] = useState<CharacterId[]>([]);
  const [choice, setChoice] = useState<CharacterId>(CHARACTER_LIST[0].id);
  const team = pickers[picked.length];

  const confirm = () => {
    const next = [...picked, choice];
    if (next.length < pickers.length) {
      setPicked(next);
      setChoice(pickOpponent(choice));
      return;
    }
    const cast = {} as Record<Team, CharacterId>;
    pickers.forEach((t, i) => (cast[t] = next[i]));
    for (const t of [0, 1] as const) cast[t] ??= pickOpponent(choice);
    onDone(cast);
  };
  const back = () => {
    if (picked.length === 0) return onBack();
    setChoice(picked[picked.length - 1]);
    setPicked(picked.slice(0, -1));
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        <Text style={{ color: teamColor[team] }}>{teamName[team]}</Text>のキャラクター
      </Text>
      <Text style={styles.sub}>見た目だけの違いで、投げる強さは同じです</Text>
      <View style={styles.preview}>
        <Canvas camera={{ position: [0.75, 1.1, -2.2], fov: 40 }}>
          <ambientLight intensity={0.7} />
          <directionalLight position={[2, 4, -4]} intensity={1.4} />
          <Turntable character={CHARACTERS[choice]} />
        </Canvas>
      </View>
      <Text style={styles.name}>{CHARACTERS[choice].name}</Text>
      <View style={styles.choices}>
        {CHARACTER_LIST.map((c) => (
          <Pressable
            key={c.id}
            style={[styles.choice, c.id === choice && { borderColor: teamColor[team] }]}
            onPress={() => setChoice(c.id)}
          >
            <View style={[styles.swatch, { backgroundColor: c.colors.body, borderColor: c.colors.headwear }]} />
            <Text style={styles.choiceText}>{c.name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <Pressable style={styles.button} onPress={back}>
          <Text style={styles.buttonText}>戻る</Text>
        </Pressable>
        <Pressable style={[styles.button, { backgroundColor: teamColor[team] }]} onPress={confirm}>
          <Text style={styles.buttonText}>{picked.length + 1 < pickers.length ? '決定' : '試合開始'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Slowly turns the character and has it throw now and then. */
function Turntable({ character }: { character: Character }) {
  const spin = useRef<Group>(null);
  const arm = useRef<Group>(null);
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    camera.lookAt(0, 0.75, 0);
    if (spin.current) spin.current.rotation.y = Math.sin(t * 0.6) * 0.7;
    const phase = t % DEMO_PERIOD_S;
    arm.current?.rotation.set(armAngle(phase < DEMO_HOLD_S ? null : phase - DEMO_HOLD_S), 0, 0);
  });
  return (
    <group ref={spin}>
      <ThrowerModel character={character} arm={arm} />
    </group>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    maxWidth: 360,
  },
  title: { color: '#fff', fontSize: 22, fontWeight: '900' },
  sub: { color: '#fff', fontSize: 13 },
  preview: {
    width: PREVIEW_SIZE,
    height: PREVIEW_SIZE,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#9fd3f5',
  },
  name: { color: '#fff', fontSize: 18, fontWeight: '800' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  choice: {
    alignItems: 'center',
    gap: 4,
    width: 74,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  swatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 4 },
  choiceText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
