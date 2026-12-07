import { Canvas, useFrame } from '@react-three/fiber/native';
import { useLayoutEffect, useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Box3, Group, Vector3 } from 'three';

import { Text } from './AppText';
import { CHARACTER_LIST, CHARACTERS, Character, CharacterId, SQUAD_SIZE, Squad, fillSquad } from '../game/characters';
import { StatTag, dropSlot, moveMember, orderSlots, ratingLines, slotShift, statTags, toggleMember } from '../game/formation';
import { Team } from '../game/rules';
import { GroundId } from '../game/stages';
import { Range, STANDARD_STATS, Stats } from '../game/stats';
import { CELL, faceGrid, oneLineFontSize } from './faceGrid';
import { THROW_KIND } from './ThrowKindBanner';
import { NO_BROWSER_PAN } from './PullToThrow';
import { ThrowerHead } from './ThrowerModel';
import { bake } from './bake';
import { HEAD } from './thrower/rig';
import { Pressable } from './TapPressable';

/** How long a face is held to show its ratings without picking or dropping it. */
const LONG_PRESS_MS = 400;
/** The widest the slots and the faces get, pixels, and the room the screen and the card's padding take. */
const MAX_WIDTH = 360;
const SIDE_ROOM = 44;
const SLOT_GAP = 4;
const SLOT_HEIGHT = 66;
/** Height of everything on the screen but the faces (margins, title, slots, ratings, buttons, gaps), measured on web. */
const CHROME_HEIGHT = 480;
/** How far a slot moves before it is being dragged rather than tapped, pixels. */
const TAP_SLOP = 6;
/** The head fills this share of its icon's width; tall or wide headwear shrinks to fit inside FACE_FIT of it. */
const FACE_SHARE = 0.55;
const FACE_FIT = 0.92;
/** Turned a little aside, a face shows its features and its headwear's shape. */
const FACE_TURN = Math.PI + 0.35;

/** Where the slots and the faces go on a screen `screen` in size. */
function layoutFor(screen: { width: number; height: number }) {
  const width = Math.min(MAX_WIDTH, screen.width - SIDE_ROOM);
  const slot = (width - SLOT_GAP * (SQUAD_SIZE - 1)) / SQUAD_SIZE;
  const grid = faceGrid(CHARACTER_LIST.length, width, screen.height - CHROME_HEIGHT);
  return {
    width,
    slot,
    slotPitch: slot + SLOT_GAP,
    grid,
    /** Pixels per metre in the faces' canvas. */
    zoom: (grid.icon * FACE_SHARE) / (HEAD.radius * 2),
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
 * Each person in turn picks SQUAD_SIZE characters for their team (issues #159, #163). The throwing order is the row
 * of slots at the top: a tapped face takes the first empty slot, a picked face tapped again drops its member, and a
 * slot dragged sideways changes the order; a tapped slot only shows its member. The ratings of the character last
 * tapped show at the bottom, and nobody's while none is.
 */
export function CharacterSelect({ pickers, teamName, teamColor, initial, onDone, onBack }: Props) {
  /** Squads of the teams that have finished picking, in `pickers` order. */
  const [done, setDone] = useState<Squad[]>(() => (initial ? pickers.slice(0, -1).map((t) => initial[t]) : []));
  const [squad, setSquad] = useState<CharacterId[]>(() => (initial ? [...initial[pickers[pickers.length - 1]]] : []));
  /** Shown in the ratings panel and turning its head in its icon: the character last tapped, or null for none. */
  const [shown, setShown] = useState<CharacterId | null>(null);
  const layout = layoutFor(useWindowDimensions());
  const team = pickers[done.length];
  const color = teamColor[team];
  const full = squad.length === SQUAD_SIZE;

  const toggle = (id: CharacterId) => {
    // A face tapped to drop its member is no longer selected, so the panel empties.
    setShown(squad.includes(id) ? null : id);
    setSquad(toggleMember(squad, id));
  };
  const confirm = () => {
    const next = [...done, squad];
    if (next.length < pickers.length) {
      setDone(next);
      setSquad([]);
      setShown(null);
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
    setShown(null);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        <Text style={{ color }}>{teamName[team]}</Text>のチーム
      </Text>
      <Text style={styles.sub}>投げる順に{SQUAD_SIZE}人選ぶ・横ドラッグで入れ替え・顔の再タップで外す</Text>
      <Slots
        squad={squad}
        focus={shown}
        color={color}
        layout={layout}
        onFocus={setShown}
        onMove={(from, to) => setSquad(moveMember(squad, from, to))}
      />
      <Faces squad={squad} focus={shown} color={color} layout={layout} onTap={toggle} onFocus={setShown} />
      <StatsPanel character={shown && CHARACTERS[shown]} picked={!!shown && squad.includes(shown)} color={color} />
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
  /** The character whose ratings are showing, if any; their slot is marked. */
  focus: CharacterId | null;
  color: string;
  layout: Layout;
  onFocus: (id: CharacterId) => void;
  /** A member was dragged from one slot and let go over another. */
  onMove: (from: number, to: number) => void;
}

/**
 * The throwing order, a row of SQUAD_SIZE slots numbered from 1, the inkaster's tagged. A filled slot can be dragged
 * sideways to another place in the order, the members in between stepping aside, or tapped to show its member's
 * ratings; it never drops its member (issue #163). Touch and mouse alike drag it.
 */
function Slots({ squad, focus, color, layout, onFocus, onMove }: SlotsProps) {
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
    // A tap only focused the member, on grant.
    if (d?.moved) onMove(d.from, dropSlot(d.from, d.dx, pitch, squad.length));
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
              c ? `${i + 1}番目 ${c.name}${member.inkaster ? ' インカスト担当' : ''}` : `${i + 1}番目 空き`
            }
            accessibilityHint={c ? 'タップで能力値を表示・横ドラッグで投げる順番を入れ替え' : undefined}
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
                <Text
                  style={[styles.slotName, { fontSize: oneLineFontSize(c.name, layout.slot - 6, 10) }]}
                  numberOfLines={1}
                >
                  {c.name}
                </Text>
                {member.inkaster && (
                  <Text style={styles.inkastTag} numberOfLines={1}>
                    インカスト
                  </Text>
                )}
              </>
            ) : (
              <Text style={styles.empty}>空き</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

interface FacesProps {
  squad: Squad;
  focus: CharacterId | null;
  color: string;
  layout: Layout;
  onTap: (id: CharacterId) => void;
  onFocus: (id: CharacterId) => void;
}

/**
 * Every character as a face icon with their name, in a grid that takes more, smaller columns as the roster grows
 * (see faceGrid). Tapping one picks it into the first empty slot, or drops it if it is picked; holding one shows its
 * ratings only. The faces are the models' own heads, all drawn in one canvas under the icons, each where its icon is,
 * so that the screen holds a single 3D view.
 */
function Faces({ squad, focus, color, layout, onTap, onFocus }: FacesProps) {
  const full = squad.length === SQUAD_SIZE;
  const { grid } = layout;
  return (
    <View style={{ width: layout.width, height: grid.height }}>
      <View style={styles.models}>
        <Canvas orthographic camera={{ position: [0, 0, 10], zoom: layout.zoom }}>
          <ambientLight intensity={0.9} />
          <directionalLight position={[-2, 3, 4]} intensity={1.4} />
          {CHARACTER_LIST.map((c, i) => (
            <FaceIcon
              key={c.id}
              character={c}
              at={faceSpot(i, layout)}
              fit={(grid.icon * FACE_FIT) / layout.zoom}
              active={c.id === focus}
            />
          ))}
        </Canvas>
      </View>
      <View style={styles.faces}>
        {CHARACTER_LIST.map((c) => {
          const at = squad.indexOf(c.id);
          return (
            <Pressable
              key={c.id}
              style={{ width: grid.icon }}
              onPress={() => onTap(c.id)}
              onLongPress={() => onFocus(c.id)}
              delayLongPress={LONG_PRESS_MS}
              accessibilityLabel={`${c.name}${at >= 0 ? ` ${at + 1}番目` : ''}`}
              accessibilityHint={at >= 0 ? 'タップで外す' : '長押しで能力値だけ表示'}
              testID={`card-${c.id}`}
            >
              <View
                style={[
                  styles.icon,
                  { height: grid.icon },
                  c.id === focus && styles.focusedIcon,
                  at >= 0 && { borderColor: color },
                  at < 0 && full && styles.unavailable,
                ]}
              >
                {at >= 0 && <Text style={[styles.badge, { backgroundColor: color }]}>{at + 1}</Text>}
              </View>
              <Text
                style={[
                  styles.faceName,
                  { fontSize: oneLineFontSize(c.name, grid.icon, 11) },
                  at < 0 && full && styles.unavailableText,
                ]}
                numberOfLines={1}
              >
                {c.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Where the middle of icon `i` is in the canvas, in the units its camera draws, origin at the centre. */
function faceSpot(i: number, layout: Layout): [number, number] {
  const { zoom, grid } = layout;
  const col = i % grid.columns;
  const row = Math.floor(i / grid.columns);
  const x = col * (grid.icon + CELL.gap) + grid.icon / 2;
  const y = row * (grid.icon + CELL.label + CELL.gap) + grid.icon / 2;
  return [(x - layout.width / 2) / zoom, (grid.height / 2 - y) / zoom];
}

/**
 * A character's head at `at`, centred on its headwear and all, shrunk only if wider or taller than `fit` metres
 * (a chef's hat, a farmer's brim). The focused one turns its head from side to side.
 */
function FaceIcon({ character, at, fit, active }: { character: Character; at: [number, number]; fit: number; active: boolean }) {
  const frame = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const head = useRef<Group>(null);
  // The head holds still within its icon, so it is baked: its parts drawn in few meshes (issue #142, #165).
  useLayoutEffect(() => bake(head.current!), [character]);
  useLayoutEffect(() => {
    const g = frame.current!;
    g.scale.setScalar(1);
    g.position.set(0, 0, 0);
    g.parent!.updateWorldMatrix(true, true);
    const box = new Box3().setFromObject(g);
    const size = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3()).sub(g.parent!.getWorldPosition(new Vector3()));
    const scale = Math.min(1, fit / size.x, fit / size.y);
    g.scale.setScalar(scale);
    g.position.set(-centre.x * scale, -centre.y * scale, 0);
  }, [character, fit]);
  const was = useRef(active);
  useFrame(({ clock }) => {
    if (!spin.current) return;
    if (active) spin.current.rotation.y = FACE_TURN + Math.sin(clock.elapsedTime * 1.2) * 0.35;
    else if (was.current) spin.current.rotation.y = FACE_TURN;
    was.current = active;
  });
  return (
    <group position={[at[0], at[1], 0]}>
      <group ref={frame}>
        {/* Models face -Z; turned about, the face looks at the camera. */}
        <group ref={spin} rotation-y={FACE_TURN}>
          <group ref={head}>
            <ThrowerHead character={character} />
          </group>
        </group>
      </group>
    </group>
  );
}

/** Range chips' colors: rose close in, blue far out, violet between (issue #163). */
const RANGE_TAG: Record<Range, { bg: string; fg: string }> = {
  short: { bg: '#c9415d', fg: '#fff' },
  allround: { bg: '#8a5cc9', fg: '#fff' },
  long: { bg: '#2f7bd0', fg: '#fff' },
};
/** Favorite-ground chips' colors, each after its ground; grey for none. */
const GROUND_TAG: Record<GroundId | 'none', { bg: string; fg: string }> = {
  grass: { bg: '#3f9a3a', fg: '#fff' },
  sand: { bg: '#e0c27a', fg: '#3b2a0a' },
  snow: { bg: '#e8f0f8', fg: '#2f5d8a' },
  soil: { bg: '#8c6440', fg: '#fff' },
  none: { bg: 'rgba(255,255,255,0.15)', fg: '#fff' },
};

function tagColors(tag: StatTag) {
  return tag.kind === 'range' ? RANGE_TAG[tag.range] : GROUND_TAG[tag.ground ?? 'none'];
}

/**
 * The ratings of the character last tapped, large, under the faces. With nobody tapped it is left blank at the
 * same height, so the screen does not jump when someone is (issue #163).
 */
function StatsPanel({ character, picked, color }: { character: Character | null; picked: boolean; color: string }) {
  if (!character) {
    return (
      <View style={styles.panel} aria-hidden importantForAccessibility="no-hide-descendants" testID="stats-empty">
        {/* Laid out like a real panel but never shown, only to hold the panel's height. */}
        <View style={styles.hidden}>
          <View style={styles.panelHeader}>
            <View style={styles.swatch} />
            <Text style={styles.panelTitle}> </Text>
          </View>
          <StatsBars name="" stats={null} color={color} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.panel} testID="stats-panel">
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

/** The most a rating can be: the bar's full length. */
const RATING_MAX = 5;

/**
 * A character's six ratings, each as one unbroken bar filled to its value and ticked at every point, with no numbers
 * (issue #163); then their range and their favorite ground as colored chips.
 */
function StatsBars({ name, stats, color }: { name: string; stats: Stats | null; color: string }) {
  // With nobody shown, the bars are empty and the chips hold no words, only their room.
  const tags: { key: string; label: string; bg?: string; fg?: string }[] = stats
    ? statTags(stats).map((tag) => ({ key: tag.kind, label: tag.label, ...tagColors(tag) }))
    : [{ key: 'range', label: '\u00a0' }];
  return (
    <View style={styles.stats} accessibilityLabel={`${name}の能力値`}>
      {ratingLines(stats ?? STANDARD_STATS).map(({ key, name: rating, value }) => (
        <View key={key} style={styles.statRow} accessibilityLabel={`${rating} ${value}`}>
          <Text style={styles.statName}>{rating}</Text>
          <View style={styles.bar} testID={`bar-${key}`}>
            {stats && <View style={[styles.fill, { width: `${(value / RATING_MAX) * 100}%`, backgroundColor: color }]} />}
            {Array.from({ length: RATING_MAX - 1 }, (_, n) => (
              <View key={n} style={[styles.tick, { left: `${((n + 1) / RATING_MAX) * 100}%` }]} />
            ))}
          </View>
        </View>
      ))}
      <View style={styles.tags}>
        {tags.map(({ key, label, bg, fg }) => (
          <Text key={key} style={[styles.tag, { backgroundColor: bg, color: fg }]}>
            {label}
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
    paddingHorizontal: 10,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 8,
    maxWidth: MAX_WIDTH + 20,
  },
  title: { color: '#fff', fontSize: 20 },
  sub: { color: '#fff', fontSize: 11, textAlign: 'center' },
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
  slotName: { color: '#fff', textAlign: 'center', alignSelf: 'stretch', userSelect: 'none' },
  empty: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 6, userSelect: 'none' },
  inkastTag: {
    position: 'absolute',
    bottom: -10,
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
  faces: { flexDirection: 'row', flexWrap: 'wrap', gap: CELL.gap },
  icon: {
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  focusedIcon: { backgroundColor: 'rgba(255,255,255,0.07)' },
  faceName: { color: '#fff', height: CELL.label, lineHeight: CELL.label, textAlign: 'center', userSelect: 'none' },
  // The face shows through the icon from the canvas under it, so a shade over it dims both.
  unavailable: { backgroundColor: 'rgba(20,20,20,0.6)' },
  unavailableText: { opacity: 0.5 },
  badge: {
    position: 'absolute',
    top: 2,
    left: 2,
    color: '#fff',
    fontSize: 11,
    width: 18,
    height: 18,
    lineHeight: 18,
    borderRadius: 9,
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
  bar: { flex: 1, height: 11, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.15)' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 1, marginLeft: -0.5, backgroundColor: 'rgba(20,20,20,0.45)' },
  tags: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 4 },
  tag: {
    color: '#fff',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
  hidden: { opacity: 0, gap: 6 },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  buttonText: { color: '#fff', fontSize: 16 },
});
