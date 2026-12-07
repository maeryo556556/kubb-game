// Shared pieces for the characters remade in the low-poly look for issue #179: where the torso's surface is, so that
// clothes sit on its faces, and parts several of them wear. Coordinates are as in the other thrower parts: metres,
// feet at the origin, facing -Z. Every part is `Faceted`, so all of one joint's parts bake into one draw call.

import { ReactNode } from 'react';
import { Quaternion, Vector3 } from 'three';

import { BodyShape, Character } from '../../game/characters';
import { Faceted } from './lowPoly';
import { ARM, HALF_WIDTH, HEAD, TORSO, torsoDepth } from './rig';

/** Faces round a low-poly torso, turned so that a face, not an edge, looks ahead (see ThrowerModel's Torso). */
export const TORSO_FACETS = 8;
export const TORSO_TURN = Math.PI / TORSO_FACETS;

/** How much of its width a round torso is deep, front to back. */
const DEPTH: Record<Exclude<BodyShape, 'block'>, number> = { barrel: 0.8, slim: 1, round: 0.85 };

/** Half the torso's width at height `y`: its radius across, for the rounded shapes. */
export function torsoRadius(body: BodyShape, y: number): number {
  return body === 'block' ? HALF_WIDTH.block : torsoDepth(body, y) / DEPTH[body];
}

/** How far in front of the axis the low-poly torso's surface is, `x` m to the side, at height `y`. */
export function frontAt(body: BodyShape, x: number, y: number): number {
  if (body === 'block') return torsoDepth(body, y);
  const radius = torsoRadius(body, y);
  if (body === 'round') return DEPTH.round * Math.sqrt(Math.max(0, radius * radius - x * x));
  // The faceted cylinder is the inside of its faces' planes: the front one and its neighbours either side.
  const apothem = radius * Math.cos(TORSO_TURN);
  const front = Math.min(...[-1, 0, 1].map((k) => (apothem - x * Math.sin((k * Math.PI) / 4)) / Math.cos((k * Math.PI) / 4)));
  return front * DEPTH[body];
}

interface OnTorsoProps {
  character: Character;
  x?: number;
  y: number;
  /** How far off the surface. */
  lift?: number;
  children: ReactNode;
}

/** How far the torso's surface leans back toward its top at (x, y), in radians. */
function lean(body: BodyShape, x: number, y: number): number {
  const step = 0.01;
  return Math.atan2(frontAt(body, x, y - step) - frontAt(body, x, y + step), 2 * step);
}

/** Parts lying flat on the front of the torso at (x, y), facing out. */
export function OnFront({ character, x = 0, y, lift = 0, children }: OnTorsoProps) {
  const { body } = character;
  return (
    <group position={[x, y, -(frontAt(body, x, y) + lift)]} rotation-x={lean(body, x, y)}>
      {children}
    </group>
  );
}

/** Parts lying flat on the back of the torso at (x, y), facing out (their front, -Z, against the back). */
export function OnBack({ character, x = 0, y, lift = 0, children }: OnTorsoProps) {
  const { body } = character;
  return (
    <group position={[x, y, frontAt(body, x, y) + lift]} rotation-x={-lean(body, x, y)}>
      {children}
    </group>
  );
}

/** A ring round the torso at height `y`, `height` tall, standing `out` m off it: a belt, a waistband, a stripe. */
export function Band({ character, y, height, color, out = 0.006 }: { character: Character; y: number; height: number; color: string; out?: number }) {
  const { body } = character;
  if (body === 'block') {
    return (
      <mesh position-y={y}>
        <boxGeometry args={[HALF_WIDTH.block * 2 + out * 2, height, torsoDepth('block', y) * 2 + out * 2]} />
        <Faceted color={color} />
      </mesh>
    );
  }
  const top = torsoRadius(body, y + height / 2) + out;
  const bottom = torsoRadius(body, y - height / 2) + out;
  return (
    <mesh position-y={y} scale={[1, 1, DEPTH[body]]}>
      <cylinderGeometry args={[top, bottom, height, TORSO_FACETS, 1, false, TORSO_TURN]} />
      <Faceted color={color} />
    </mesh>
  );
}

/** A ring round the neck, where the head sits on the torso. */
export function NeckBand({ color }: { color: string }) {
  return (
    <mesh position-y={TORSO.bottom + TORSO.height + 0.012}>
      <cylinderGeometry args={[0.1, 0.112, 0.036, TORSO_FACETS, 1, false, TORSO_TURN]} />
      <Faceted color={color} />
    </mesh>
  );
}

const Y = new Vector3(0, 1, 0);

/** A square bar `thickness` across from `from` to `to`. */
export function Bar({ from, to, thickness, color }: { from: Vector3; to: Vector3; thickness: number; color: string }) {
  const along = to.clone().sub(from);
  const turn = new Quaternion().setFromUnitVectors(Y, along.clone().normalize());
  return (
    <mesh position={from.clone().addScaledVector(along, 0.5)} quaternion={turn}>
      <boxGeometry args={[thickness, along.length(), thickness]} />
      <Faceted color={color} />
    </mesh>
  );
}

/** A low shoe, toe forward, on a sole of its own color. */
export function Shoe({ color, sole }: { color: string; sole: string }) {
  return (
    <>
      <mesh position={[0, 0.014, -0.03]} scale={[0.95, 0.85, 1.45]}>
        <sphereGeometry args={[0.07, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={color} />
      </mesh>
      <mesh position={[0, 0.008, -0.03]}>
        <boxGeometry args={[0.13, 0.016, 0.2]} />
        <Faceted color={sole} />
      </mesh>
    </>
  );
}

/** Ears either side of the head, centred on the head. */
export function Ears({ character }: { character: Character }) {
  const r = HEAD.radius;
  return (
    <>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.97, -r * 0.04, r * 0.02]} scale={[0.45, 1, 0.7]}>
          <sphereGeometry args={[r * 0.24, 6, 4]} />
          <Faceted color={character.colors.skin} />
        </mesh>
      ))}
    </>
  );
}

/** A sleeve rolled up to below the elbow, in `cuff`, and the bare forearm under it, on an arm hanging from its shoulder. */
export function RolledSleeve({ character, cuff }: { character: Character; cuff: string }) {
  const top = ARM.length * 0.58;
  const bottom = ARM.length * 0.97;
  return (
    <>
      <mesh position-y={-top + 0.015}>
        <cylinderGeometry args={[ARM.radius * 1.28, ARM.radius * 1.32, 0.055, 6]} />
        <Faceted color={cuff} />
      </mesh>
      <mesh position-y={-(top + bottom) / 2}>
        <cylinderGeometry args={[ARM.radius * 0.95, ARM.radius * 0.89, bottom - top, 6]} />
        <Faceted color={character.colors.skin} />
      </mesh>
    </>
  );
}

/** A ring round an arm hanging from its shoulder, `along` of the way down it: a cuff, a bracelet, a watch strap. */
export function ArmRing({ along, color, height = 0.02, grow = 1.12 }: { along: number; color: string; height?: number; grow?: number }) {
  const radius = ARM.radius * (1 - 0.15 * along) * grow;
  return (
    <mesh position-y={-ARM.length * along}>
      <cylinderGeometry args={[radius, radius, height, 6]} />
      <Faceted color={color} />
    </mesh>
  );
}
