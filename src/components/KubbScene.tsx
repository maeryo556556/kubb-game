import { Canvas, useFrame } from '@react-three/fiber/native';
import { useMemo, useRef } from 'react';
import type { Body } from 'cannon-es';
import { Object3D, Vector3 } from 'three';

import { Aim, BATON, COURT, KING_SIZE, KUBB_SIZE, previewArc, THROW_ORIGIN } from '../game/court';
import { KubbWorld } from '../game/KubbWorld';

const GRASS = '#4f9a3a';
const OUTFIELD = '#3c7a2c';
const WOOD = '#d8b27a';
const KING_WOOD = '#c48a45';
const BATON_WOOD = '#8a5a2b';
const LINE_WIDTH = 0.04;

const HOME_CAMERA = new Vector3(0, 2.1, THROW_ORIGIN.z + 3);
const HOME_LOOK = new Vector3(0, 0.2, -2);
const FOLLOW_OFFSET = new Vector3(0, 1.6, 3.2);
const MAX_FRAME_DT = 0.1;

interface Props {
  world: KubbWorld;
  aim: Aim | null;
  onBatonSettled: () => void;
}

export function KubbScene(props: Props) {
  return (
    <Canvas camera={{ position: HOME_CAMERA.toArray(), fov: 50, near: 0.05, far: 100 }}>
      <color attach="background" args={['#9fd3f5']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 8, 5]} intensity={1.4} />
      <Court />
      <Simulation {...props} />
    </Canvas>
  );
}

function Simulation({ world, aim, onBatonSettled }: Props) {
  const objects = useRef<(Object3D | null)[]>([]);
  const batonObject = useRef<Object3D>(null);
  const look = useRef(HOME_LOOK.clone());
  const scratch = useMemo(() => ({ goal: new Vector3(), look: new Vector3() }), []);
  const settledRef = useRef(onBatonSettled);
  settledRef.current = onBatonSettled;

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, MAX_FRAME_DT);
    if (world.step(dt)) settledRef.current();

    world.pieces.forEach((piece, i) => copyTransform(piece.body, objects.current[i]));
    copyTransform(world.baton, batonObject.current);

    // Stay behind the thrower while aiming; follow the baton once it is in the air.
    const following = world.state !== 'holding';
    const b = world.baton.position;
    const goal = following ? scratch.goal.set(b.x, 0, b.z).add(FOLLOW_OFFSET) : HOME_CAMERA;
    const goalLook = following ? scratch.look.set(b.x, b.y * 0.5, b.z - 1) : HOME_LOOK;
    const t = 1 - Math.exp(-3 * dt);
    camera.position.lerp(goal, t);
    look.current.lerp(goalLook, t);
    camera.lookAt(look.current);
  });

  return (
    <>
      {world.pieces.map((piece, i) => {
        const size = piece.spec.kind === 'king' ? KING_SIZE : KUBB_SIZE;
        return (
          <mesh key={piece.spec.id} ref={(o) => void (objects.current[i] = o)}>
            <boxGeometry args={[size.w, size.h, size.d]} />
            <meshStandardMaterial color={piece.spec.kind === 'king' ? KING_WOOD : WOOD} />
          </mesh>
        );
      })}
      <mesh ref={batonObject}>
        <cylinderGeometry args={[BATON.radius, BATON.radius, BATON.length, 12]} />
        <meshStandardMaterial color={BATON_WOOD} />
      </mesh>
      {aim && <AimPreview aim={aim} />}
    </>
  );
}

function copyTransform(body: Body, object: Object3D | null) {
  if (!object) return;
  object.position.set(body.position.x, body.position.y, body.position.z);
  object.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
}

function AimPreview({ aim }: { aim: Aim }) {
  const points = useMemo(() => previewArc(aim), [aim]);
  return (
    <>
      {points.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]}>
          <sphereGeometry args={[0.03, 6, 6]} />
          <meshBasicMaterial color={aim.power > 0.85 ? '#ff6b4a' : '#ffffff'} />
        </mesh>
      ))}
    </>
  );
}

function Court() {
  const halfL = COURT.length / 2;
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={OUTFIELD} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[COURT.width, COURT.length]} />
        <meshStandardMaterial color={GRASS} />
      </mesh>
      {[-halfL, 0, halfL].map((z) => (
        <Line key={`h${z}`} x={0} z={z} w={COURT.width} d={LINE_WIDTH} />
      ))}
      {[-COURT.width / 2, COURT.width / 2].map((x) => (
        <Line key={`v${x}`} x={x} z={0} w={LINE_WIDTH} d={COURT.length} />
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[(sx * COURT.width) / 2, 0.15, sz * halfL]}>
            <cylinderGeometry args={[0.02, 0.02, 0.3, 8]} />
            <meshStandardMaterial color="#f4f4f4" />
          </mesh>
        )),
      )}
    </>
  );
}

function Line({ x, z, w, d }: { x: number; z: number; w: number; d: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, 0.001, z]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial color="#f4f4f4" />
    </mesh>
  );
}
