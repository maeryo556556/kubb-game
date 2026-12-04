import { Canvas, useFrame } from '@react-three/fiber/native';
import { useEffect, useMemo, useRef } from 'react';
import type { Body } from 'cannon-es';
import { Group, MeshBasicMaterial, Object3D, Vector3 } from 'three';

import { Aim, BATON, COURT, HOLD, KUBB_SIZE, PLAYER_BASELINE_Z, previewTrajectory } from '../game/court';
import { Character } from '../game/characters';
import { KubbWorld } from '../game/KubbWorld';
import { GROUNDS, RollModel, STAGES, StageId } from '../game/stages';
import { makeGroundTexture, TILE_METRES } from './groundTexture';
import { KingModel } from './KingModel';
import { Scenery } from './Scenery';
import { ThrowerModel, armAngle, handOffset } from './ThrowerModel';
import { THROW_KIND } from './ThrowKindBanner';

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
const FLIGHT_POINTS = 24;
const ROLL_POINTS = 8;
const FOLLOW_OFFSET = new Vector3(0, 1.6, 3.2);
const MAX_FRAME_DT = 0.1;
const ARROW = { length: 2.4, width: 0.05, head: 0.14 } as const;

/**
 * What to draw on a held throw: only the direction while the throw is being set up, or the full arc,
 * landing and roll once a power is chosen.
 */
export type Preview = { kind: 'direction'; yaw: number } | { kind: 'arc'; aim: Aim };

interface Props {
  world: KubbWorld;
  /** Read every frame: what to preview, or null to hide the preview. */
  preview: () => Preview | null;
  onSettled: () => void;
  /** Who is throwing, or null for nobody on the line. */
  thrower: Character | null;
  stage: StageId;
}

export function KubbScene(props: Props) {
  return (
    <Canvas camera={{ position: START_CAMERA.toArray(), fov: 50, near: 0.05, far: 100 }}>
      <color attach="background" args={[STAGES[props.stage].sky]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 8, 5]} intensity={1.4} />
      <Court stage={props.stage} />
      <Scenery stage={props.stage} />
      <Simulation {...props} />
    </Canvas>
  );
}

function Simulation({ world, preview, onSettled, thrower }: Props) {
  const objects = useRef<(Object3D | null)[]>([]);
  const batonObject = useRef<Object3D>(null);
  const flightDots = useRef<(Object3D | null)[]>([]);
  const rollDots = useRef<(Object3D | null)[]>([]);
  const landing = useRef<Object3D>(null);
  const arrow = useRef<Object3D>(null);
  const stand = useRef<Object3D>(null);
  const advantageLine = useRef<Object3D>(null);
  const inkastZone = useRef<Object3D>(null);
  const throwerBody = useRef<Group>(null);
  const throwerArm = useRef<Group>(null);
  /** Clock time the projectile last left the hand, or null while it is held. */
  const thrownAt = useRef<number | null>(null);
  const look = useRef(HOME_LOOK.clone());
  const scratch = useMemo(
    () => ({ goal: new Vector3(), look: new Vector3(), home: new Vector3(), homeLook: new Vector3() }),
    [],
  );
  // The aim arrow and landing ring take the colour of the throw in hand: a baton or a kubb to throw in.
  const markMaterial = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity: 0.85 }), []);
  useEffect(() => () => markMaterial.dispose(), [markMaterial]);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  useFrame(({ camera, clock }, delta) => {
    const dt = Math.min(delta, MAX_FRAME_DT);
    if (world.step(dt)) settledRef.current();

    world.pieces.forEach((piece, i) => copyTransform(piece.body, objects.current[i]));
    copyTransform(world.baton, batonObject.current);

    const line = world.throwLine;
    const handZ = line + HOLD.behind;
    const throwingKubb = world.projectile !== world.baton;
    markMaterial.color.set(THROW_KIND[throwingKubb ? 'inkast' : 'baton'].color);
    if (inkastZone.current) inkastZone.current.visible = throwingKubb && world.state === 'holding';
    const shown = world.state === 'holding' ? preview() : null;
    const aim = shown?.kind === 'arc' ? shown.aim : null;
    showPreview(aim, line, world.ground.roll, flightDots.current, rollDots.current, landing.current);
    if (arrow.current) {
      arrow.current.visible = shown?.kind === 'direction';
      if (shown?.kind === 'direction') {
        arrow.current.position.set(world.standingAt, 0.004, handZ);
        arrow.current.rotation.y = -shown.yaw;
      }
    }
    stand.current?.position.set(world.standingAt, 0.003, handZ);
    if (world.state === 'holding') thrownAt.current = null;
    else thrownAt.current ??= clock.elapsedTime;
    if (thrower && throwerBody.current) {
      const offset = handOffset(thrower);
      throwerBody.current.position.set(world.standingAt + offset.x, 0, handZ + offset.z);
    }
    throwerArm.current?.rotation.set(
      armAngle(thrownAt.current === null ? null : clock.elapsedTime - thrownAt.current),
      0,
      0,
    );
    if (advantageLine.current) {
      advantageLine.current.visible = line < PLAYER_BASELINE_Z - 1e-3;
      advantageLine.current.position.z = line;
    }

    // Stay behind the thrower while aiming; follow the baton or kubb once it is in the air.
    const following = world.state !== 'holding';
    const b = world.projectile.position;
    const home = scratch.home.copy(HOME_CAMERA).setX(world.standingAt + OVER_SHOULDER).setZ(handZ + HOME_CAMERA.z);
    const homeLook = scratch.homeLook.copy(HOME_LOOK).setX(world.standingAt * 0.5 + OVER_SHOULDER);
    const goal = following ? scratch.goal.set(b.x, 0, b.z).add(FOLLOW_OFFSET) : home;
    const goalLook = following ? scratch.look.set(b.x, b.y * 0.5, b.z - 1) : homeLook;
    const t = 1 - Math.exp(-3 * dt);
    camera.position.lerp(goal, t);
    look.current.lerp(goalLook, t);
    camera.lookAt(look.current);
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
      <mesh ref={batonObject}>
        <cylinderGeometry args={[BATON.radius, BATON.radius, BATON.length, 12]} />
        <meshStandardMaterial color={BATON_WOOD} />
      </mesh>
      {thrower && (
        <group ref={throwerBody}>
          <ThrowerModel character={thrower} arm={throwerArm} />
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
      {/* Points along -Z before it is turned by the yaw. */}
      <group ref={arrow} visible={false}>
        <mesh rotation-x={-Math.PI / 2} position-z={-ARROW.length / 2} material={markMaterial}>
          <planeGeometry args={[ARROW.width, ARROW.length]} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-z={-ARROW.length - ARROW.head / 2} material={markMaterial}>
          <circleGeometry args={[ARROW.head, 3, Math.PI / 2]} />
        </mesh>
      </group>
      <mesh ref={landing} rotation-x={-Math.PI / 2} visible={false} material={markMaterial}>
        <ringGeometry args={[0.12, 0.17, 24]} />
      </mesh>
    </>
  );
}

function copyTransform(body: Body, object: Object3D | null) {
  if (!object) return;
  object.position.set(body.position.x, body.position.y, body.position.z);
  object.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
}

/** Moves the preview dots onto the predicted path, or hides them when there is nothing to show. */
function showPreview(
  aim: Aim | null,
  line: number,
  ground: RollModel,
  flight: (Object3D | null)[],
  roll: (Object3D | null)[],
  landing: Object3D | null,
) {
  const path = aim ? previewTrajectory(aim, line, ground, FLIGHT_POINTS, ROLL_POINTS) : null;
  const place = (objects: (Object3D | null)[], points: { x: number; y: number; z: number }[] | undefined) =>
    objects.forEach((o, i) => {
      if (!o) return;
      const p = points?.[i];
      o.visible = !!p;
      if (p) o.position.set(p.x, Math.max(p.y, 0.02), p.z);
    });
  place(flight, path?.flight);
  place(roll, path?.roll);
  if (landing) {
    const land = path?.roll[0];
    landing.visible = !!land;
    if (land) landing.position.set(land.x, 0.004, land.z);
  }
}

function Court({ stage }: { stage: StageId }) {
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
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
        <planeGeometry args={[OUTFIELD, OUTFIELD]} />
        <meshStandardMaterial map={textures.outfield} />
      </mesh>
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
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[(sx * COURT.width) / 2, 0.15, sz * halfL]}>
            <cylinderGeometry args={[0.02, 0.02, 0.3, 8]} />
            <meshStandardMaterial color={colors.line} />
          </mesh>
        )),
      )}
    </>
  );
}

function Line({ x, z, w, d, color }: { x: number; z: number; w: number; d: number; color: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, 0.001, z]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}
