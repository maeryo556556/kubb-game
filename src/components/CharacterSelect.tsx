import { Canvas, useFrame } from '@react-three/fiber/native';
import { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Group } from 'three';

import { Text } from './AppText';
import { CHARACTER_LIST, CHARACTERS, Character, CharacterId, SQUAD_SIZE, Squad, fillSquad } from '../game/characters';
import { dropSlot, moveMember, orderSlots, ratingLines, slotShift, statTags, toggleMember } from '../game/formation';
import { Team } from '../game/rules';
import { Stats } from '../game/stats';
import { THROW_KIND } from './ThrowKindBanner';
import { NO_BROWSER_PAN } from './PullToThrow';
import { ThrowerModel, ThrowerRig } from './ThrowerModel';
import { Pressable } from './TapPressable';

/** The focused character's throw: holding, then a throw and its follow-through. */
const DEMO_PERIOD_S = 2.6;
const DEMO_HOLD_S = 1.1;
/** How long a card is held to show its ratings without picking or dropping it. */
const LONG_PRESS_MS = 400;
/** The widest the slots and the cards get, pixels, and the room the screen and the card's padding take. */
const MAX_WIDTH = 336;
const SIDE_ROOM = 56;
const SLOT_GAP = 5;
const SLOT_HEIGHT = 74;
const CARD_GAP = 8;
const COLUMNS = 3;
/** Height of the name under a card's model, pixels. */
const CARD_LABEL = 30;
/** How far a slot moves before it is being dragged rather than tapped, pixels. */
const TAP_SLOP = 6;
/** Height of a thrower model with its headwear, metres: it fills most of its card. */
const MODEL_HEIGHT = 1.75;

/** Where the slots and the cards go on a screen `screenWidth` wide. */
function layoutFor(screenWidth: number) {
  const width = Math.min(MAX_WIDTH, screenWidth - SIDE_ROOM);
  const slot = (width - SLOT_GAP * (SQUAD_SIZE - 1)) / SQUAD_SIZE;
  const card = (width - CARD_GAP * (COLUMNS - 1)) / COLUMNS;
  const model = card * 0.95;
  const rows = Math.ceil(CHARACTER_LIST.length / COLUMNS);
  const cardHeight = model + CARD_LABEL;
  return {
    width,
    slot,
    slotPitch: slot + SLOT_GAP,
    card,
    model,
    /** Pixels per metre in the cards' canvas. */
    zoom: (model * 0.92) / MODEL_HEIGHT,
    cardHeight,
    gridHeight: rows * cardHeight + (rows - 1) * CARD_GAP,
  };
}
type Layout = ReturnType<typeof layoutFor>;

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
 * Each person in turn picks SQUAD_SIZE characters for their team (issue #159). The throwing order is the row of
 * slots at the top: a tapped card takes the first empty slot, a tapped slot or a picked card tapped again drops its
 * member, and a slot dragged sideways changes the order. The ratings of the character last tapped show at the bottom.
 */
export function CharacterSelect({ pickers, teamName, teamColor, initial, onDone, onBack }: Props) {
  /** Squads of the teams that have finished picking, in `pickers` order. */
  const [done, setDone] = useState<Squad[]>(() => (initial ? pickers.slice(0, -1).map((t) => initial[t]) : []));
  const [squad, setSquad] = useState<CharacterId[]>(() => (initial ? [...initial[pickers[pickers.length - 1]]] : []));
  /** Shown in the ratings panel and throwing on its card: the character last tapped. */
  const [shown, setShown] = useState<CharacterId>(() => squad[0] ?? CHARACTER_LIST[0].id);
  const layout = layoutFor(useWindowDimensions().width);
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
      <Text style={styles.sub}>投げる順に{SQUAD_SIZE}人選ぶ・スロットは横ドラッグで入れ替え、タップで外す</Text>
      <Slots
        squad={squad}
        focus={shown}
        color={color}
        layout={layout}
        onFocus={setShown}
        onMove={(from, to) => setSquad(moveMember(squad, from, to))}
        onRemove={(i) => setSquad(toggleMember(squad, squad[i]))}
      />
      <Cards squad={squad} focus={shown} color={color} layout={layout} onTap={toggle} onFocus={setShown} />
      <StatsPanel character={CHARACTERS[shown]} picked={squad.includes(shown)} color={color} />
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
    </View>
  );
}

interface SlotsProps {
  squad: Squad;
  /** The character whose ratings are showing; their slot is marked. */
  focus: CharacterId;
  color: string;
  layout: Layout;
  onFocus: (id: CharacterId) => void;
  /** A member was dragged from one slot and let go over another. */
  onMove: (from: number, to: number) => void;
  /** A filled slot was tapped. */
  onRemove: (slot: number) => void;
}

/**
 * The throwing order, a row of SQUAD_SIZE slots numbered from 1, the inkaster's tagged. A filled slot can be dragged
 * sideways to another place in the order, the members in between stepping aside, or tapped to drop its member.
 * Touch and mouse alike drag it.
 */
function Slots({ squad, focus, color, layout, onFocus, onMove, onRemove }: SlotsProps) {
  const [drag, setDrag] = useState<{ from: number; dx: number; moved: boolean } | null>(null);
  /** The page x the drag started at, and the drag itself for the release, which may outrun a render. */
  const startX = useRef(0);
  const dragRef = useRef(drag);
  const update = (next: typeof drag) => {
    dragRef.current = next;
    setDrag(next);
  };
  const pitch = layout.slotPitch;
  const to = drag ? dropSlot(drag.from, drag.dx, pitch, squad.length) : -1;

  const grant = (i: number, e: GestureResponderEvent) => {
    startX.current = e.nativeEvent.pageX;
    update({ from: i, dx: 0, moved: false });
    onFocus(squad[i]);
  };
  const move = (e: GestureResponderEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.nativeEvent.pageX - startX.current;
    // The held slot goes no further than the first and last filled slots.
    const min = -d.from * pitch;
    const max = (squad.length - 1 - d.from) * pitch;
    update({ ...d, dx: Math.min(Math.max(dx, min), max), moved: d.moved || Math.abs(dx) > TAP_SLOP });
  };
  const release = () => {
    const d = dragRef.current;
    update(null);
    if (!d) return;
    if (!d.moved) onRemove(d.from);
    else onMove(d.from, dropSlot(d.from, d.dx, pitch, squad.length));
  };

  return (
    <View style={[styles.slots, { width: layout.width }]}>
      {orderSlots(squad).map((member, i) => {
        const held = drag?.from === i;
        const shift = !drag?.moved ? 0 : held ? to - i : slotShift(i, drag.from, to);
        const offset = held && drag.moved ? drag.dx : shift * pitch;
        const handlers = member && {
          onStartShouldSetResponder: () => true,
          onMoveShouldSetResponder: () => true,
          onResponderTerminationRequest: () => false,
          onResponderGrant: (e: GestureResponderEvent) => grant(i, e),
          onResponderMove: move,
          onResponderRelease: release,
          onResponderTerminate: () => update(null),
        };
        const c = member && CHARACTERS[member.id];
        return (
          <View
            key={i}
            style={[
              styles.slot,
              { width: layout.slot },
              c && styles.filledSlot,
              member?.id === focus && { borderColor: color },
              held && styles.heldSlot,
              { transform: [{ translateX: offset }] },
            ]}
            accessibilityRole={c ? 'button' : undefined}
            accessibilityLabel={
              c ? `${i + 1}番目 ${c.name}${member.inkaster ? ' インカスト担当' : ''}` : `${i + 1}番目 あき`
            }
            accessibilityHint={c ? 'タップで外す・横ドラッグで投げる順番を入れ替え' : undefined}
            testID={`slot-${i}`}
            {...handlers}
          >
            <Text style={[styles.slotNumber, { backgroundColor: c ? color : 'rgba(255,255,255,0.15)' }]}>
              {/* While dragging, each member is numbered for the place they would throw in if let go now. */}
              {i + shift + 1}
            </Text>
            {c ? (
              <>
                <View style={[styles.swatch, { backgroundColor: c.colors.body, borderColor: c.colors.headwear }]} />
                {/* The longest name, やきゅうせんしゅ, takes a second line rather than being cut. */}
                <Text style={styles.slotName} numberOfLines={2}>
                  {c.name}
                </Text>
                {member.inkaster && (
                  <Text style={styles.inkastTag} numberOfLines={1}>
                    インカスト
                  </Text>
                )}
              </>
            ) : (
              <Text style={styles.empty}>あき</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

interface CardsProps {
  squad: Squad;
  focus: CharacterId;
  color: string;
  layout: Layout;
  onTap: (id: CharacterId) => void;
  onFocus: (id: CharacterId) => void;
}

/**
 * Every character as a large card with their 3D model, COLUMNS to a row. Tapping one picks it into the first empty
 * slot, or drops it if it is picked; holding one shows its ratings only. The models are all drawn in one canvas
 * under the cards, each where its card is, so that the screen holds a single 3D view.
 */
function Cards({ squad, focus, color, layout, onTap, onFocus }: CardsProps) {
  const full = squad.length === SQUAD_SIZE;
  return (
    <View style={{ width: layout.width, height: layout.gridHeight }}>
      <View style={styles.models}>
        <Canvas orthographic camera={{ position: [0, 0, 10], zoom: layout.zoom }}>
          <ambientLight intensity={0.8} />
          <directionalLight position={[-2, 4, 4]} intensity={1.4} />
          {CHARACTER_LIST.map((c, i) => (
            <CardModel key={c.id} character={c} at={modelSpot(i, layout)} active={c.id === focus} />
          ))}
        </Canvas>
      </View>
      <View style={styles.cards}>
        {CHARACTER_LIST.map((c) => {
          const at = squad.indexOf(c.id);
          return (
            <Pressable
              key={c.id}
              style={[
                styles.choice,
                { width: layout.card, height: layout.cardHeight },
                c.id === focus && styles.focusedChoice,
                at >= 0 && { borderColor: color },
                at < 0 && full && styles.unavailable,
              ]}
              onPress={() => onTap(c.id)}
              onLongPress={() => onFocus(c.id)}
              delayLongPress={LONG_PRESS_MS}
              accessibilityLabel={`${c.name}${at >= 0 ? ` ${at + 1}番目` : ''}`}
              accessibilityHint={at >= 0 ? 'タップで外す' : '長押しで能力値だけ表示'}
              testID={`card-${c.id}`}
            >
              <Text style={[styles.choiceText, at < 0 && full && styles.unavailableText]} numberOfLines={2}>
                {c.name}
              </Text>
              {at >= 0 && <Text style={[styles.badge, { backgroundColor: color }]}>{at + 1}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Where the feet of the model on card `i` go in the canvas, in the units its camera draws, origin at the centre. */
function modelSpot(i: number, layout: Layout): [number, number] {
  const { zoom } = layout;
  const col = i % COLUMNS;
  const row = Math.floor(i / COLUMNS);
  const x = col * (layout.card + CARD_GAP) + layout.card / 2;
  const feet = row * (layout.cardHeight + CARD_GAP) + layout.model * 0.97;
  return [(x - layout.width / 2) / zoom, (layout.gridHeight / 2 - feet) / zoom];
}

/** A character turned three quarters towards the camera; the focused one sways and throws now and then. */
function CardModel({ character, at, active }: { character: Character; at: [number, number]; active: boolean }) {
  const spin = useRef<Group>(null);
  const rig = useRef<ThrowerRig>(null);
  const was = useRef(active);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (active) {
      if (spin.current) spin.current.rotation.y = Math.PI + 0.5 + Math.sin(t * 0.6) * 0.5;
      const phase = t % DEMO_PERIOD_S;
      rig.current?.pose(0, phase < DEMO_HOLD_S ? null : phase - DEMO_HOLD_S);
    } else if (was.current) {
      // Back to standing still, holding the baton, once no longer focused.
      if (spin.current) spin.current.rotation.y = Math.PI + 0.5;
      rig.current?.pose(0, null);
    }
    was.current = active;
  });
  return (
    <group position={[at[0], at[1], 0]}>
      {/* Models face -Z; turned about, and a little aside, they face the camera three quarters on. */}
      <group ref={spin} rotation-y={Math.PI + 0.5}>
        <ThrowerModel character={character} rig={rig} />
      </group>
    </group>
  );
}

/** The ratings of the character last tapped, large, under the cards. */
function StatsPanel({ character, picked, color }: { character: Character; picked: boolean; color: string }) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <View
          style={[styles.swatch, { backgroundColor: character.colors.body, borderColor: character.colors.headwear }]}
        />
        <Text style={styles.panelTitle} numberOfLines={1}>
          {character.name}
        </Text>
        {picked && <Text style={[styles.pickedTag, { backgroundColor: color }]}>選択中</Text>}
      </View>
      <StatsBars name={character.name} stats={character.stats} color={color} />
    </View>
  );
}

/** A character's six ratings as bars of five, then their range and their favorite ground. */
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    maxWidth: MAX_WIDTH + 32,
  },
  title: { color: '#fff', fontSize: 22 },
  sub: { color: '#fff', fontSize: 12, textAlign: 'center' },
  slots: { flexDirection: 'row', gap: SLOT_GAP },
  slot: {
    alignItems: 'center',
    gap: 3,
    height: SLOT_HEIGHT,
    paddingTop: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.25)',
  },
  filledSlot: {
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.1)',
    cursor: 'pointer',
    ...NO_BROWSER_PAN,
  },
  heldSlot: { zIndex: 1, backgroundColor: 'rgba(255,255,255,0.28)' },
  slotNumber: {
    color: '#fff',
    fontSize: 11,
    width: 18,
    height: 18,
    lineHeight: 18,
    borderRadius: 9,
    overflow: 'hidden',
    textAlign: 'center',
  },
  slotName: { color: '#fff', fontSize: 9, textAlign: 'center', alignSelf: 'stretch', userSelect: 'none' },
  empty: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 8, userSelect: 'none' },
  inkastTag: {
    position: 'absolute',
    bottom: -7,
    color: '#fff',
    fontSize: 8,
    lineHeight: 12,
    paddingHorizontal: 3,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: THROW_KIND.inkast.color,
    userSelect: 'none',
  },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 3 },
  models: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: CARD_GAP },
  choice: {
    justifyContent: 'flex-end',
    paddingBottom: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  focusedChoice: { backgroundColor: 'rgba(255,255,255,0.07)' },
  choiceText: { color: '#fff', fontSize: 11, textAlign: 'center', lineHeight: 13 },
  // The model shows through the card from the canvas under it, so a shade over it dims both.
  unavailable: { backgroundColor: 'rgba(20,20,20,0.6)' },
  unavailableText: { opacity: 0.5 },
  badge: {
    position: 'absolute',
    top: 4,
    left: 4,
    color: '#fff',
    fontSize: 12,
    width: 20,
    height: 20,
    lineHeight: 20,
    borderRadius: 10,
    overflow: 'hidden',
    textAlign: 'center',
  },
  panel: {
    alignSelf: 'stretch',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  panelTitle: { color: '#fff', fontSize: 17, flexShrink: 1 },
  pickedTag: {
    color: '#fff',
    fontSize: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    overflow: 'hidden',
  },
  stats: { alignSelf: 'stretch', gap: 5, paddingHorizontal: 12 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statName: { color: '#fff', fontSize: 13, width: 100 },
  bar: { flex: 1, flexDirection: 'row', gap: 3 },
  pip: { flex: 1, height: 11, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)' },
  statValue: { color: '#fff', fontSize: 13, width: 14, textAlign: 'right' },
  tags: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 4 },
  tag: {
    color: '#fff',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  buttonText: { color: '#fff', fontSize: 16 },
});
