import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { MutableRefObject, memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { Body } from 'cannon-es';
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Vector2,
  Vector3,
} from 'three';

import {
  Aim,
  BATON,
  COURT,
  HOLD,
  KUBB_SIZE,
  PLAYER_BASELINE_Z,
  Preview,
  Projectile,
  STAKES,
  ThrowSpread,
  previewTrajectory,
  spreadPreview,
} from '../game/court';
import { applausePose, applauds } from '../game/applause';
import { Character } from '../game/characters';
import { KubbWorld } from '../game/KubbWorld';
import { Hit, PENALTY_CLEARANCE, Spot, penaltyKeepOut } from '../game/rules';
import { GROUNDS, RollModel, STAGES, StageId } from '../game/stages';
import { bake, holdMoving } from './bake';
import { HitStop, Shake, hitStopFrames, kickOf } from './hitFeel';
import { HitMarks, HitMarksControl } from './HitMarks';
import { makeGroundTexture, TILE_METRES } from './groundTexture';
import { KingModel } from './KingModel';
import { Pebbles } from './Pebbles';
import { capPixelRatio } from './pixelRatio';
import { Scenery } from './Scenery';
import { Stance } from './thrower/motion';
import { HEAD } from './thrower/rig';
import { ThrowerModel, ThrowerRig, handOffset, shownCrouch } from './ThrowerModel';
import { AIM_DITHER_COVERAGE, setThrowerDither } from './ditherFade';
import { THROW_KIND } from './ThrowKindBanner';
import { SWING_ARC, SWING_S, SceneEntry, isSceneEntry, isTurnJump, swingOffset } from './sceneTransition';

const WOOD = '#d8b27a';
const KING_WOOD = '#c48a45';
const BATON_WOOD = '#8a5a2b';
const LINE_WIDTH = 0.04;
/** Side of the ground plane around the court, m. */
const OUTFIELD = 40;

/** Behind the thrower while aiming, relative to the hand; x is shifted to wherever they stand. */
const HOME_CAMERA = new Vector3(0, 2.1, 3);
const HOME_LOOK = new Vector3(0, 0.2, -2);
/** Sideways shift of the aiming view to the right, so it looks past the thrower's right shoulder. */
const OVER_SHOULDER = 0.3;
const START_CAMERA = HOME_CAMERA.clone().setZ(PLAYER_BASELINE_Z + HOLD.behind + HOME_CAMERA.z);
const ADVANTAGE_COLOR = '#ffd23f';
/**
 * What the side to throw must fell next blinks this yellow (issues #199, #202): the wood's own colour is kept and
 * the yellow is added on top as emissive light, switched fully on for the first half of every TARGET_BLINK_S and
 * fully off for the second half.
 */
const TARGET_GLOW = '#ffd000';
const TARGET_INTENSITY = 0.9;
const TARGET_BLINK_S = 1;
const FLIGHT_POINTS = 24;
const ROLL_POINTS = 8;
const FOLLOW_OFFSET = new Vector3(0, 1.6, 3.2);
const MAX_FRAME_DT = 0.1;
const FOV = 50;
/** Field of view while pulling: the view narrows onto where the throw is headed. */
const ZOOM_FOV = 34;
/** How far the view turns from straight ahead toward the landing spot while pulling, 0–1. */
const ZOOM_LOOK = 0.6;
/** The dotted guides down the columns of the opponent's baseline kubbs, m. */
const DASH = { length: 0.16, gap: 0.14, width: 0.025 } as const;
/** Thrower's height and half width for the screen box a drag can grab, m. */
const THROWER_BOX = { height: 1.6, halfWidth: 0.32 } as const;
/** Points along each edge of the spread band, after the hand. */
const BAND_POINTS = 16;
/** Opacity of the spread band and of the landing area's fill. */
const BAND_OPACITY = 0.45;
const LANDING_FILL_OPACITY = 0.3;
/** Smallest half-size of the landing area drawn, m, so a soft throw's area stays visible. */
const MIN_LANDING_RADIUS = 0.05;
/** While an inkast kubb is placed by hand: the view looks down on the opponent half from this direction. */
const PLACE_LOOK = new Vector3(0, 0, -COURT.length / 4);
const PLACE_FROM = new Vector3(0, 0.88, 0.47).normalize();
/** Room kept around the opponent half in that view, m. */
const PLACE_MARGIN = 0.5;
/** Where a penalty kubb may not be placed, around the king and each stake. */
const KEEP_OUT_COLOR = '#e53935';
/** The 「！」 by the thrower's face when a baton slips from the hand (issue #195): beside the head, to the right. */
const SLIP_MARK = { x: 0.26, y: HEAD.y + HEAD.radius + 0.12, color: '#e53935', outline: '#ffffff' } as const;
/** Seconds the mark takes to pop up to full size, overshooting a little on the way. */
const SLIP_POP_S = 0.25;
/** The ground, for finding where on the court a point on screen lies. */
const GROUND = new Plane(new Vector3(0, 1, 0), 0);

/** What the scene shows of the throw being set up; read every frame. */
export interface SceneView {
  /** What to preview, or null to hide the preview. */
  preview: Preview | null;
  /** A pull is under way: the camera narrows onto the arc's landing spot. */
  zoom: boolean;
  /**
   * A throw is being set up: the player has pressed to pull, or the computer is showing its aim. The thrower takes
   * their stance from that very frame (issue #234).
   */
  gripping: boolean;
  /** The thrower is being dragged along the line: the camera keeps up with them every frame, without easing. */
  dragging: boolean;
  /** The match is left for the menu: the physics stands still until it is resumed. */
  paused: boolean;
  /**
   * A penalty kubb (an inkast kubb that went out twice) is being placed by hand: the camera looks down on
   * the opponent half, red circles mark where it may not stand, and the kubb is shown at `at`, once a spot
   * is picked. Null otherwise.
   */
  placing: { at: Spot | null } | null;
  /** The baton just thrown slipped from the thrower's hand (issue #195): a 「！」 shows by their face. */
  slipped: boolean;
  /** Ids of the pieces the side to throw must fell next, which glow red (issue #199); empty for none. */
  targets: readonly string[];
  /**
   * A lesson's opening close-up: the camera goes near `at` (m from it, from the thrower's side and above)
   * and a ring marks it on the ground, yellow, or red for a thing not to be touched yet. Null otherwise.
   */
  intro: { at: { x: number; y: number; z: number }; dist: number; warn: boolean } | null;
}

/** The point on the ground under a point on screen, in pixels from the canvas' top-left corner; null off the ground. */
export type GroundAt = (x: number, y: number) => Spot | null;

/** Where a point in the world is on screen, in pixels from the canvas' top-left corner; null behind the camera. */
export type ToScreen = (x: number, y: number, z: number) => { x: number; y: number } | null;

/** Where the thrower is on screen, in pixels from the canvas' top-left corner. */
export interface ThrowerOnScreen {
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Metres along the throwing line per pixel moved sideways, at the thrower. */
  metresPerPixel: number;
}

interface Props {
  world: KubbWorld;
  view: () => SceneView;
  onSettled: () => void;
  /** Who is throwing, or null for nobody on the line. */
  thrower: Character | null;
  stage: StageId;
  /** Only the stage's landscape (ground, trees, sky): no court, pebbles, pieces, guides or people (issue #186). */
  landscapeOnly: boolean; /** Open plaza: no court lines, but the pieces still play. */ courtless?: boolean;
  /** The opponent's standing baseline kubbs: a dotted line runs down each one's column. */
  columns: readonly Spot[];
  /** Filled every frame with where the thrower is on screen, or null while they cannot be moved. */
  throwerOnScreen: MutableRefObject<ThrowerOnScreen | null>;
  /** Filled with a function that finds the point on the ground under a point on screen. */
  groundAt: MutableRefObject<GroundAt | null>;
  /** Filled with a function that finds where a point in the world is on screen, as of the last frame. */
  toScreen: MutableRefObject<ToScreen | null>;
  /** The few of the opponent team watching, and where each stands (issue #113); empty for nobody. */
  spectators: readonly Spectator[];
  /** What the last throw achieved: the spectators applaud each new hit worth it. */
  hit: Hit | null;
}

export function KubbScene(props: Props) {
  return (
    <Canvas
      camera={{ position: START_CAMERA.toArray(), fov: FOV, near: 0.05, far: 100 }}
      // The scene itself never moves: left to work out its transform each frame, it would have the world transform
      // of everything in it worked out again too, baked parts included (issue #142).
      onCreated={({ gl, scene }) => {
        scene.matrixAutoUpdate = false;
        capPixelRatio(gl);
      }}
    >
      <color attach="background" args={[STAGES[props.stage].sky]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 8, 5]} intensity={1.4} />
      <Court stage={props.stage} lined={!props.landscapeOnly && !props.courtless} />
      <Scenery stage={props.stage} />
      {/* Kept mounted while hidden: the simulation keeps moving the camera and settling the match. It never moves, so
          its transform is not worked out each frame: that would have every world transform under it, the baked
          spectators' included, worked out again each frame too (issues #142, #243). */}
      <group visible={!props.landscapeOnly} matrixAutoUpdate={false}>
        <Pebbles world={props.world} />
        <Simulation
          landscapeOnly={props.landscapeOnly}
          world={props.world}
          view={props.view}
          onSettled={props.onSettled}
          thrower={props.thrower}
          throwerOnScreen={props.throwerOnScreen}
          groundAt={props.groundAt}
          toScreen={props.toScreen}
        />
        <ColumnGuides columns={props.columns} fromZ={props.world.throwLine} />
        <Spectators team={props.spectators} hit={props.hit} />
      </group>
      <Precompile />
    </Canvas>
  );
}

/**
 * Has the shaders of everything in the scene compiled as soon as it is first shown, hidden parts included (issue
 * #243). Behind the title menu the match's pieces, marks and guides are there but hidden; left alone, their shaders
 * were compiled on the first frame of the match, as it started. Compiled now, while the menu is read, that frame no
 * longer waits for them.
 *
 * The characters come into the scene only as the match starts. What they are drawn with once baked, wood-like
 * material colored on its vertices (see `PAINTED`), is the costliest shader of the match to compile, so a hidden
 * stand-in drawn the same way has it compiled with the rest.
 */
function Precompile() {
  const { gl, scene, camera } = useThree();
  useEffect(() => void gl.compile(scene, camera), [gl, scene, camera]);
  return (
    // With positions and normals, as a body has them: three compiles another shader for a geometry without.
    <mesh visible={false}>
      <boxGeometry />
      <meshStandardMaterial vertexColors />
    </mesh>
  );
}

/**
 * Everything in the scene that moves or changes with the throw. Its props hold still while a match is played, so
 * the app re-rendering on a throw (issue #134) does not re-render it: it follows the match frame by frame instead.
 */
const Simulation = memo(function Simulation({
  landscapeOnly,
  world,
  view,
  onSettled,
  thrower,
  throwerOnScreen: throwerOnScreenRef,
  groundAt: groundAtRef,
  toScreen: toScreenRef,
}: Pick<Props, 'landscapeOnly' | 'world' | 'view' | 'onSettled' | 'thrower' | 'throwerOnScreen' | 'groundAt' | 'toScreen'>) {
  const objects = useRef<(Object3D | null)[]>([]);
  const batonObject = useRef<Object3D>(null);
  const flightDots = useRef<(Object3D | null)[]>([]);
  const rollDots = useRef<(Object3D | null)[]>([]);
  const landing = useRef<Object3D>(null);
  const band = useRef<Mesh>(null);
  const landingArea = useRef<Object3D>(null);
  /** What the spread band and area were last laid out for, so they are redone only when the aim moves. */
  const spreadFor = useRef<string | null>(null);
  const stand = useRef<Object3D>(null);
  const advantageLine = useRef<Object3D>(null);
  const inkastZone = useRef<Object3D>(null);
  const placedKubb = useRef<Object3D>(null);
  const introRing = useRef<Object3D>(null);
  const introRingMat = useRef<MeshBasicMaterial>(null);
  /** One circle around the king and each stake, in `penaltyKeepOut` order. */
  const keepOut = useRef<(Object3D | null)[]>([]);
  /** The camera and canvas size as of the last frame, for `groundAt`. */
  const screen = useRef<{ camera: Camera; size: { width: number; height: number } } | null>(null);
  const throwerBody = useRef<Group>(null);
  const ditherFade = useRef(1);
  const throwerRig = useRef<ThrowerRig>(null);
  const slipMark = useRef<Object3D>(null);
  /** Each piece's materials, in `world.pieces` order, lit red while it is a target (issue #199). */
  const pieceMaterials = useRef<MeshStandardMaterial[][]>([]);
  /** Clock time the 「！」 last appeared, or null while it is hidden. */
  const slippedAt = useRef<number | null>(null);
  /** Clock time the projectile last left the hand, or null while it is held. */
  const thrownAt = useRef<number | null>(null);
  const stance = useMemo(() => new Stance(), []);
  const look = useRef(HOME_LOOK.clone());
  /** The camera's swing round the court on a scene change: when it started, how long, how wide. */
  const swing = useRef<{ start: number; seconds: number; arc: { side: number; rise: number } } | null>(null);
  const prevHome = useRef<Vector3 | null>(null);
  const prevKind = useRef<string | null>(null);
  /** What the scene showed last frame: entering play from the backdrop snaps the camera home. */
  const prevEntry = useRef<SceneEntry | null>(null);
  const hitMarks = useRef<HitMarksControl | null>(null);
  /**
   * Issue #233: the hit stop and the view's shake, the frame clock as of this frame, and how far the shake moved the
   * camera last frame, taken off again before the camera is moved on.
   */
  const feelRef = useRef({ stop: new HitStop(), shake: new Shake(), now: 0, moved: new Vector3(), at: { x: 0, y: 0 } });
  useEffect(
    () =>
      world.onImpact((e) => {
        const feel = feelRef.current;
        feel.stop.request(hitStopFrames(e), feel.now);
        if (e.kind === 'strike') hitMarks.current?.spawn(e.at, e.piece, e.strength, feel.now);
        const kick = kickOf(e);
        if (kick) feel.shake.start(kick, feel.now);
      }),
    [world],
  );
  const scratch = useMemo(
    () => ({
      goal: new Vector3(),
      look: new Vector3(),
      home: new Vector3(),
      homeLook: new Vector3(),
      a: new Vector3(),
      b: new Vector3(),
    }),
    [],
  );
  // The landing ring takes the colour of the throw in hand: a baton or a kubb to throw in.
  const markMaterial = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity: 0.85 }), []);
  useEffect(() => () => markMaterial.dispose(), [markMaterial]);
  const bandGeometry = useMemo(() => makeBandGeometry(BAND_POINTS + 1), []);
  useEffect(() => () => bandGeometry.dispose(), [bandGeometry]);
  const settledRef = useRef(onSettled);
  useLayoutEffect(() => {
    settledRef.current = onSettled;
  });
  useLayoutEffect(() => {
    pieceMaterials.current = world.pieces.map((_, i) => {
      const found: MeshStandardMaterial[] = [];
      objects.current[i]?.traverse((o) => {
        if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) {
          o.material.emissive.set(TARGET_GLOW);
          o.material.emissiveIntensity = 0;
          found.push(o.material);
        }
      });
      return found;
    });
  }, [world]);
  useEffect(() => {
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const hit = new Vector3();
    groundAtRef.current = (x, y) => {
      if (!screen.current) return null;
      const { camera, size } = screen.current;
      pointer.set((x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.ray.intersectPlane(GROUND, hit) ? { x: hit.x, z: hit.z } : null;
    };
    return () => void (groundAtRef.current = null);
  }, [groundAtRef]);
  useEffect(() => {
    const v = new Vector3();
    toScreenRef.current = (x, y, z) => {
      if (!screen.current) return null;
      const { camera, size } = screen.current;
      v.set(x, y, z).project(camera);
      if (v.z >= 1) return null;
      return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
    };
    return () => void (toScreenRef.current = null);
  }, [toScreenRef]);

  useFrame(({ camera, clock, size }, delta) => {
    const { preview, zoom, gripping, dragging, paused, placing, slipped, targets, intro } = view();
    screen.current = { camera, size };
    const dt = Math.min(delta, MAX_FRAME_DT);
    const feel = feelRef.current;
    feel.now = clock.elapsedTime;
    camera.position.sub(feel.moved);
    feel.moved.set(0, 0, 0);
    // During a hit stop the physics is not stepped: it carries on from where it was, as if no time had passed.
    const stopped = feel.stop.holds(feel.now);
    if (!paused && !stopped && world.step(dt)) settledRef.current();

    world.pieces.forEach((piece, i) => copyTransform(piece.body, objects.current[i]));
    copyTransform(world.baton, batonObject.current);
    // Only the emissive light changes: no mesh is added, so the draw calls stay as they were (issue #173).
    const glow = clock.elapsedTime % TARGET_BLINK_S < TARGET_BLINK_S / 2 ? TARGET_INTENSITY : 0;
    world.pieces.forEach((piece, i) => {
      const intensity = targets.includes(piece.spec.id) ? glow : 0;
      for (const m of pieceMaterials.current[i] ?? []) m.emissiveIntensity = intensity;
    });

    const line = world.throwLine;
    const handZ = line + HOLD.behind;
    const throwingKubb = world.projectile !== world.baton;
    markMaterial.color.set(THROW_KIND[throwingKubb ? 'inkast' : 'baton'].color);
    if (inkastZone.current) inkastZone.current.visible = (throwingKubb && world.state === 'holding') || placing !== null;
    if (placedKubb.current) {
      placedKubb.current.visible = placing?.at != null;
      if (placing?.at) placedKubb.current.position.set(placing.at.x, 0, placing.at.z);
    }
    if (introRing.current) {
      introRing.current.visible = intro !== null;
      if (intro) {
        introRing.current.position.set(intro.at.x, 0.01, intro.at.z);
        const r = Math.max(0.22, intro.dist * 0.28);
        introRing.current.scale.set(r, r, 1);
      }
    }
    if (introRingMat.current && intro) introRingMat.current.color.set(intro.warn ? '#e53935' : TARGET_GLOW);
    const keepOutAt = placing ? penaltyKeepOut(world.positionOf('king')) : [];
    keepOut.current.forEach((o, i) => {
      if (!o) return;
      o.visible = placing !== null;
      if (keepOutAt[i]) o.position.set(keepOutAt[i].x, 0, keepOutAt[i].z);
    });
    const holding = world.state === 'holding';
    const shown = holding ? preview : null;
    const aim = shown?.aim ?? null;
    const spread = shown?.spread ?? null;
    // A soft baton throw is set up crouched, so it leaves the hand low; the arc and band start from there.
    if (holding) world.crouchFor(aim?.power ?? null);
    const projectile = world.projectileKind;
    const land = showPreview(aim, line, projectile, world.roll, flightDots.current, rollDots.current, landing.current);
    const pathDots = [flightDots.current, rollDots.current];
    showSpread(spread, aim, line, spreadFor, band.current, landingArea.current, landing.current, pathDots);
    stand.current?.position.set(world.standingAt, 0.003, handZ);
    if (world.state === 'holding') thrownAt.current = null;
    else thrownAt.current ??= clock.elapsedTime;
    throwerOnScreenRef.current = null;
    const sinceThrow = thrownAt.current === null ? null : clock.elapsedTime - thrownAt.current;
    if (thrower && throwerBody.current) {
      const offset = handOffset(thrower, shownCrouch(world.crouch, sinceThrow));
      const body = throwerBody.current.position.set(world.standingAt + offset.x, 0, handZ + offset.z);
      if (holding) throwerOnScreenRef.current = screenBox(body, camera, size, scratch.a, scratch.b);
    }
    throwerRig.current?.pose(world.crouch, sinceThrow, stance.update(clock.elapsedTime, holding && gripping, sinceThrow, dt));
    if (!slipped) slippedAt.current = null;
    else slippedAt.current ??= clock.elapsedTime;
    showSlipMark(slipMark.current, slippedAt.current === null ? null : clock.elapsedTime - slippedAt.current);
    if (advantageLine.current) {
      advantageLine.current.visible = line < PLAYER_BASELINE_Z - 1e-3;
      advantageLine.current.position.z = line;
    }

    // Fade the thrower out while pulling back so ears / hats never hide
    // the target line; it fades back in once the throw is released.
    const aimTarget = gripping ? AIM_DITHER_COVERAGE : 1;
    ditherFade.current += (aimTarget - ditherFade.current) * Math.min(1, dt * 12);
    if (Math.abs(aimTarget - ditherFade.current) < 0.01) ditherFade.current = aimTarget;
    if (throwerBody.current) setThrowerDither(throwerBody.current, ditherFade.current);

    // Stay behind the thrower while aiming; follow the baton or kubb once it is in the air.
    const following = world.state !== 'holding';
    const b = world.projectile.position;
    const standX = world.standingAt;
    const home = scratch.home.copy(HOME_CAMERA).setX(standX + OVER_SHOULDER).setZ(handZ + HOME_CAMERA.z);
    const homeLook = scratch.homeLook.copy(HOME_LOOK).setX(standX * 0.5 + OVER_SHOULDER);
    // While pulling, turn toward where the throw would land.
    const zooming = zoom && !following && land !== null;
    if (zooming) homeLook.lerp(scratch.look.set(land.x, 0, land.z), ZOOM_LOOK);
    // A close-up is looked at from the thrower's side and a little above and to the side, so the thing
    // stands big in the middle of the frame with the court behind it, never from inside the thrower.
    const introGoal = intro
      ? scratch.goal
          .set(intro.at.x, Math.max(intro.at.y, 0.08), intro.at.z)
          .add(scratch.a.set(0.32, 0.5, 1).normalize().multiplyScalar(intro.dist))
      : null;
    const goal = introGoal ?? (placing ? placeCamera(size, scratch.goal) : following ? scratch.goal.set(b.x, 0, b.z).add(FOLLOW_OFFSET) : home);
    const goalLook = intro
      ? scratch.look.set(intro.at.x, Math.max(intro.at.y, 0.08), intro.at.z)
      : placing
        ? PLACE_LOOK
        : following
          ? scratch.look.set(b.x, b.y * 0.5, b.z - 1)
          : homeLook;
    const t = stopped ? 0 : 1 - Math.exp(-3 * dt);
    // Entering a match or the practice from the title backdrop: the camera is put home at once,
    // with no swing. Easing there from wherever the backdrop (or the last match) left it showed
    // that stage flowing past for a moment as play began.
    const entry: SceneEntry = { landscapeOnly, world };
    if (isSceneEntry(prevEntry.current, entry) && !following && !placing) {
      // Home first even when a close-up opens the lesson: the camera then goes to it, as the intro says.
      camera.position.copy(home);
      look.current.copy(homeLook);
      swing.current = null;
      prevHome.current = (prevHome.current ?? new Vector3()).copy(home);
      if (holding) prevKind.current = projectile;
    }
    prevEntry.current = entry;
    camera.position.lerp(goal, t);
    look.current.lerp(goalLook, t);
    // Mid-drag the view slides along the line in the same frame as the thrower, not behind them.
    if (dragging && !following) {
      camera.position.x = goal.x;
      look.current.x = goalLook.x;
    }
    // Scene changes swing the camera round instead of cutting: the full arc as the turn passes to the
    // other side, a smaller one between inkast and baton throws. It rides on the easing above and
    // blocks nothing, so a skip or a quick throw is never held up by it.
    if (!following && !placing && !paused && !intro) {
      if (prevHome.current && isTurnJump(prevHome.current, home)) {
        swing.current = { start: clock.elapsedTime, seconds: SWING_S.turn, arc: SWING_ARC.turn };
      } else if (holding && prevKind.current !== null && prevKind.current !== projectile) {
        swing.current = { start: clock.elapsedTime, seconds: SWING_S.kind, arc: SWING_ARC.kind };
      }
      prevHome.current = (prevHome.current ?? new Vector3()).copy(home);
      if (holding) prevKind.current = projectile;
    }
    if (swing.current) {
      const progress = (clock.elapsedTime - swing.current.start) / swing.current.seconds;
      if (progress >= 1) swing.current = null;
      else {
        const offset = swingOffset(progress, swing.current.arc);
        const pushed = new Vector3(offset.x, offset.y, 0);
        camera.position.add(pushed);
        feel.moved.add(pushed);
      }
    }
    camera.lookAt(look.current);
    if (camera instanceof PerspectiveCamera) {
      const fov = camera.fov + ((zooming ? ZOOM_FOV : FOV) - camera.fov) * t;
      if (Math.abs(fov - camera.fov) > 1e-3) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }
    const shake = feel.shake.offset(feel.now, feel.at);
    if (shake.x !== 0 || shake.y !== 0) {
      feel.moved.set(shake.x, shake.y, 0).applyQuaternion(camera.quaternion);
      camera.position.add(feel.moved);
    }
    hitMarks.current?.update(feel.now, camera);
  });

  return (
    <>
      {world.pieces.map((piece, i) =>
        piece.spec.kind === 'king' ? (
          <group key={piece.spec.id} ref={(o) => void (objects.current[i] = o)}>
            <KingModel color={KING_WOOD} />
          </group>
        ) : (
          <mesh key={piece.spec.id} ref={(o) => void (objects.current[i] = o)}>
            <boxGeometry args={[KUBB_SIZE.w, KUBB_SIZE.h, KUBB_SIZE.d]} />
            <meshStandardMaterial color={WOOD} />
          </mesh>
        ),
      )}
      <HitMarks controlRef={hitMarks} />
      <mesh ref={introRing} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.82, 1, 40]} />
        <meshBasicMaterial ref={introRingMat} color={TARGET_GLOW} transparent opacity={0.9} side={DoubleSide} />
      </mesh>
      <mesh ref={batonObject}>
        <cylinderGeometry args={[BATON.radius, BATON.radius, BATON.length, 12]} />
        <meshStandardMaterial color={BATON_WOOD} />
      </mesh>
      {thrower && (
        <group ref={throwerBody}>
          <ThrowerModel character={thrower} rig={throwerRig} />
          <SlipMark mark={slipMark} />
        </group>
      )}
      <mesh ref={stand} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.18, 24]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
      </mesh>
      {/* While a kubb is in hand: the opponent half it must land in. */}
      <mesh ref={inkastZone} rotation-x={-Math.PI / 2} position={[0, 0.0015, -COURT.length / 4]} visible={false}>
        <planeGeometry args={[COURT.width, COURT.length / 2]} />
        <meshBasicMaterial color={THROW_KIND.inkast.color} transparent opacity={0.22} />
      </mesh>
      {/* While a penalty kubb is placed: the king and every stake, ringed by the area it may not stand in. */}
      {Array.from({ length: STAKES.length + 1 }, (_, i) => (
        <group key={`k${i}`} ref={(o) => void (keepOut.current[i] = o)} visible={false}>
          <mesh rotation-x={-Math.PI / 2} position-y={0.0025} renderOrder={1}>
            <circleGeometry args={[PENALTY_CLEARANCE, 40]} />
            <meshBasicMaterial color={KEEP_OUT_COLOR} transparent opacity={0.35} depthWrite={false} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position-y={0.003} renderOrder={1}>
            <ringGeometry args={[PENALTY_CLEARANCE - 0.02, PENALTY_CLEARANCE, 40]} />
            <meshBasicMaterial color={KEEP_OUT_COLOR} />
          </mesh>
        </group>
      ))}
      {/* A penalty kubb being placed by hand, where the placer picked, ringed so it stands out from above. */}
      <group ref={placedKubb} visible={false}>
        <mesh position-y={KUBB_SIZE.h / 2}>
          <boxGeometry args={[KUBB_SIZE.w, KUBB_SIZE.h, KUBB_SIZE.d]} />
          <meshStandardMaterial color={WOOD} transparent opacity={0.85} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.004}>
          <ringGeometry args={[0.12, 0.17, 24]} />
          <meshBasicMaterial color={THROW_KIND.inkast.color} />
        </mesh>
      </group>
      <mesh ref={advantageLine} rotation-x={-Math.PI / 2} position-y={0.002} visible={false}>
        <planeGeometry args={[COURT.width, LINE_WIDTH * 1.5]} />
        <meshBasicMaterial color={ADVANTAGE_COLOR} />
      </mesh>
      {Array.from({ length: FLIGHT_POINTS }, (_, i) => (
        <mesh key={`f${i}`} ref={(o) => void (flightDots.current[i] = o)} visible={false}>
          <sphereGeometry args={[0.03, 6, 6]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
      {Array.from({ length: ROLL_POINTS + 1 }, (_, i) => (
        <mesh key={`r${i}`} ref={(o) => void (rollDots.current[i] = o)} visible={false}>
          <sphereGeometry args={[0.022, 6, 6]} />
          <meshBasicMaterial color="#ffe14d" transparent opacity={0.7} />
        </mesh>
      ))}
      <mesh ref={landing} rotation-x={-Math.PI / 2} visible={false} material={markMaterial}>
        <ringGeometry args={[0.12, 0.17, 24]} />
      </mesh>
      {/* A baton's spread: the band its flight may take and the ellipse it may land in. */}
      <mesh ref={band} geometry={bandGeometry} visible={false} frustumCulled={false} renderOrder={1}>
        <meshBasicMaterial
          color={THROW_KIND.baton.color}
          transparent
          opacity={BAND_OPACITY}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* A unit circle, scaled to the area: x across the aim, y along it once laid flat. */}
      <group ref={landingArea} visible={false}>
        <mesh rotation-x={-Math.PI / 2} position-y={0.004} renderOrder={1}>
          <circleGeometry args={[1, 40]} />
          <meshBasicMaterial
            color={THROW_KIND.baton.color}
            transparent
            opacity={LANDING_FILL_OPACITY}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.005} material={markMaterial}>
          <ringGeometry args={[0.9, 1, 40]} />
        </mesh>
      </group>
    </>
  );
});

/**
 * A 「！」 beside the thrower's head: a tapering bar over a dot, red outlined in white, drawn over everything so
 * the head never hides it. Hidden until `showSlipMark` shows it.
 */
function SlipMark({ mark }: { mark: MutableRefObject<Object3D | null> }) {
  const parts = (color: string, grow: number, order: number) => (
    <>
      <mesh position-y={0.07} scale={grow} renderOrder={order}>
        <cylinderGeometry args={[0.045, 0.028, 0.18, 12]} />
        <meshBasicMaterial color={color} depthTest={false} depthWrite={false} transparent />
      </mesh>
      <mesh position-y={-0.08} scale={grow} renderOrder={order}>
        <sphereGeometry args={[0.035, 12, 8]} />
        <meshBasicMaterial color={color} depthTest={false} depthWrite={false} transparent />
      </mesh>
    </>
  );
  return (
    <group ref={mark} position={[SLIP_MARK.x, SLIP_MARK.y, 0]} rotation-z={-0.2} visible={false}>
      {parts(SLIP_MARK.outline, 1.45, 10)}
      {parts(SLIP_MARK.color, 1, 11)}
    </group>
  );
}

/** Shows the 「！」 `since` seconds after the slip, popping up to full size, or hides it for null. */
function showSlipMark(mark: Object3D | null, since: number | null) {
  if (!mark) return;
  mark.visible = since !== null;
  if (since === null) return;
  const t = Math.min(since / SLIP_POP_S, 1);
  // Up to 1.2× and back to 1 over the pop, then a gentle bob.
  const pop = t < 1 ? Math.sin((t * Math.PI) / 2) * (1 + 0.2 * Math.sin(t * Math.PI)) : 1;
  mark.scale.setScalar(Math.max(pop, 0.01));
  mark.position.y = SLIP_MARK.y + 0.02 * Math.sin(since * 8);
}

/**
 * Into `out`: where the camera goes to look down on the whole opponent half, from PLACE_FROM, far
 * enough back that the half and PLACE_MARGIN around it fit the screen both ways.
 */
function placeCamera(size: { width: number; height: number }, out: Vector3): Vector3 {
  const halfV = Math.tan(((FOV / 2) * Math.PI) / 180);
  const halfH = halfV * (size.width / Math.max(1, size.height));
  const across = COURT.width / 2 + PLACE_MARGIN;
  const along = COURT.length / 4 + PLACE_MARGIN;
  const distance = Math.max(across / halfH, along / halfV);
  return out.copy(PLACE_FROM).multiplyScalar(distance).add(PLACE_LOOK);
}

function copyTransform(body: Body, object: Object3D | null) {
  if (!object) return;
  object.position.set(body.position.x, body.position.y, body.position.z);
  object.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
}

/**
 * The screen box around a thrower standing at `feet`, and how far a sideways drag moves them per pixel.
 * `a` and `b` are scratch vectors.
 */
function screenBox(
  feet: Vector3,
  camera: Camera,
  size: { width: number; height: number },
  a: Vector3,
  b: Vector3,
): ThrowerOnScreen | null {
  const toScreen = (v: Vector3) => {
    v.project(camera);
    return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height, ahead: v.z < 1 };
  };
  const { height, halfWidth } = THROWER_BOX;
  const left = toScreen(a.copy(feet).setX(feet.x - halfWidth).setY(height / 2));
  const right = toScreen(b.copy(feet).setX(feet.x + halfWidth).setY(height / 2));
  const top = toScreen(a.copy(feet).setY(height));
  const bottom = toScreen(b.copy(feet));
  if (!left.ahead || !right.ahead || right.x - left.x < 1) return null;
  return {
    left: left.x,
    right: right.x,
    top: top.y,
    bottom: bottom.y,
    metresPerPixel: (2 * halfWidth) / (right.x - left.x),
  };
}

/**
 * Moves the preview dots onto the predicted path, or hides them when there is nothing to show.
 * Returns where the throw would land, or null.
 */
function showPreview(
  aim: Aim | null,
  line: number,
  projectile: Projectile,
  ground: RollModel,
  flight: (Object3D | null)[],
  roll: (Object3D | null)[],
  landing: Object3D | null,
) {
  const path = aim ? previewTrajectory(aim, line, projectile, ground, FLIGHT_POINTS, ROLL_POINTS) : null;
  const place = (objects: (Object3D | null)[], points: { x: number; y: number; z: number }[] | undefined) =>
    objects.forEach((o, i) => {
      if (!o) return;
      const p = points?.[i];
      o.visible = !!p;
      if (p) o.position.set(p.x, Math.max(p.y, 0.02), p.z);
    });
  place(flight, path?.flight);
  place(roll, path?.roll);
  const land = path?.roll[0] ?? null;
  if (landing) {
    landing.visible = !!land;
    if (land) landing.position.set(land.x, 0.004, land.z);
  }
  return land;
}

/** A strip of `points` pairs of vertices, each pair joined to the next by two triangles. */
function makeBandGeometry(points: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points * 2 * 3), 3));
  const index: number[] = [];
  for (let i = 0; i < points - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geometry.setIndex(index);
  return geometry;
}

/**
 * Shows the spread band and landing area for `aim` thrown with `spread`, in place of the path's dots (both the
 * flight's and the yellow roll line down the middle, issue #167) and the landing ring, or hides them for an exact
 * throw or no throw. The spread is only worked out again when
 * the aim moves.
 */
function showSpread(
  spread: ThrowSpread | null,
  aim: Aim | null,
  line: number,
  laidOutFor: MutableRefObject<string | null>,
  band: Mesh | null,
  area: Object3D | null,
  ring: Object3D | null,
  pathDots: (Object3D | null)[][],
) {
  const on = !!(spread && aim);
  if (band) band.visible = on;
  if (area) area.visible = on;
  if (!spread || !aim) return;
  if (ring) ring.visible = false;
  pathDots.forEach((dots) => dots.forEach((dot) => dot && (dot.visible = false)));

  const key = [aim.x, aim.yaw, aim.pitch, aim.power, line, spread.yaw, spread.pitch, spread.power, spread.tail].join();
  if (laidOutFor.current === key) return;
  laidOutFor.current = key;
  const { left, right, landing } = spreadPreview(aim, line, spread, BAND_POINTS);

  if (band) {
    const position = band.geometry.getAttribute('position') as BufferAttribute;
    left.forEach((l, i) => {
      const r = right[i];
      position.setXYZ(i * 2, l.x, Math.max(l.y, 0.01), l.z);
      position.setXYZ(i * 2 + 1, r.x, Math.max(r.y, 0.01), r.z);
    });
    position.needsUpdate = true;
  }
  if (area) {
    area.position.set(landing.x, 0, landing.z);
    area.rotation.y = -landing.yaw;
    area.scale.set(Math.max(landing.across, MIN_LANDING_RADIUS), 1, Math.max(landing.along, MIN_LANDING_RADIUS));
  }
}

/** One of the opponent team watching, and where they stand on the ground. */
export interface Spectator {
  character: Character;
  x: number;
  z: number;
}

/** Where the watchers look: the middle of the court. */
const WATCHED = { x: 0, z: 0 } as const;

/**
 * The few of the opponent team watching, each where they stand and facing the middle of the court with arms
 * folded. Each new hit worth applause has them unfold their arms and clap for a moment, then fold them again.
 * They have no bodies in the physics. Where they stand holds still, so it is baked (issue #142).
 */
const Spectators = memo(function Spectators({ team, hit }: { team: readonly Spectator[]; hit: Hit | null }) {
  const rigs = useRef<(ThrowerRig | null)[]>([]);
  const root = useRef<Group>(null);
  /**
   * Whether the watchers stand with arms folded, posed and held so (issue #243): their joints' transforms are then
   * not worked out each frame, nor those of every part hanging from them.
   */
  const held = useRef(false);
  useLayoutEffect(() => {
    held.current = false;
    return bake(root.current!);
  }, [team]);
  /** The hit last seen, and the clock time it was applauded from, or null while not applauding. */
  const seen = useRef<Hit | null>(null);
  const cheeredAt = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (hit !== seen.current) {
      seen.current = hit;
      if (applauds(hit)) cheeredAt.current = clock.elapsedTime;
    }
    const pose = cheeredAt.current === null ? null : applausePose(clock.elapsedTime - cheeredAt.current);
    if (pose === null) cheeredAt.current = null;
    const still = pose === null;
    if (still && held.current) return;
    if (held.current) holdMoving(root.current!, false);
    for (const rig of rigs.current) rig?.watch(pose);
    if (still) holdMoving(root.current!, true);
    held.current = still;
  });
  return (
    <group ref={root}>
      {team.map(({ character, x, z }, i) => (
        <group
          key={`${i}:${character.id}`}
          position={[x, 0, z]}
          // The model faces -Z; turn it to face the middle of the court.
          rotation-y={Math.atan2(x - WATCHED.x, z - WATCHED.z)}
        >
          <ThrowerModel character={character} rig={(r) => void (rigs.current[i] = r)} />
        </group>
      ))}
    </group>
  );
});

/**
 * A dotted line from the throwing line down the column of each of the opponent's baseline kubbs. Every dash is one
 * instance of a single mesh, so the hundred or so of them cost one draw call (issue #134).
 */
const ColumnGuides = memo(function ColumnGuides({ columns, fromZ }: { columns: readonly Spot[]; fromZ: number }) {
  const geometry = useMemo(() => new PlaneGeometry(DASH.width, DASH.length).rotateX(-Math.PI / 2), []);
  const material = useMemo(() => new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  const dashes = useMemo(
    () =>
      columns.flatMap(({ x, z }) => {
        const stop = z + KUBB_SIZE.d;
        const count = Math.max(0, Math.floor((fromZ - stop) / (DASH.length + DASH.gap)));
        return Array.from({ length: count }, (_, i) => ({ x, z: fromZ - (i + 0.5) * (DASH.length + DASH.gap) }));
      }),
    [columns, fromZ],
  );
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const at = new Matrix4();
    dashes.forEach(({ x, z }, i) => m.setMatrixAt(i, at.makeTranslation(x, 0.0025, z)));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [dashes]);
  if (dashes.length === 0) return null;
  // A new mesh whenever the number of dashes changes: an instanced mesh's capacity is fixed when it is made.
  return <instancedMesh key={dashes.length} ref={mesh} args={[geometry, material, dashes.length]} />;
});

/** The ground around the court, and with `lined` the court itself: its surface, lines and stakes. */
const Court = memo(function Court({ stage, lined }: { stage: StageId; lined: boolean }) {
  const halfL = COURT.length / 2;
  const groundId = STAGES[stage].ground;
  const { colors } = GROUNDS[groundId];
  const textures = useMemo(
    () => ({
      outfield: makeGroundTexture(groundId, colors.outfield, OUTFIELD / TILE_METRES, OUTFIELD / TILE_METRES),
      court: makeGroundTexture(groundId, colors.court, COURT.width / TILE_METRES, COURT.length / TILE_METRES),
    }),
    [groundId, colors],
  );
  useEffect(
    () => () => {
      textures.outfield.dispose();
      textures.court.dispose();
    },
    [textures],
  );
  // It holds still: baked once laid out (issue #142).
  const root = useRef<Group>(null);
  useLayoutEffect(() => bake(root.current!), [stage, lined]);
  return (
    <group ref={root}>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
        <planeGeometry args={[OUTFIELD, OUTFIELD]} />
        <meshStandardMaterial map={textures.outfield} />
      </mesh>
      {lined && (
        <>
          <mesh rotation-x={-Math.PI / 2}>
            <planeGeometry args={[COURT.width, COURT.length]} />
            <meshStandardMaterial map={textures.court} />
          </mesh>
          {[-halfL, 0, halfL].map((z) => (
            <Line key={`h${z}`} x={0} z={z} w={COURT.width} d={LINE_WIDTH} color={colors.line} />
          ))}
          {[-COURT.width / 2, COURT.width / 2].map((x) => (
            <Line key={`v${x}`} x={x} z={0} w={LINE_WIDTH} d={COURT.length} color={colors.line} />
          ))}
          {/* The stakes: one at each corner and one at each end of the centre line. */}
          {STAKES.map(({ x, z }) => (
            <mesh key={`${x}:${z}`} position={[x, 0.15, z]}>
              <cylinderGeometry args={[0.02, 0.02, 0.3, 8]} />
              <meshStandardMaterial color={colors.line} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
});

function Line({ x, z, w, d, color }: { x: number; z: number; w: number; d: number; color: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, 0.001, z]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}
