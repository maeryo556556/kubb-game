// The angel, in the low-poly look (issue #179): a glowing halo over curly golden hair, white feathered wings, a long
// white robe with a gold neckline, a gold cord at the waist with tassels and a small trumpet, wide sleeves edged in gold,
// and sandals laced up the ankle. Coordinates are as in the other thrower parts.

import { Vector3 } from 'three';

import { Character } from '../../game/characters';
import { PAINTED } from '../bake';
import { ArmRing, Band, Ears, OnBack, OnFront, TORSO_FACETS, TORSO_TURN, frontAt } from './clothes';
import { Faceted, jitter, strand } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const GOLD = '#e2b340';
const FEATHER = '#ffffff';
const FEATHER_SHADE = '#e6eaf2';
const SANDAL = '#b5833d';

/** Curls round the hairline and down the back of the head, each a little ball of hair. */
const CURLS = [
  ...[-0.62, -0.31, 0, 0.31, 0.62].map((x) => ({ at: v(x, 0.68 - Math.abs(x) * 0.25, -0.72), size: 0.24 })),
  ...[-1, 1].flatMap((side) => [
    { at: v(side * 0.9, 0.42, -0.35), size: 0.26 },
    { at: v(side * 0.98, 0.05, -0.05), size: 0.26 },
    { at: v(side * 0.9, -0.3, 0.3), size: 0.24 },
  ]),
  ...[-0.6, 0, 0.6].flatMap((x) => [
    { at: v(x, 0.35, 0.92), size: 0.28 },
    { at: v(x * 0.9, -0.15, 0.95), size: 0.27 },
  ]),
];

/** A lock falling over the forehead from the parting. */
const FORELOCK = strand(v(0.1, 0.95, -0.3), v(0.25, 0.92, -0.95), v(0.35, 0.55, -1.02), r * 0.16);

/** A ring of light over the head, unlit so it glows in shade, and painted on so it bakes with the eyes. */
function Halo() {
  return (
    <mesh position-y={r * 1.42} rotation-x={Math.PI / 2 - 0.25}>
      <torusGeometry args={[r * 0.72, r * 0.09, 3, 10]} />
      <meshBasicMaterial color="#ffe27a" userData={PAINTED} />
    </mesh>
  );
}

/** Curly golden hair over the top and back of the head, and a halo over it. */
export function AngelHalo({ character }: { character: Character }) {
  const { hair } = character.colors;
  return (
    <>
      <mesh>
        <sphereGeometry args={[r * 1.05, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.33]} />
        <Faceted color={hair} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.04, 8, 4, 0, Math.PI, 0, Math.PI * 0.72]} />
        <Faceted color={hair} />
      </mesh>
      {CURLS.map(({ at, size }, i) => (
        <mesh key={i} position={at} rotation={[jitter(i) * 2, jitter(i + 50) * 2, 0]}>
          <sphereGeometry args={[r * size, 5, 3]} />
          <Faceted color={hair} />
        </mesh>
      ))}
      <mesh geometry={FORELOCK}>
        <Faceted color={hair} />
      </mesh>
      <Ears character={character} />
      <Halo />
    </>
  );
}

/** Feathers in a wing, from the shoulder out: how long each is, and its angle down from pointing straight out. */
const FEATHERS = [
  { length: 0.24, angle: -0.35 },
  { length: 0.22, angle: 0.05 },
  { length: 0.19, angle: 0.45 },
  { length: 0.16, angle: 0.85 },
  { length: 0.12, angle: 1.25 },
] as const;

/**
 * A wing on the back, rising up and out to `side` and swept back: a curved leading edge with feathers hanging from it.
 * It stays narrow and high, inside the shoulders' width, so that it does not cover the throwing arm from behind.
 */
function Wing({ side }: { side: -1 | 1 }) {
  const edge = strand(new Vector3(0, 0, 0), new Vector3(side * 0.07, 0.17, 0.02), new Vector3(side * 0.16, 0.3, 0.05), 0.028, 4);
  return (
    <group rotation-y={side * -0.5}>
      <mesh geometry={edge}>
        <Faceted color={FEATHER} />
      </mesh>
      {FEATHERS.map(({ length, angle }, i) => {
        // Each feather hangs from a point up the leading edge, fanning from up-and-out to nearly straight down.
        const root = new Vector3(side * (0.02 + i * 0.033), 0.04 + i * 0.06, 0.02 + i * 0.006);
        return (
          <group key={i} position={root} rotation-z={side * (Math.PI / 2 - angle)}>
            <mesh position-y={-length / 2} scale={[0.75, length / 0.1, 0.25]}>
              <sphereGeometry args={[0.05, 4, 2]} />
              <Faceted color={i % 2 === 0 ? FEATHER : FEATHER_SHADE} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

const ROBE = { top: 0.15, bottom: 0.25, height: 0.44 } as const;

/**
 * A robe down to the ankles with a gold hem and neckline, a gold cord knotted at the waist with tassels and a small
 * trumpet hanging from it, and wings on the back.
 */
export function AngelOutfit({ character }: { character: Character }) {
  const { body } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  const waist = TORSO.bottom + 0.12;
  const hem = TORSO.bottom - ROBE.height;
  return (
    <>
      <mesh position-y={TORSO.bottom - ROBE.height / 2 + 0.02}>
        <cylinderGeometry args={[ROBE.top, ROBE.bottom, ROBE.height, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={body} />
      </mesh>
      <mesh position-y={hem + 0.035}>
        <cylinderGeometry args={[ROBE.bottom * 0.99, ROBE.bottom * 1.03, 0.03, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={GOLD} />
      </mesh>
      {/* Folds down the front of the robe. */}
      {[-0.08, 0.08].map((x) => {
        const lean = Math.atan2(ROBE.bottom - ROBE.top, ROBE.height);
        return (
          <mesh
            key={x}
            position={[x * 1.3, TORSO.bottom - ROBE.height / 2, -((ROBE.top + ROBE.bottom) / 2) * Math.cos(TORSO_TURN) - 0.004]}
            rotation-x={-lean}
          >
            <boxGeometry args={[0.014, ROBE.height * 0.85, 0.014]} />
            <Faceted color={FEATHER_SHADE} />
          </mesh>
        );
      })}
      {/* A gold V at the neck. */}
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.045} y={top - 0.07} lift={0.003}>
          <mesh rotation-z={side * 0.45}>
            <boxGeometry args={[0.022, 0.14, 0.008]} />
            <Faceted color={GOLD} />
          </mesh>
        </OnFront>
      ))}
      {/* The cord: round the waist, a knot, and two tassels. */}
      <Band character={character} y={waist} height={0.028} color={GOLD} out={0.006} />
      <OnFront character={character} x={0.05} y={waist} lift={0.014}>
        <mesh>
          <sphereGeometry args={[0.022, 5, 3]} />
          <Faceted color={GOLD} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.016, -0.08, 0]} rotation-z={side * 0.12}>
            <mesh position-y={0.03}>
              <cylinderGeometry args={[0.005, 0.005, 0.08, 4]} />
              <Faceted color={GOLD} />
            </mesh>
            <mesh position-y={-0.02}>
              <coneGeometry args={[0.016, 0.04, 5]} />
              <Faceted color={GOLD} />
            </mesh>
          </group>
        ))}
      </OnFront>
      {/* A small trumpet hung from the cord on the left hip, its bell down. */}
      <group position={[-0.15, waist - 0.07, -frontAt('slim', -0.15, waist) * 0.7]} rotation-z={0.25}>
        <mesh>
          <cylinderGeometry args={[0.008, 0.008, 0.12, 5]} />
          <Faceted color={GOLD} />
        </mesh>
        <mesh position-y={-0.08}>
          <cylinderGeometry args={[0.009, 0.032, 0.05, 7]} />
          <Faceted color={GOLD} />
        </mesh>
        <mesh position-y={0.065}>
          <cylinderGeometry args={[0.012, 0.008, 0.015, 5]} />
          <Faceted color={GOLD} />
        </mesh>
      </group>
      {/* The wings, from between the shoulder blades, kept high and swept back so the aiming camera sees past them. */}
      <OnBack character={character} y={TORSO.bottom + TORSO.height * 0.66} lift={0.01}>
        {[-1, 1].map((side) => (
          <group key={side} position-x={side * 0.04}>
            <Wing side={side as -1 | 1} />
          </group>
        ))}
      </OnBack>
    </>
  );
}

/** A sleeve flaring wide at the wrist, edged in gold, and a gold bangle. */
export function AngelArm({ character }: { character: Character }) {
  const { body } = character.colors;
  const cuff = -ARM.length * 0.78;
  return (
    <>
      <mesh position-y={cuff}>
        <cylinderGeometry args={[ARM.radius * 1.05, ARM.radius * 1.7, ARM.length * 0.22, 7]} />
        <Faceted color={body} />
      </mesh>
      <mesh position-y={cuff - ARM.length * 0.11}>
        <cylinderGeometry args={[ARM.radius * 1.72, ARM.radius * 1.75, 0.018, 7]} />
        <Faceted color={GOLD} />
      </mesh>
      <ArmRing along={0.96} color={GOLD} height={0.014} grow={0.98} />
    </>
  );
}

/** Sandal laces criss-crossing up the ankle. */
export function AngelLeg() {
  return (
    <>
      {[0.05, 0.09, 0.13].map((y, i) => (
        <mesh key={y} position-y={y} rotation-z={i % 2 === 0 ? 0.25 : -0.25}>
          <cylinderGeometry args={[LEG.radius * 0.9, LEG.radius * 0.9, 0.012, 6]} />
          <Faceted color={SANDAL} />
        </mesh>
      ))}
    </>
  );
}

/** A bare foot on a sandal: the sole, and straps over the toes and the instep. */
export function AngelShoe({ character }: { character: Character }) {
  const { skin } = character.colors;
  return (
    <>
      <mesh position={[0, 0.016, -0.03]} scale={[0.85, 0.75, 1.4]}>
        <sphereGeometry args={[0.065, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={skin} />
      </mesh>
      <mesh position={[0, 0.008, -0.03]}>
        <boxGeometry args={[0.12, 0.016, 0.2]} />
        <Faceted color={SANDAL} />
      </mesh>
      {[-0.1, -0.02].map((z) => (
        <mesh key={z} position={[0, 0.03, z]} rotation-x={z < -0.05 ? -0.4 : -0.15}>
          <boxGeometry args={[0.115, 0.014, 0.022]} />
          <Faceted color={SANDAL} />
        </mesh>
      ))}
    </>
  );
}
