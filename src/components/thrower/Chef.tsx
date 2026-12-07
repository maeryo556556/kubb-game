// The chef, in the low-poly look (issue #179): a tall puffed toque with a red band, short hair, a curled moustache, a
// double-breasted jacket with a red neckerchief, an apron with a towel and a wooden spoon tucked in, wide white cuffs,
// and black clogs. Coordinates are as in the other thrower parts.

import { Vector3 } from 'three';

import { Character } from '../../game/characters';
import { ArmRing, Band, Ears, OnFront, Shoe, TORSO_FACETS, TORSO_TURN, frontAt } from './clothes';
import { Faceted, strand } from './lowPoly';
import { ARM, HEAD, TORSO } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const APRON = '#e8e8e0';
const BUTTON = '#cfcfc8';
const SEAM = '#d5d5cc';
const WOOD = '#b07a45';
const TOWEL = '#ffffff';

/** The moustache: a tuft either side of the middle, curling up at the end. */
const MOUSTACHE = [-1, 1].flatMap((side) => [
  strand(v(side * 0.04, -0.28, -1.02), v(side * 0.32, -0.38, -1.02), v(side * 0.56, -0.18, -0.9), r * 0.13),
  strand(v(side * 0.5, -0.24, -0.92), v(side * 0.68, -0.22, -0.82), v(side * 0.62, -0.02, -0.82), r * 0.07),
]);

/** A curled moustache. */
export function ChefMoustache({ character }: { character: Character }) {
  return (
    <>
      {MOUSTACHE.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Faceted color={character.colors.hair} />
        </mesh>
      ))}
    </>
  );
}

/** Puffs round the top of the toque, leaning out. */
const PUFFS = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2 + Math.PI / 6);

/** A tall toque, pleated and puffed out at the top, on a red band, over short hair at the back and sides. */
export function ChefToque({ character }: { character: Character }) {
  const { headwear, trim, hair } = character.colors;
  return (
    <>
      <mesh>
        <sphereGeometry args={[r * 1.04, 8, 4, 0, Math.PI, Math.PI * 0.2, Math.PI * 0.52]} />
        <Faceted color={hair} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.93, r * 0.12, -r * 0.18]} rotation-y={side * 0.3}>
          <boxGeometry args={[r * 0.14, r * 0.42, r * 0.3]} />
          <Faceted color={hair} />
        </mesh>
      ))}
      <Ears character={character} />
      <mesh position-y={r * 0.55}>
        <cylinderGeometry args={[r * 1.0, r * 1.0, r * 0.18, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={trim} />
      </mesh>
      <mesh position-y={r * 1.2}>
        <cylinderGeometry args={[r * 1.02, r * 0.95, r * 1.15, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={headwear} />
      </mesh>
      {/* Pleats down the toque. */}
      {Array.from({ length: TORSO_FACETS }, (_, k) => {
        const angle = (k * Math.PI * 2) / TORSO_FACETS;
        const out = r * 0.99;
        return (
          <mesh key={k} position={[out * Math.sin(angle), r * 1.2, out * Math.cos(angle)]} rotation-y={angle}>
            <boxGeometry args={[r * 0.06, r * 1.1, r * 0.06]} />
            <Faceted color={SEAM} />
          </mesh>
        );
      })}
      <mesh position-y={r * 1.85} scale={[1, 0.65, 1]}>
        <sphereGeometry args={[r * 1.1, 8, 4]} />
        <Faceted color={headwear} />
      </mesh>
      {PUFFS.map((a) => (
        <mesh key={a} position={[Math.sin(a) * r * 0.72, r * 1.82, Math.cos(a) * r * 0.72]}>
          <sphereGeometry args={[r * 0.48, 6, 4]} />
          <Faceted color={headwear} />
        </mesh>
      ))}
    </>
  );
}

/** Where the apron's band is, and how far below it the apron hangs. */
const APRON_AT = { y: TORSO.bottom + 0.1, length: 0.3 } as const;

/**
 * A double-breasted jacket, its front edge crossing to the left, a red neckerchief knotted at the front, and an apron
 * with a towel and a wooden spoon tucked into its band.
 */
export function ChefOutfit({ character }: { character: Character }) {
  const { trim } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  const front = frontAt('barrel', 0, APRON_AT.y) + 0.012;
  return (
    <>
      {[-1, 1].flatMap((side) =>
        [0, 1, 2].map((row) => (
          <OnFront key={`${side}${row}`} character={character} x={side * 0.065} y={TORSO.bottom + 0.2 + row * 0.09} lift={0.004}>
            <mesh rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.016, 0.016, 0.01, 6]} />
              <Faceted color={BUTTON} />
            </mesh>
          </OnFront>
        )),
      )}
      {/* The jacket's front edge, from the neck down the wearer's left. */}
      <OnFront character={character} x={-0.03} y={TORSO.bottom + 0.32} lift={0.002}>
        <mesh rotation-z={-0.18}>
          <boxGeometry args={[0.012, 0.36, 0.004]} />
          <Faceted color={SEAM} />
        </mesh>
      </OnFront>
      {/* The neckerchief: a roll round the neck and a knot with two ends at the front. */}
      <mesh position-y={top - 0.005} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.14, 0.032, 4, TORSO_FACETS]} />
        <Faceted color={trim} />
      </mesh>
      <OnFront character={character} y={top - 0.04} lift={0.03}>
        <mesh>
          <sphereGeometry args={[0.028, 4, 2]} />
          <Faceted color={trim} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.022, -0.045, 0.005]} rotation-z={side * 0.35} scale={[1, 1, 0.3]}>
            <coneGeometry args={[0.03, 0.08, 4]} />
            <Faceted color={trim} />
          </mesh>
        ))}
      </OnFront>
      {/* The apron: its band round the waist, and its front hanging over the thighs. */}
      <Band character={character} y={APRON_AT.y} height={0.05} color={APRON} />
      <mesh position={[0, APRON_AT.y - APRON_AT.length / 2, -front]} rotation-x={0.06}>
        <boxGeometry args={[0.34, APRON_AT.length, 0.01]} />
        <Faceted color={APRON} />
      </mesh>
      {/* A towel hung from the band on the right hip, striped red. */}
      <group position={[0.2, APRON_AT.y - 0.08, -0.12]} rotation-y={-0.6}>
        <mesh>
          <boxGeometry args={[0.07, 0.14, 0.012]} />
          <Faceted color={TOWEL} />
        </mesh>
        {[-0.04, 0.04].map((y) => (
          <mesh key={y} position={[0, y, -0.004]}>
            <boxGeometry args={[0.072, 0.014, 0.008]} />
            <Faceted color={trim} />
          </mesh>
        ))}
      </group>
      {/* A wooden spoon tucked into the band on the left. */}
      <group position={[-0.13, APRON_AT.y + 0.05, -front - 0.012]} rotation-z={0.25}>
        <mesh>
          <cylinderGeometry args={[0.008, 0.01, 0.2, 5]} />
          <Faceted color={WOOD} />
        </mesh>
        <mesh position-y={0.12} scale={[1, 1.4, 0.5]}>
          <sphereGeometry args={[0.028, 6, 4]} />
          <Faceted color={WOOD} />
        </mesh>
      </group>
    </>
  );
}

/** A wide white cuff turned back at the wrist. */
export function ChefArm() {
  return (
    <>
      <mesh position-y={-ARM.length * 0.8}>
        <cylinderGeometry args={[ARM.radius * 1.05, ARM.radius * 1.45, ARM.length * 0.18, 7]} />
        <Faceted color={TOWEL} />
      </mesh>
      <ArmRing along={0.9} color={SEAM} height={0.012} grow={1.5} />
    </>
  );
}

export const ChefShoe = ({ character }: { character: Character }) => <Shoe color={character.colors.shoes} sole="#111111" />;
