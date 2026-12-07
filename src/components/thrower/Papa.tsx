// The dad, in the low-poly look (issue #179): side-parted hair and glasses, a shirt and tie with a pen in the pocket,
// sleeves rolled up, a watch, chinos and leather shoes. Coordinates are as in the other thrower parts.

import { Vector3 } from 'three';

import { Character } from '../../game/characters';
import { ArmRing, Band, Bar, Ears, NeckBand, OnFront, RolledSleeve, Shoe } from './clothes';
import { Faceted, strand } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const COLLAR = '#e3edf7';
const POCKET = '#7d9fc6';
const STRIPE = '#b8433a';
const BELT = '#4a3020';
const BUCKLE = '#cfc6b0';
const FRAME = '#2a2a2a';
const WATCH = '#d8c07a';
/** The chinos' own khaki, darker, for the turn-ups. */
const TURN_UP = '#8f7548';

/** Locks swept across the top from a parting on the left, and a short one falling the other way. */
const QUIFF = [
  strand(v(-0.35, 1.0, 0.1), v(0.1, 1.14, -0.55), v(0.7, 0.75, -0.72), r * 0.22),
  strand(v(-0.3, 0.98, -0.2), v(0.02, 1.0, -0.86), v(0.45, 0.68, -0.88), r * 0.18),
  strand(v(-0.1, 1.04, 0.35), v(0.4, 1.06, -0.1), v(0.85, 0.72, -0.35), r * 0.2),
  strand(v(-0.42, 0.98, 0), v(-0.76, 0.86, -0.45), v(-0.86, 0.5, -0.55), r * 0.15),
];

/** Short hair parted on the left, the sides kept short down to the sideburns, and ears showing. */
export function PapaHair({ character }: { character: Character }) {
  const { hair } = character.colors;
  return (
    <>
      <mesh>
        <sphereGeometry args={[r * 1.05, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.3]} />
        <Faceted color={hair} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.045, 8, 4, 0, Math.PI, 0, Math.PI * 0.66]} />
        <Faceted color={hair} />
      </mesh>
      {QUIFF.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Faceted color={hair} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.93, r * 0.22, -r * 0.16]} rotation-y={side * 0.3}>
          <boxGeometry args={[r * 0.14, r * 0.5, r * 0.34]} />
          <Faceted color={hair} />
        </mesh>
      ))}
      <Ears character={character} />
    </>
  );
}

/** Round-ish glasses: a rim round each eye, a bridge, and arms back to the ears, each in two pieces round the head. */
export function PapaGlasses() {
  const y = r * 0.12;
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * r * 0.36, y, -r * 1.08]}>
            <torusGeometry args={[r * 0.22, r * 0.035, 3, 6]} />
            <Faceted color={FRAME} />
          </mesh>
          <Bar from={v(side * 0.6, 0.14, -1.05)} to={v(side * 0.92, 0.14, -0.62)} thickness={r * 0.05} color={FRAME} />
          <Bar from={v(side * 0.92, 0.14, -0.62)} to={v(side * 1.04, 0.1, -0.05)} thickness={r * 0.05} color={FRAME} />
        </group>
      ))}
      <mesh position={[0, y + r * 0.04, -r * 1.06]}>
        <boxGeometry args={[r * 0.3, r * 0.05, r * 0.05]} />
        <Faceted color={FRAME} />
      </mesh>
    </>
  );
}

/** A shirt with a collar, a striped tie, a pocket with a pen, tucked into chinos under a belt. */
export function PapaOutfit({ character }: { character: Character }) {
  const { legs, trim } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  return (
    <>
      <NeckBand color={COLLAR} />
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.045} y={top - 0.03} lift={0.004}>
          <mesh rotation-z={side * 0.55}>
            <boxGeometry args={[0.075, 0.05, 0.008]} />
            <Faceted color={COLLAR} />
          </mesh>
        </OnFront>
      ))}
      {/* The tie: a knot, a blade widening down to a point, and stripes across it. */}
      <OnFront character={character} y={top - 0.04} lift={0.012}>
        <mesh>
          <boxGeometry args={[0.04, 0.035, 0.022]} />
          <Faceted color={trim} />
        </mesh>
      </OnFront>
      <OnFront character={character} y={top - 0.19} lift={0.006}>
        <mesh scale={[1, 1, 0.22]}>
          <cylinderGeometry args={[0.02, 0.034, 0.26, 4, 1, false, Math.PI / 4]} />
          <Faceted color={trim} />
        </mesh>
        <mesh position-y={-0.15} rotation-x={Math.PI} scale={[1, 1, 0.22]}>
          <coneGeometry args={[0.034, 0.04, 4, 1, false, Math.PI / 4]} />
          <Faceted color={trim} />
        </mesh>
        {[0.06, -0.02, -0.1].map((y) => (
          <mesh key={y} position={[0, y, -0.006]} rotation-z={0.6}>
            <boxGeometry args={[0.05, 0.008, 0.004]} />
            <Faceted color={STRIPE} />
          </mesh>
        ))}
      </OnFront>
      {/* A pocket on the left of the chest, a pen clipped in it. */}
      <OnFront character={character} x={-0.085} y={top - 0.17} lift={0.003}>
        <mesh>
          <boxGeometry args={[0.07, 0.075, 0.006]} />
          <Faceted color={POCKET} />
        </mesh>
        <mesh position={[0.018, 0.045, -0.005]}>
          <cylinderGeometry args={[0.006, 0.006, 0.06, 4]} />
          <Faceted color={trim} />
        </mesh>
      </OnFront>
      <Band character={character} y={TORSO.bottom + 0.015} height={0.03} color={legs} out={0.003} />
      <Band character={character} y={TORSO.bottom + 0.05} height={0.045} color={BELT} />
      <OnFront character={character} y={TORSO.bottom + 0.05} lift={0.012}>
        <mesh>
          <boxGeometry args={[0.05, 0.04, 0.01]} />
          <Faceted color={BUCKLE} />
        </mesh>
      </OnFront>
    </>
  );
}

/** Sleeves rolled up to the elbow, and a watch on the left wrist. */
export function PapaArm({ character, side }: { character: Character; side: -1 | 1 }) {
  return (
    <>
      <RolledSleeve character={character} cuff={character.colors.body} />
      {side === -1 && (
        <>
          <ArmRing along={0.86} color={FRAME} height={0.022} grow={1.08} />
          <mesh position={[0, -ARM.length * 0.86, -ARM.radius * 0.95]}>
            <boxGeometry args={[0.03, 0.026, 0.012]} />
            <Faceted color={WATCH} />
          </mesh>
        </>
      )}
    </>
  );
}

/** The chinos' turn-ups over the shoes. */
export function PapaLeg() {
  return (
    <mesh position-y={0.085}>
      <cylinderGeometry args={[LEG.radius * 0.92, LEG.radius * 0.94, 0.026, 6]} />
      <Faceted color={TURN_UP} />
    </mesh>
  );
}

export const PapaShoe = ({ character }: { character: Character }) => <Shoe color={character.colors.shoes} sole="#2a1a10" />;
