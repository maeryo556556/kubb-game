import { Canvas, useFrame } from '@react-three/fiber/native';
import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Group } from 'three';

import { CHARACTER_LIST, CHARACTERS, Character, CharacterId, SQUAD_SIZE, Squad, fillSquad } from '../game/characters';
import { Team } from '../game/rules';
import { GROUNDS } from '../game/stages';
import { RANGE_NAME, RATING_KEYS, RATING_NAME, Stats } from '../game/stats';
import { ThrowerModel, ThrowerRig } from './ThrowerModel';

/** A full preview loop: holding, then a throw and its follow-through. */
const DEMO_PERIOD_S = 2.6;
const DEMO_HOLD_S = 1.1;
const PREVIEW_SIZE = 150;
/** How long a character is held before their ratings open instead of picking them. */
const LONG_PRESS_MS = 400;

interface Props {
  /** Teams that people pick for, in order; any other team gets a squad picked for it. */
  pickers: readonly Team[];
  /** What to call each team. */
  teamName: Record<Team, string>;
  teamColor: Record<Team, string>;
  onDone: (squads: Record<Team, Squad>) => void;
  onBack: () => void;
}

/** Each person in turn picks SQUAD_SIZE characters for their team; the order picked is the throwing order. */
export function CharacterSelect({ pickers, teamName, teamColor, onDone, onBack }: Props) {
  /** Squads of the teams that have finished picking, in `pickers` order. */
  const [done, setDone] = useState<Squad[]>([]);
  const [squad, setSquad] = useState<CharacterId[]>([]);
  /** Shown in the preview: the character last tapped. */
  const [shown, setShown] = useState<CharacterId>(CHARACTER_LIST[0].id);
  /** The character whose ratings are open, after a long press. */
  const [detail, setDetail] = useState<CharacterId | null>(null);
  const team = pickers[done.length];
  const color = teamColor[team];
  const full = squad.length === SQUAD_SIZE;

  const toggle = (id: CharacterId) => {
    setShown(id);
    if (squad.includes(id)) setSquad(squad.filter((s) => s !== id));
    else if (!full) setSquad([...squad, id]);
  };
  const confirm = () => {
    const next = [...done, squad];
    if (next.length < pickers.length) {
      setDone(next);
      setSquad([]);
      return;
    }
    const squads = {} as Record<Team, Squad>;
    pickers.forEach((t, i) => (squads[t] = next[i]));
    for (const t of [0, 1] as const) squads[t] ??= fillSquad([], squad);
    onDone(squads);
  };
  const back = () => {
    if (done.length === 0) return onBack();
    setSquad([...done[done.length - 1]]);
    setDone(done.slice(0, -1));
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        <Text style={{ color }}>{teamName[team]}</Text>のチーム
      </Text>
      <Text style={styles.sub}>
        {SQUAD_SIZE}人選んでください。選んだ順に1本ずつ投げます。長押しで能力値を見られます
      </Text>
      <View style={styles.previewRow}>
        <View style={styles.preview}>
          <Canvas camera={{ position: [0.75, 1.1, -2.2], fov: 40 }}>
            <ambientLight intensity={0.7} />
            <directionalLight position={[2, 4, -4]} intensity={1.4} />
            <Turntable character={CHARACTERS[shown]} />
          </Canvas>
        </View>
        <View style={styles.order}>
          {Array.from({ length: SQUAD_SIZE }, (_, i) => {
            const id = squad[i];
            return (
              <View key={i} style={styles.slot}>
                <Text style={[styles.slotNumber, { backgroundColor: id ? color : 'rgba(255,255,255,0.15)' }]}>
                  {i + 1}
                </Text>
                <Text style={styles.slotName} numberOfLines={1}>
                  {id ? CHARACTERS[id].name : '—'}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
      <View style={styles.choices}>
        {CHARACTER_LIST.map((c) => {
          const at = squad.indexOf(c.id);
          return (
            <Pressable
              key={c.id}
              style={[styles.choice, at >= 0 && { borderColor: color }, at < 0 && full && styles.unavailable]}
              onPress={() => toggle(c.id)}
              onLongPress={() => setDetail(c.id)}
              delayLongPress={LONG_PRESS_MS}
              accessibilityHint="長押しで能力値を表示"
            >
              <View style={[styles.swatch, { backgroundColor: c.colors.body, borderColor: c.colors.headwear }]} />
              {/* The longest name, やきゅうせんしゅ, takes a second line rather than being cut. */}
              <Text style={styles.choiceText} numberOfLines={2}>
                {c.name}
              </Text>
              {at >= 0 && <Text style={[styles.badge, { backgroundColor: color }]}>{at + 1}</Text>}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.row}>
        <Pressable style={styles.button} onPress={back}>
          <Text style={styles.buttonText}>戻る</Text>
        </Pressable>
        {full ? (
          <Pressable style={[styles.button, { backgroundColor: color }]} onPress={confirm}>
            <Text style={styles.buttonText}>{done.length + 1 < pickers.length ? '決定' : '試合開始'}</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.button} onPress={() => setSquad(fillSquad(squad))}>
            <Text style={styles.buttonText}>おまかせ（あと{SQUAD_SIZE - squad.length}人）</Text>
          </Pressable>
        )}
      </View>
      {detail && <StatsPopup character={CHARACTERS[detail]} color={color} onClose={() => setDetail(null)} />}
    </View>
  );
}

/** A character's ratings over the select, closed by its button or a tap outside it. */
function StatsPopup({ character, color, onClose }: { character: Character; color: string; onClose: () => void }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="能力値を閉じる">
        {/* A press on the panel itself stays on it rather than reaching the backdrop. */}
        <Pressable style={styles.popup} onPress={() => {}}>
          <View style={styles.popupHeader}>
            <View
              style={[styles.swatch, { backgroundColor: character.colors.body, borderColor: character.colors.headwear }]}
            />
            <Text style={styles.popupTitle}>{character.name}</Text>
          </View>
          <StatsPanel name={character.name} stats={character.stats} color={color} />
          <Pressable style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>閉じる</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** The shown character's six ratings as bars of five, their range and their favorite ground. */
function StatsPanel({ name, stats, color }: { name: string; stats: Stats; color: string }) {
  return (
    <View style={styles.stats} accessibilityLabel={`${name}の能力値`}>
      {RATING_KEYS.map((key) => (
        <View key={key} style={styles.statRow} accessibilityLabel={`${RATING_NAME[key]} ${stats[key]}`}>
          <Text style={styles.statName}>{RATING_NAME[key]}</Text>
          <View style={styles.bar}>
            {[1, 2, 3, 4, 5].map((n) => (
              <View
                key={n}
                style={[styles.pip, n <= stats[key] && { backgroundColor: color }]}
              />
            ))}
          </View>
          <Text style={styles.statValue}>{stats[key]}</Text>
        </View>
      ))}
      <View style={styles.tags}>
        <Text style={styles.tag}>{RANGE_NAME[stats.range]}</Text>
        <Text style={styles.tag}>得意：{stats.favorite ? GROUNDS[stats.favorite].name : 'なし'}</Text>
      </View>
    </View>
  );
}

/** Slowly turns the character and has it throw now and then. */
function Turntable({ character }: { character: Character }) {
  const spin = useRef<Group>(null);
  const rig = useRef<ThrowerRig>(null);
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    camera.lookAt(0, 0.75, 0);
    if (spin.current) spin.current.rotation.y = Math.sin(t * 0.6) * 0.7;
    const phase = t % DEMO_PERIOD_S;
    rig.current?.pose(0, phase < DEMO_HOLD_S ? null : phase - DEMO_HOLD_S);
  });
  return (
    <group ref={spin}>
      <ThrowerModel character={character} rig={rig} />
    </group>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    maxWidth: 360,
  },
  title: { color: '#fff', fontSize: 22, fontWeight: '900' },
  sub: { color: '#fff', fontSize: 13, textAlign: 'center' },
  previewRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  order: { gap: 3, width: 140 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  slotNumber: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    width: 18,
    height: 18,
    lineHeight: 18,
    borderRadius: 9,
    overflow: 'hidden',
    textAlign: 'center',
  },
  slotName: { color: '#fff', fontSize: 12, flexShrink: 1 },
  preview: {
    width: PREVIEW_SIZE,
    height: PREVIEW_SIZE,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#9fd3f5',
  },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  popup: {
    backgroundColor: 'rgba(20,20,20,0.95)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 12,
    width: 300,
  },
  popupHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  popupTitle: { color: '#fff', fontSize: 20, fontWeight: '900' },
  stats: { alignSelf: 'stretch', gap: 3, paddingHorizontal: 8 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statName: { color: '#fff', fontSize: 11, fontWeight: '700', width: 64 },
  bar: { flex: 1, flexDirection: 'row', gap: 3 },
  pip: { flex: 1, height: 8, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)' },
  statValue: { color: '#fff', fontSize: 11, fontWeight: '800', width: 12, textAlign: 'right' },
  tags: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 2 },
  tag: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  choice: {
    alignItems: 'center',
    gap: 4,
    width: 60,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  swatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 4 },
  choiceText: { color: '#fff', fontSize: 9, fontWeight: '700', textAlign: 'center', alignSelf: 'stretch' },
  unavailable: { opacity: 0.4 },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    width: 16,
    height: 16,
    lineHeight: 16,
    borderRadius: 8,
    overflow: 'hidden',
    textAlign: 'center',
  },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
