import { Canvas, useFrame } from '@react-three/fiber/native';
import { ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Image, GestureResponderEvent, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Box3, Group, Vector3 } from 'three';

import { Text } from './AppText';
import { CharacterIcon } from './CharacterIcon';
import { CharacterName } from './CharacterName';
import { FavoriteButtons } from './FavoriteButtons';
import { characterPicture } from './characterPictures';
import { StatList } from './StatRanking';
import { CHARACTER_LIST, CHARACTERS, Character, CharacterId, SQUAD_SIZE, Squad, fillSquad } from '../game/characters';
import { favoriteActions, readFavorite, saveFavorite } from '../game/favorite';
import { dropSlot, moveMember, orderSlots, slotShift, toggleMember } from '../game/formation';
import { Team } from '../game/rules';
import { CELL, faceGrid } from './faceGrid';
import { THROW_KIND } from './ThrowKindBanner';
import { NO_BROWSER_PAN } from './PullToThrow';
import { StatTags } from './StatsBars';
import { StatsRadar, radarCatch, strongestKeys } from './StatsRadar';
import { RATING_NAME } from '../game/stats';
import { ThrowerModel, ThrowerRig } from './ThrowerModel';
import { bake } from './bake';
import { capPixelRatio } from './pixelRatio';
import { HEAD } from './thrower/rig';
import { Pressable } from './TapPressable';

/** How long a face is held to show its ratings without picking or dropping it. */
const LONG_PRESS_MS = 400;
/** The widest the slots and the faces get, pixels, and the room the screen and the card's padding take. */
const MAX_WIDTH = 360;
const SIDE_ROOM = 44;
const SLOT_GAP = 4;
const SLOT_HEIGHT = 70;
/** The largest a slot's face gets, ring included, and the room it leaves at the slot's sides, pixels (issue #281). */
const SLOT_ICON = 40;
const SLOT_ICON_SIDE = 4;
/** A slot's border, the room above its face, and the gap between the face and the name, pixels. */
const SLOT_BORDER = 2;
const SLOT_TOP = 3;
const SLOT_NAME_GAP = 2;
/** Room either side of a name in a slot, pixels. */
const SLOT_NAME_SIDE = 3;
/** Height of the ratings card, and the width of the model on its left, pixels (issue #172). */
const PANEL_HEIGHT = 132;
const MODEL_WIDTH = 92;
/** Width of the model's column in the landscape ratings panel, pixels: beside the radar, not above it, so the chart keeps the panel's full height. */
const MODEL_WIDTH_LANDSCAPE = 76;
/** The gap between the card's items, and so between the faces and the ratings card under them. */
const CARD_GAP = 8;
/**
 * Height of everything on the screen but the faces (margins, title, the favorite and parameter-list buttons' row, slots,
 * ratings, buttons, gaps), measured on web.
 */
const CHROME_HEIGHT = 448;
/** How far a slot moves before it is being dragged rather than tapped, pixels. */
const TAP_SLOP = 6;
/** The canvas zoom is set from the face icon width, as it was when the icons were 3D heads. */
const FACE_SHARE = 0.72;
/** Turned a little aside, a face shows its features and its headwear's shape. */
const FACE_TURN = Math.PI + 0.16;

/** Where the slots and the faces go on a screen `screen` in size. */
function layoutFor(screen: { width: number; height: number }) {
  const landscape = screen.width > screen.height;
  if (landscape) {
    // One screen, no scrolling: the fifteen faces in a fixed 5x3 grid on the left, the ratings panel
    // always on the right, sized from the height so the whole card fits however short the screen is.
    const slotHeight = 52;
    // Card padding, header, slots and gaps around the grid, measured from the render below.
    const chrome = 148;
    const gridHeight = Math.max(150, screen.height - chrome);
    const iconByHeight = (gridHeight - CELL.gap * 2 - CELL.twoLineLabel * 3) / 3;
    const inner = Math.min(940, screen.width - 32) - 20;
    const icon = Math.max(40, Math.min(72, iconByHeight, (inner - 248 - CELL.gap * 4) / 5));
    const gridWidth = icon * 5 + CELL.gap * 4;
    const grid = faceGrid(
      CHARACTER_LIST.map((c) => c.name),
      gridWidth,
      gridHeight,
      5,
    );
    const panelWidth = Math.max(220, Math.min(340, inner - gridWidth - CARD_GAP));
    const width = gridWidth;
    const slot = (width - SLOT_GAP * (SQUAD_SIZE - 1)) / SQUAD_SIZE;
    const slotIcon = Math.min(SLOT_ICON, slot - SLOT_ICON_SIDE * 2, slotHeight - 22);
    return {
      width,
      slot,
      slotPitch: slot + SLOT_GAP,
      slotIcon,
      slotName: {
        width: slot - SLOT_BORDER * 2 - SLOT_NAME_SIDE * 2,
        height: slotHeight - SLOT_BORDER * 2 - SLOT_TOP - slotIcon - SLOT_NAME_GAP,
      },
      grid,
      stage: grid.height,
      stageWidth: gridWidth + CARD_GAP + panelWidth,
      panelWidth,
      slotHeight,
      panelHeight: grid.height,
      cardMaxWidth: gridWidth + CARD_GAP + panelWidth + 20,
      landscape,
      zoom: (grid.icon * FACE_SHARE) / (HEAD.radius * 2),
    };
  }
  const maxWidth = MAX_WIDTH;
  const slotHeight = SLOT_HEIGHT;
  const panelHeight = PANEL_HEIGHT;
  const width = Math.min(maxWidth, screen.width - SIDE_ROOM);
  const slot = (width - SLOT_GAP * (SQUAD_SIZE - 1)) / SQUAD_SIZE;
  const grid = faceGrid(
    CHARACTER_LIST.map((c) => c.name),
    width,
    screen.height - CHROME_HEIGHT,
  );
  const slotIcon = Math.min(SLOT_ICON, slot - SLOT_ICON_SIDE * 2);
  return {
    width,
    slot,
    slotPitch: slot + SLOT_GAP,
    slotIcon,
    /** The width and height a slot leaves for the name under its face (issue #286). */
    slotName: {
      width: slot - SLOT_BORDER * 2 - SLOT_NAME_SIDE * 2,
      height: slotHeight - SLOT_BORDER * 2 - SLOT_TOP - slotIcon - SLOT_NAME_GAP,
    },
    grid,
    /** Height of the canvas under the faces and the ratings card together. */
    stage: grid.height + CARD_GAP + panelHeight,
    stageWidth: width,
    panelWidth: width,
    slotHeight,
    panelHeight,
    cardMaxWidth: maxWidth + 20,
    landscape,
    /** Pixels per metre in the faces' canvas. */
    zoom: (grid.icon * FACE_SHARE) / (HEAD.radius * 2),
  };
}
type Layout = ReturnType<typeof layoutFor>;

interface Props {
  /** The team picked for here; the other team gets a squad picked for it. */
  team: Team;
  /** What to call each team. */
  teamName: Record<Team, string>;
  teamColor: Record<Team, string>;
  /** Squads picked before, to pick again from when coming back from the lineup; null starts empty. */
  initial: Record<Team, Squad> | null;
  onDone: (squads: Record<Team, Squad>) => void;
  onBack: () => void;
  /** What the confirm button says; the lineup comes next unless told otherwise. */
  doneLabel?: string;
}

/**
 * The player picks SQUAD_SIZE characters for their team (issues #159, #163). The throwing order is the row
 * of slots at the top: a tapped face takes the first empty slot, a picked face tapped again drops its member, and a
 * slot dragged sideways changes the order; a tapped slot only shows its member. The character last tapped shows in
 * the card at the bottom, their model on the left and their ratings on the right, and nobody while none is; filled
 * by おまかせ, the card shows the last member (issue #172).
 */
export function CharacterSelect({ team, teamName, teamColor, initial, onDone, onBack, doneLabel = 'メンバー確認へ' }: Props) {
  const [squad, setSquad] = useState<CharacterId[]>(() => (initial ? [...initial[team]] : []));
  const [statList, setStatList] = useState(false);
  /** Shown in the ratings panel and turning its head in its icon: the character last tapped, or null for none. */
  const [shown, setShown] = useState<CharacterId | null>(null);
  const layout = layoutFor(useWindowDimensions());
  const color = teamColor[team];
  const full = squad.length === SQUAD_SIZE;
  /** The one favorite team kept on the device (issue #328), read once as the screen opens. */
  const [favorite, setFavorite] = useState(readFavorite);
  const favoriteState = favoriteActions(squad, full, favorite);
  const keepFavorite = () => {
    saveFavorite(squad);
    setFavorite(squad);
  };
  const recallFavorite = () => {
    if (!favorite) return;
    setSquad([...favorite]);
    setShown(null);
  };

  const toggle = (id: CharacterId) => {
    // A face tapped to drop its member is no longer selected, so the panel empties.
    setShown(squad.includes(id) ? null : id);
    setSquad(toggleMember(squad, id));
  };
  const autoFill = () => {
    const filled = fillSquad(squad);
    setSquad(filled);
    setShown(filled[filled.length - 1]);
  };
  const confirm = () => {
    const other = fillSquad([], squad);
    onDone((team === 0 ? { 0: squad, 1: other } : { 0: other, 1: squad }) as Record<Team, Squad>);
  };

  const tools = (
    <View style={[styles.tools, { width: layout.landscape ? layout.stageWidth : layout.width }]} testID="team-tools">
      <FavoriteButtons {...favoriteState} onSave={keepFavorite} onRecall={recallFavorite} />
      <Pressable
        onPress={() => setStatList(true)}
        style={styles.statListButton}
        hitSlop={{ top: 11, bottom: 11, left: 6, right: 6 }}
        accessibilityRole="button"
      >
        <Text style={styles.statListButtonText} numberOfLines={1}>
          能力値一覧を見る
        </Text>
      </Pressable>
    </View>
  );
  const slots = (
    <Slots
      squad={squad}
      focus={shown}
      color={color}
      layout={layout}
      onFocus={setShown}
      onMove={(from, to) => setSquad(moveMember(squad, from, to))}
    />
  );
  const buttons = (
    <View style={[styles.row, layout.landscape && styles.rowEnd]}>
      <Pressable style={styles.button} onPress={onBack}>
        <Text style={styles.buttonText}>戻る</Text>
      </Pressable>
      {full ? (
        <Pressable style={[styles.button, { backgroundColor: color }]} onPress={confirm}>
          <Text style={styles.buttonText}>{doneLabel}</Text>
        </Pressable>
      ) : (
        <Pressable style={styles.button} onPress={autoFill}>
          <Text style={styles.buttonText}>おまかせ（あと{SQUAD_SIZE - squad.length}人）</Text>
        </Pressable>
      )}
    </View>
  );

  if (layout.landscape) {
    return (
      <View style={[styles.card, styles.cardLandscape, { maxWidth: layout.cardMaxWidth }]}>
        <View style={[styles.headerRow, { width: layout.stageWidth }]}>
          <Text style={styles.title}>
            <Text style={{ color }}>{teamName[team]}</Text>のチーム
          </Text>
          <Text style={styles.sub}>インカスト担当：精度最高のメンバー</Text>
        </View>
        {tools}
        <StatList visible={statList} onClose={() => setStatList(false)} picked={squad} color={color} />
        <View style={{ width: layout.stageWidth, alignItems: 'flex-start' }}>{slots}</View>
        <View style={{ width: layout.stageWidth, height: layout.stage, flexDirection: 'row', gap: CARD_GAP }}>
          <Models focus={shown} layout={layout} />
          <Faces squad={squad} focus={shown} color={color} layout={layout} onTap={toggle} onFocus={setShown} />
          <View style={{ width: layout.panelWidth, height: layout.panelHeight, gap: CARD_GAP }}>
            <StatsPanel
              character={shown && CHARACTERS[shown]}
              picked={!!shown && squad.includes(shown)}
              color={color}
              height={layout.panelHeight - 52}
              width={layout.panelWidth}
              landscape
            />
            {buttons}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.card, { maxWidth: layout.cardMaxWidth }]}>
      <Text style={styles.title}>
        <Text style={{ color }}>{teamName[team]}</Text>のチーム
      </Text>
      <Text style={styles.sub}>インカスト担当：精度最高のメンバー</Text>
      {/* A row of its own under the title, so no button ever lies over it, however narrow the screen (issue #342). */}
      {tools}
      <StatList visible={statList} onClose={() => setStatList(false)} picked={squad} color={color} />
      {slots}
      <View style={{ width: layout.width, height: layout.stage, gap: CARD_GAP }}>
        <Models focus={shown} layout={layout} />
        <Faces squad={squad} focus={shown} color={color} layout={layout} onTap={toggle} onFocus={setShown} />
        <StatsPanel character={shown && CHARACTERS[shown]} picked={!!shown && squad.includes(shown)} color={color} height={layout.panelHeight} width={layout.width} />
      </View>
      {buttons}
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
              { width: layout.slot, height: layout.slotHeight },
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
                <CharacterIcon id={c.id} size={layout.slotIcon} ring={{ color: c.colors.headwear, width: 2 }} />
                <CharacterName
                  name={c.name}
                  width={layout.slotName.width}
                  height={layout.slotName.height}
                  max={10}
                  style={styles.slotName}
                />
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
 * Every 3D model on the screen, drawn in one canvas under the faces and the ratings card so that the screen holds a
 * single 3D view: each character's head where its icon is, and the shown character's whole body where the card's
 * left side is (issue #172).
 */
function Models({ focus, layout }: { focus: CharacterId | null; layout: Layout }) {
  const { zoom } = layout;
  return (
    <View style={styles.models}>
      <Canvas orthographic camera={{ position: [0, 0, 10], zoom }} onCreated={({ gl }) => capPixelRatio(gl)}>
        <ambientLight intensity={1.15} />
        <directionalLight position={[-2, 3, 4]} intensity={1.6} />
        {focus && (
          <Fitted
            key={focus}
            at={modelSpot(layout)}
            fit={layout.landscape ? [(MODEL_WIDTH_LANDSCAPE - 8) / zoom, (layout.panelHeight - 64) / zoom] : [(MODEL_WIDTH - 8) / zoom, (layout.panelHeight - 12) / zoom]}
            active
            character={CHARACTERS[focus]}
          >
            <StandingModel character={CHARACTERS[focus]} />
          </Fitted>
        )}
      </Canvas>
    </View>
  );
}

/** A character's whole body standing with its arms folded, as in the card. */
function StandingModel({ character }: { character: Character }) {
  const rig = useRef<ThrowerRig>(null);
  useLayoutEffect(() => rig.current?.watch(null), [character]);
  return <ThrowerModel character={character} rig={rig} />;
}

/**
 * Every character as a face icon with their name, in a grid that takes more, smaller columns as the roster grows
 * (see faceGrid). Tapping one picks it into the first empty slot, or drops it if it is picked; holding one shows its
 * ratings only. The faces themselves are drawn by Models, under the icons.
 */
function Faces({ squad, focus, color, layout, onTap, onFocus }: FacesProps) {
  const full = squad.length === SQUAD_SIZE;
  const { grid } = layout;
  return (
    <View style={{ width: layout.width, height: grid.height }}>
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
                <Image source={characterPicture(c.id)} style={styles.facePicture} resizeMode="cover" />
              {at < 0 && full && <View style={[StyleSheet.absoluteFill, styles.unavailable]} />}
              {at >= 0 && <Text style={[styles.badge, { backgroundColor: color }]}>{at + 1}</Text>}
              </View>
              <CharacterName
                name={c.name}
                width={grid.icon}
                height={grid.label}
                max={11}
                style={[styles.faceName, at < 0 && full && styles.unavailableText]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Where a point `x`, `y` pixels from the top left of the canvas is, in the units its camera draws, origin at the centre. */
function canvasSpot(x: number, y: number, layout: Layout): [number, number] {
  return [(x - layout.stageWidth / 2) / layout.zoom, (layout.stage / 2 - y) / layout.zoom];
}

/** Where the middle of the model on the ratings card's left is in the canvas. */
function modelSpot(layout: Layout): [number, number] {
  // Landscape: the model stands in a column at the left of the right-hand panel, beside the radar,
  // so the chart is as tall as the panel instead of squeezed under the model.
  if (layout.landscape)
    return canvasSpot(layout.width + CARD_GAP + MODEL_WIDTH_LANDSCAPE / 2, (layout.panelHeight - 52) / 2, layout);
  return canvasSpot(MODEL_WIDTH / 2, layout.grid.height + CARD_GAP + layout.panelHeight / 2, layout);
}

interface FittedProps {
  character: Character;
  at: [number, number];
  /** The most room it may take, wide and tall, metres. */
  fit: [number, number];
  active: boolean;
    children: ReactNode;
}

/**
 * The room the widest and tallest models take standing with arms folded, metres, measured with Box3 over the
 * whole roster in the turn below: the angel's wings span 1.095 across it, and the rabbit's ears (1.709) and the
 * code-built witch's hat drawn until her model loads (1.739) are the tallest. Rounded up a little, so neither
 * quite touches the column's sides or top.
 */
export const MODEL_ENVELOPE = { width: 1.1, height: 1.74 } as const;

/**
 * Where a model stands in a `fit` box centred on the origin: the one scale that fits MODEL_ENVELOPE in the box,
 * the same whoever is shown, so height differences stay visible instead of every character filling the column;
 * sideways centred on `centreX`, and with its feet (`feetY`, the box's bottom) on the box's bottom edge, so
 * everyone stands on the same line and only their heads reach different heights. Coordinates are the model's
 * own, before scaling.
 */
export function standingPlacement(
  fit: readonly [number, number],
  centreX: number,
  feetY: number,
): { scale: number; x: number; y: number } {
  const scale = Math.min(1, fit[0] / MODEL_ENVELOPE.width, fit[1] / MODEL_ENVELOPE.height);
  return { scale, x: -centreX * scale, y: -fit[1] / 2 - feetY * scale };
}

/**
 * A model of `character` at `at`, the middle of its column: drawn at the common scale (see standingPlacement),
 * feet on the column's bottom line, centred sideways on its headwear and all. The active one turns from side
 * to side.
 */
function Fitted({ character, at, fit: [fitX, fitY], active, children }: FittedProps) {
  const frame = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const model = useRef<Group>(null);
  // The model holds still in its spot, so it is baked: its parts drawn in few meshes (issue #142, #165).
  useLayoutEffect(() => bake(model.current!), [character]);
  useLayoutEffect(() => {
    const g = frame.current!;
    g.scale.setScalar(1);
    g.position.set(0, 0, 0);
    g.parent!.updateWorldMatrix(true, true);
    const box = new Box3().setFromObject(g);
    const parent = g.parent!.getWorldPosition(new Vector3());
    const centreX = box.getCenter(new Vector3()).x - parent.x;
    const { scale, x, y } = standingPlacement([fitX, fitY], centreX, box.min.y - parent.y);
    g.scale.setScalar(scale);
    g.position.set(x, y, 0);
  }, [character, fitX, fitY]);
  const was = useRef(active);
  useFrame(({ clock }) => {
    if (!spin.current) return;
    if (active) spin.current.rotation.y = FACE_TURN + Math.sin(clock.elapsedTime * 1.2) * 0.22;
    else if (was.current) spin.current.rotation.y = FACE_TURN;
    was.current = active;
  });
  return (
    <group position={[at[0], at[1], 0]}>
      <group ref={frame}>
        {/* Models face -Z; turned about, the face looks at the camera. */}
        <group ref={spin} rotation-y={FACE_TURN}>
          <group ref={model}>{children}</group>
        </group>
      </group>
    </group>
  );
}

/**
 * The character last tapped: their model on the left, drawn by Models under this card, their ratings as a
 * radar in the middle, and their name, one-line catch, best rating and chips on the right. The radar takes
 * the panel's full height (the model beside it, not above it, in landscape too), so it stays readable on a
 * short screen; exact values are in the parameter list. With nobody tapped it is left blank at the same
 * height, so the screen does not jump when someone is (issues #163, #172).
 */
function StatsPanel({
  character,
  picked,
  color,
  height,
  width,
  landscape,
}: {
  character: Character | null;
  picked: boolean;
  color: string;
  height: number;
  width: number;
  landscape?: boolean;
}) {
  if (!character)
    return <View style={[styles.panel, landscape && styles.panelLandscape, { height }]} aria-hidden testID="stats-empty" />;
  const modelWidth = landscape ? MODEL_WIDTH_LANDSCAPE : MODEL_WIDTH;
  // The chart is as tall as the panel allows, leaving the name column its 88 px; on the narrowest
  // panel it gives up size before the name does, down to where its labels still read.
  const radar = Math.max(76, Math.min(height - 8, width - modelWidth - 88 - 14));
  const best = strongestKeys(character.stats)[0];
  return (
    <View style={[styles.panel, landscape && styles.panelLandscape, { height }]} testID="stats-panel">
      <View style={styles.panelRatings}>
        <StatsRadar name={character.name} stats={character.stats} color={color} size={radar} />
        <View style={styles.panelInfo}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle} numberOfLines={1}>
              {character.name}
            </Text>
            {picked && <Text style={[styles.pickedTag, { backgroundColor: color }]}>選択中</Text>}
          </View>
          <Text style={styles.panelCatch} numberOfLines={1}>
            {radarCatch(character.stats)}
          </Text>
          <Text style={styles.panelBest} numberOfLines={1}>
            得意 {RATING_NAME[best]} {character.stats[best]}
          </Text>
          <StatTags stats={character.stats} />
        </View>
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
    gap: CARD_GAP,
    maxWidth: MAX_WIDTH + 20,
  },
  cardLandscape: { paddingVertical: 8, gap: 6 },
  headerRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  title: { color: '#fff', fontSize: 20 },
  sub: { color: '#fff', fontSize: 11, textAlign: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  statListButton: { borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', paddingHorizontal: 10, paddingVertical: 5 },
  statListButtonText: { color: '#fff', fontSize: 12 },
  slots: { flexDirection: 'row', gap: SLOT_GAP },
  slot: {
    alignItems: 'center',
    gap: SLOT_NAME_GAP,
    height: SLOT_HEIGHT,
    paddingTop: SLOT_TOP,
    borderRadius: 8,
    borderWidth: SLOT_BORDER,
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
  // On the face's top left corner, so the face takes the slot's height.
  slotNumber: {
    position: 'absolute',
    top: 1,
    left: 1,
    zIndex: 1,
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
  empty: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 20, userSelect: 'none' },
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
  models: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  faces: { flexDirection: 'row', flexWrap: 'wrap', gap: CELL.gap },
  icon: {
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  // The illustration fills the rounded frame; the badge sits on top of it.
  facePicture: { width: '100%', height: '100%' },
  focusedIcon: { backgroundColor: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.85)' },
  faceName: { color: '#fff', textAlign: 'center', userSelect: 'none' },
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
    height: PANEL_HEIGHT,
    paddingLeft: MODEL_WIDTH,
    paddingRight: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  panelLandscape: { paddingLeft: MODEL_WIDTH_LANDSCAPE, paddingRight: 8 },
  panelRatings: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  panelInfo: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 3 },
  panelCatch: { color: '#ffd54a', fontSize: 13 },
  panelBest: { color: 'rgba(255,255,255,0.85)', fontSize: 11 },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  panelTitle: { color: '#fff', fontSize: 15, flexShrink: 1 },
  pickedTag: {
    color: '#fff',
    fontSize: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', gap: 10 },
  rowEnd: { justifyContent: 'flex-end' },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16 },
});
