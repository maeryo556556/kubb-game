import { Canvas, useFrame } from '@react-three/fiber/native';
import { useRef, useState } from 'react';
import { GestureResponderEvent, Modal, StyleSheet, Text, View, Pressable as Inert } from 'react-native';
import { Group } from 'three';

import { CHARACTER_LIST, CHARACTERS, Character, CharacterId, SQUAD_SIZE, Squad, fillSquad } from '../game/characters';
import { dropSlot, moveMember, ratingLines, slotShift, statTags, toggleMember } from '../game/formation';
import { Team } from '../game/rules';
import { Stats } from '../game/stats';
import { NO_BROWSER_PAN } from './PullToThrow';
import { ThrowerModel, ThrowerRig } from './ThrowerModel';
import { Pressable } from './TapPressable';

/** A full preview loop: holding, then a throw and its follow-through. */
const DEMO_PERIOD_S = 2.6;
const DEMO_HOLD_S = 1.1;
const PREVIEW_SIZE = 150;
/** How long a character is held before their ratings open instead of picking them. */
const LONG_PRESS_MS = 400;
/** Height of a throwing-order slot, and the distance from one slot to the next, pixels. */
const SLOT_HEIGHT = 24;
const SLOT_GAP = 3;
const SLOT_PITCH = SLOT_HEIGHT + SLOT_GAP;

interface Props {
  /** Teams that people pick for, in order; any other team gets a squad picked for it. */
  pickers: readonly Team[];
  /** What to call each team. */
  teamName: Record<Team, string>;
  teamColor: Record<Team, string>;
  /** Squads picked before, to pick again from when coming back from the lineup; null starts empty. */
  initial: Record<Team, Squad> | null;
  onDone: (squads: Record<Team, Squad>) => void;
  onBack: () => void;
}

/**
 * Each person in turn picks SQUAD_SIZE characters for their team. The order picked is the throwing order,
 * and dragging a slot changes it. The ratings of the character last tapped show under the slots.
 */
export function CharacterSelect({ pickers, teamName, teamColor, initial, onDone, onBack }: Props) {
  /** Squads of the teams that have finished picking, in `pickers` order. */
  const [done, setDone] = useState<Squad[]>(() => (initial ? pickers.slice(0, -1).map((t) => initial[t]) : []));
  const [squad, setSquad] = useState<CharacterId[]>(() => (initial ? [...initial[pickers[pickers.length - 1]]] : []));
  /** Shown in the preview and the ratings panel: the character or slot last tapped. */
  const [shown, setShown] = useState<CharacterId>(CHARACTER_LIST[0].id);
  /** The character whose ratings are open, after a long press. */
  const [detail, setDetail] = useState<CharacterId | null>(null);
  const team = pickers[done.length];
  const color = teamColor[team];
  const full = squad.length === SQUAD_SIZE;

  const toggle = (id: CharacterId) => {
    setShown(id);
    setSquad(toggleMember(squad, id));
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
        {SQUAD_SIZE}人選んでください。選んだ順に1本ずつ投げます。順番はドラッグで入れ替えられます
      </Text>
      <View style={styles.previewRow}>
        <View style={styles.preview}>
          <Canvas camera={{ position: [0.75, 1.1, -2.2], fov: 40 }}>
            <ambientLight intensity={0.7} />
            <directionalLight position={[2, 4, -4]} intensity={1.4} />
            <Turntable character={CHARACTERS[shown]} />
          </Canvas>
        </View>
        <Slots
          squad={squad}
          focus={shown}
          color={color}
          onFocus={setShown}
          onMove={(from, to) => setSquad(moveMember(squad, from, to))}
        />
      </View>
      <StatsPanel character={CHARACTERS[shown]} color={color} />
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
            <Text style={styles.buttonText}>{done.length + 1 < pickers.length ? '決定' : 'メンバー確認へ'}</Text>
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
        <Inert style={styles.popup} onPress={() => {}}>
          <View style={styles.popupHeader}>
            <View
              style={[styles.swatch, { backgroundColor: character.colors.body, borderColor: character.colors.headwear }]}
            />
            <Text style={styles.popupTitle}>{character.name}</Text>
          </View>
          <StatsBars name={character.name} stats={character.stats} color={color} />
          <Pressable style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>閉じる</Text>
          </Pressable>
        </Inert>
      </Pressable>
    </Modal>
  );
}

interface SlotsProps {
  squad: Squad;
  /** The character whose ratings are showing; their slot is marked. */
  focus: CharacterId;
  color: string;
  onFocus: (id: CharacterId) => void;
  /** A member was dragged from one slot and let go over another. */
  onMove: (from: number, to: number) => void;
}

/**
 * The throwing order. A filled slot can be pressed to show that member's ratings, or dragged up or down
 * to another place in the order, the members in between stepping aside. Touch and mouse alike drag it.
 */
function Slots({ squad, focus, color, onFocus, onMove }: SlotsProps) {
  const [drag, setDrag] = useState<{ from: number; dy: number } | null>(null);
  /** The page y the drag started at, and the drag itself for the release, which may outrun a render. */
  const startY = useRef(0);
  const dragRef = useRef(drag);
  const update = (next: typeof drag) => {
    dragRef.current = next;
    setDrag(next);
  };
  const to = drag ? dropSlot(drag.from, drag.dy, SLOT_PITCH, squad.length) : -1;

  const grant = (i: number, e: GestureResponderEvent) => {
    startY.current = e.nativeEvent.pageY;
    update({ from: i, dy: 0 });
    onFocus(squad[i]);
  };
  const move = (e: GestureResponderEvent) => {
    const d = dragRef.current;
    if (!d) return;
    // The held slot goes no further than the first and last filled slots.
    const dy = e.nativeEvent.pageY - startY.current;
    const min = -d.from * SLOT_PITCH;
    const max = (squad.length - 1 - d.from) * SLOT_PITCH;
    update({ ...d, dy: Math.min(Math.max(dy, min), max) });
  };
  const release = () => {
    const d = dragRef.current;
    update(null);
    if (d) onMove(d.from, dropSlot(d.from, d.dy, SLOT_PITCH, squad.length));
  };

  return (
    <View style={styles.order}>
      {Array.from({ length: SQUAD_SIZE }, (_, i) => {
        const id = squad[i];
        const held = drag?.from === i;
        const shift = !drag ? 0 : held ? to - i : slotShift(i, drag.from, to);
        const offset = held ? drag.dy : shift * SLOT_PITCH;
        const handlers = id && {
          onStartShouldSetResponder: () => true,
          onMoveShouldSetResponder: () => true,
          onResponderTerminationRequest: () => false,
          onResponderGrant: (e: GestureResponderEvent) => grant(i, e),
          onResponderMove: move,
          onResponderRelease: release,
          onResponderTerminate: () => update(null),
        };
        return (
          <View
            key={i}
            style={[
              styles.slot,
              id && styles.filledSlot,
              id === focus && { borderColor: color },
              held && styles.heldSlot,
              { transform: [{ translateY: offset }] },
            ]}
            accessibilityLabel={id ? `${i + 1}番目 ${CHARACTERS[id].name}` : `${i + 1}番目 空き`}
            accessibilityHint={id ? 'ドラッグで投げる順番を入れ替え' : undefined}
            testID={`slot-${i}`}
            {...handlers}
          >
            <Text style={[styles.slotNumber, { backgroundColor: id ? color : 'rgba(255,255,255,0.15)' }]}>
              {/* While dragging, each member is numbered for the place they would throw in if let go now. */}
              {i + shift + 1}
            </Text>
            <Text style={styles.slotName} numberOfLines={1}>
              {id ? CHARACTERS[id].name : '—'}
            </Text>
            {id && <Text style={styles.grip}>≡</Text>}
          </View>
        );
      })}
    </View>
  );
}

/** The ratings of the character last tapped, under the preview and the slots. */
function StatsPanel({ character, color }: { character: Character; color: string }) {
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle} numberOfLines={1}>
        {character.name}の能力値
      </Text>
      <StatsBars name={character.name} stats={character.stats} color={color} />
    </View>
  );
}

/** A character's six ratings as bars of five, their range and their favorite ground. */
function StatsBars({ name, stats, color }: { name: string; stats: Stats; color: string }) {
  return (
    <View style={styles.stats} accessibilityLabel={`${name}の能力値`}>
      {ratingLines(stats).map(({ key, name: rating, value }) => (
        <View key={key} style={styles.statRow} accessibilityLabel={`${rating} ${value}`}>
          <Text style={styles.statName}>{rating}</Text>
          <View style={styles.bar}>
            {[1, 2, 3, 4, 5].map((n) => (
              <View key={n} style={[styles.pip, n <= value && { backgroundColor: color }]} />
            ))}
          </View>
          <Text style={styles.statValue}>{value}</Text>
        </View>
      ))}
      <View style={styles.tags}>
        {statTags(stats).map((tag) => (
          <Text key={tag} style={styles.tag}>
            {tag}
          </Text>
        ))}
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
  order: { gap: SLOT_GAP, width: 150 },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: SLOT_HEIGHT,
    paddingHorizontal: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filledSlot: { backgroundColor: 'rgba(255,255,255,0.08)', cursor: 'pointer', ...NO_BROWSER_PAN },
  heldSlot: { zIndex: 1, backgroundColor: 'rgba(255,255,255,0.25)' },
  grip: { color: 'rgba(255,255,255,0.6)', fontSize: 14, marginLeft: 'auto' },
  panel: {
    alignSelf: 'stretch',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  panelTitle: { color: '#fff', fontSize: 13, fontWeight: '800', textAlign: 'center' },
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
  slotName: { color: '#fff', fontSize: 12, flexShrink: 1, userSelect: 'none' },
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
