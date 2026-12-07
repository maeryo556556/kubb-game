// The doctor, a scientist, in the low-poly look (issue #179): a bald crown with wild white hair at the sides and back,
// goggles pushed up on the forehead, a bushy white moustache, a white lab coat open over a shirt and red bow tie, pens
// and a name badge on the chest, a flask of green potion in the coat pocket, coat tails over grey trousers, and brown
// shoes. Coordinates are as in the other thrower parts.

import { BufferGeometry, Vector3 } from 'three';

import { Character } from '../../game/characters';
import { Band, Ears, OnFront, Shoe, frontAt } from './clothes';
import { Faceted, loft, strand } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const SHIRT = '#bfd8f0';
const BOW = '#c0392b';
const COAT_SHADE = '#dfe4ea';
const BADGE = '#3f7fd1';
const PENS = ['#2b6cc4', '#d64541', '#2e2e2e'] as const;
const GLASS = '#e8f6f8';
const POTION = '#5fd36b';
const CORK = '#a8763e';

/** Tufts of wild hair sticking out at the sides and the back, below the bald crown. */
const TUFTS = [
  ...[-1, 1].flatMap((side) => [
    strand(v(side * 0.85, 0.35, -0.2), v(side * 1.3, 0.5, -0.25), v(side * 1.55, 0.7, -0.1), r * 0.24),
    strand(v(side * 0.9, 0.1, 0.1), v(side * 1.4, 0.1, 0.15), v(side * 1.7, 0.25, 0.35), r * 0.26),
    strand(v(side * 0.85, -0.15, 0.2), v(side * 1.25, -0.3, 0.35), v(side * 1.5, -0.25, 0.6), r * 0.22),
  ]),
  ...[-0.45, 0, 0.45].map((x) => strand(v(x, 0.3, 0.88), v(x * 1.4, 0.45, 1.35), v(x * 1.7, 0.75, 1.55), r * 0.25)),
];

/** A bald crown, wild white hair round it, and goggles pushed up on the forehead on a strap round the head. */
export function DoctorGoggles({ character }: { character: Character }) {
  const { hair, headwear, trim } = character.colors;
  const goggles = r * 0.52;
  return (
    <>
      {/* The fringe of hair, from temple to temple round the back (open over the face), the crown bare above it. */}
      <mesh>
        <sphereGeometry args={[r * 1.05, 8, 3, Math.PI * 1.5 + 1.0, Math.PI * 2 - 2.0, Math.PI * 0.28, Math.PI * 0.42]} />
        <Faceted color={hair} />
      </mesh>
      {TUFTS.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Faceted color={hair} />
        </mesh>
      ))}
      <Ears character={character} />
      {/* The strap, then each eyepiece: a rim, and the lens in it. */}
      <mesh position-y={goggles} rotation-x={-0.12}>
        <cylinderGeometry args={[r * 1.02, r * 1.04, r * 0.12, 8, 1, false, Math.PI / 8]} />
        <Faceted color={headwear} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * r * 0.32, goggles + r * 0.06, -r * 0.92]} rotation={[-0.55, side * -0.3, 0]}>
          <mesh rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[r * 0.24, r * 0.26, r * 0.2, 7]} />
            <Faceted color={headwear} />
          </mesh>
          <mesh position-z={-r * 0.105} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[r * 0.19, r * 0.19, r * 0.02, 7]} />
            <Faceted color={trim} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, goggles + r * 0.05, -r * 1.0]}>
        <boxGeometry args={[r * 0.18, r * 0.07, r * 0.07]} />
        <Faceted color={headwear} />
      </mesh>
    </>
  );
}

/** A bushy white moustache drooping either side of the nose. */
export function DoctorMoustache({ character }: { character: Character }) {
  const { hair } = character.colors;
  return (
    <>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.2, -r * 0.24, -r * 0.98]} rotation={[0.2, side * 0.35, side * 0.35]} scale={[1.6, 0.75, 0.7]}>
          <sphereGeometry args={[r * 0.17, 5, 3]} />
          <Faceted color={hair} />
        </mesh>
      ))}
    </>
  );
}

interface TailShape {
  inner: number;
  flare: number;
  length: number;
  thickness: number;
  /** Half the gap left open at the front, radians. */
  open: number;
}

/**
 * Coat tails hanging from the waist down to `length` below it: a thick curved panel round the back from one side of the
 * front opening to the other, `inner` m from the Y axis at the top and `inner + flare` at the hem.
 */
function tailGeometry({ inner, flare, length, thickness, open }: TailShape): BufferGeometry {
  const columns = 13;
  const start = -(Math.PI - open);
  const end = Math.PI - open;
  const rows = Array.from({ length: columns }, (_, j) => {
    const angle = start + ((end - start) * j) / (columns - 1);
    const at = (radius: number, y: number) => new Vector3(radius * Math.sin(angle), y, radius * Math.cos(angle));
    return [at(inner, 0), at(inner + thickness, 0), at(inner + flare + thickness, -length), at(inner + flare, -length)];
  });
  return loft(rows, { caps: true });
}

const TAILS = tailGeometry({ inner: 0.25, flare: 0.04, length: 0.3, thickness: 0.014, open: 0.42 });

/**
 * The lab coat: lapels open over a shirt and a red bow tie, buttons, a breast pocket of pens, a name badge, a side
 * pocket with a flask of green potion in it, and tails over the trousers.
 */
export function DoctorOutfit({ character }: { character: Character }) {
  const { body } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  const pocket = TORSO.bottom + 0.09;
  return (
    <>
      {/* The shirt showing between the lapels, and the bow tie at its collar. */}
      <OnFront character={character} y={top - 0.1} lift={0.002}>
        <mesh>
          <boxGeometry args={[0.09, 0.2, 0.006]} />
          <Faceted color={SHIRT} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.026, 0.07, -0.012]} rotation-z={side * Math.PI / 2} scale={[1, 1, 0.45]}>
            <coneGeometry args={[0.024, 0.05, 4]} />
            <Faceted color={BOW} />
          </mesh>
        ))}
        <mesh position={[0, 0.07, -0.016]}>
          <boxGeometry args={[0.018, 0.022, 0.014]} />
          <Faceted color={BOW} />
        </mesh>
      </OnFront>
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.06} y={top - 0.13} lift={0.008}>
          <mesh rotation-z={side * 0.32}>
            <boxGeometry args={[0.04, 0.24, 0.012]} />
            <Faceted color={COAT_SHADE} />
          </mesh>
        </OnFront>
      ))}
      {[0, 1].map((row) => (
        <OnFront key={row} character={character} x={0.045} y={TORSO.bottom + 0.2 - row * 0.09} lift={0.004}>
          <mesh rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.012, 0.012, 0.01, 6]} />
            <Faceted color={COAT_SHADE} />
          </mesh>
        </OnFront>
      ))}
      {/* The breast pocket on the left with three pens, and the badge on the right. */}
      <OnFront character={character} x={-0.12} y={top - 0.2} lift={0.004}>
        <mesh>
          <boxGeometry args={[0.08, 0.075, 0.008]} />
          <Faceted color={COAT_SHADE} />
        </mesh>
        {PENS.map((color, i) => (
          <mesh key={color} position={[-0.022 + i * 0.022, 0.05, 0.006]}>
            <cylinderGeometry args={[0.007, 0.007, 0.06, 5]} />
            <Faceted color={color} />
          </mesh>
        ))}
      </OnFront>
      <OnFront character={character} x={0.12} y={top - 0.2} lift={0.004}>
        <mesh>
          <boxGeometry args={[0.075, 0.045, 0.006]} />
          <Faceted color={BADGE} />
        </mesh>
        <mesh position={[0.008, 0, -0.004]}>
          <boxGeometry args={[0.045, 0.026, 0.004]} />
          <Faceted color="#ffffff" />
        </mesh>
      </OnFront>
      {/* The side pocket on the right, and a corked flask of green potion in it. */}
      <OnFront character={character} x={0.13} y={pocket} lift={0.004}>
        <mesh>
          <boxGeometry args={[0.1, 0.09, 0.01]} />
          <Faceted color={COAT_SHADE} />
        </mesh>
        <group position={[0.01, 0.05, 0.02]} rotation-z={-0.2}>
          <mesh position-y={0.01}>
            <coneGeometry args={[0.03, 0.06, 6]} />
            <Faceted color={POTION} />
          </mesh>
          <mesh position-y={0.055}>
            <cylinderGeometry args={[0.011, 0.011, 0.04, 5]} />
            <Faceted color={GLASS} />
          </mesh>
          <mesh position-y={0.08}>
            <cylinderGeometry args={[0.013, 0.011, 0.014, 5]} />
            <Faceted color={CORK} />
          </mesh>
        </group>
      </OnFront>
      {/* The coat's skirt round the hips, and its tails hanging below. */}
      <Band character={character} y={TORSO.bottom + 0.03} height={0.06} color={body} out={0.008} />
      <mesh geometry={TAILS} position-y={TORSO.bottom + 0.01} scale={[1, 1, 0.85]}>
        <Faceted color={body} />
      </mesh>
      {/* A seam up the middle of the back, ending in a vent. */}
      <mesh position={[0, TORSO.bottom - 0.14, (0.25 + 0.02) * 0.85 + 0.01]}>
        <boxGeometry args={[0.012, 0.3, 0.008]} />
        <Faceted color={COAT_SHADE} />
      </mesh>
      <mesh position={[0, TORSO.bottom + 0.2, frontAt('barrel', 0, TORSO.bottom + 0.2) + 0.002]}>
        <boxGeometry args={[0.18, 0.02, 0.006]} />
        <Faceted color={COAT_SHADE} />
      </mesh>
    </>
  );
}

/** The coat's cuff, turned back, and the shirt's cuff below it. */
export function DoctorArm({ character }: { character: Character }) {
  const { body } = character.colors;
  return (
    <>
      <mesh position-y={-ARM.length * 0.83}>
        <cylinderGeometry args={[ARM.radius * 1.12, ARM.radius * 1.22, ARM.length * 0.14, 7]} />
        <Faceted color={body} />
      </mesh>
      <mesh position-y={-ARM.length * 0.92}>
        <cylinderGeometry args={[ARM.radius * 0.92, ARM.radius * 0.92, 0.03, 6]} />
        <Faceted color={SHIRT} />
      </mesh>
    </>
  );
}

/** Trouser legs breaking over the shoes. */
export function DoctorLeg({ character }: { character: Character }) {
  return (
    <mesh position-y={0.075}>
      <cylinderGeometry args={[LEG.radius * 0.94, LEG.radius * 1.02, 0.03, 6]} />
      <Faceted color={character.colors.legs} />
    </mesh>
  );
}

export const DoctorShoe = ({ character }: { character: Character }) => <Shoe color={character.colors.shoes} sole="#2a1a10" />;
