// The witch, in the low-poly look (issue #179): a tall hat whose tip flops back, with a buckled band and a star, long
// red hair, a purple dress with a gold hem and stars, a cape fastened with a star, a broom on the back, flared
// sleeves, striped stockings and pointed shoes. Coordinates are as in the other thrower parts.

import { BufferGeometry, Vector3 } from 'three';

import { Character } from '../../game/characters';
import { Band, NeckBand, OnBack, OnFront, Shoe, TORSO_FACETS, TORSO_TURN } from './clothes';
import { Faceted, loft, strand } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const CAPE = '#2a2140';
const BUCKLE = '#c9a227';
const STOCKING = '#e8dff5';
const WOOD = '#8a5a32';
const STRAW = '#d9b65a';
const TIE = '#c0392b';

/** Bangs over the forehead under the brim, and long locks down the back and either side of the face. */
const LOCKS = [
  ...[-1.5, -0.5, 0.5, 1.5].map((k) =>
    strand(v(k * 0.2, 0.75, -0.6), v(k * 0.32, 0.62, -1.05), v(k * 0.36, 0.3, -0.98), r * 0.17),
  ),
  ...[-1, 1].flatMap((side) => [
    strand(v(side * 0.86, 0.55, -0.3), v(side * 1.12, -0.2, -0.3), v(side * 0.92, -1.2, -0.2), r * 0.2),
    strand(v(side * 0.9, 0.5, 0.15), v(side * 1.15, -0.4, 0.3), v(side * 0.95, -1.5, 0.4), r * 0.3),
  ]),
  ...[-0.55, 0, 0.55].map((x) => strand(v(x, 0.6, 0.85), v(x * 1.3, -0.4, 1.25), v(x * 1.1, -1.75, 0.75), r * 0.38)),
];

/** Long hair: a cap of it under the hat, and locks from it. */
export function WitchHair({ character }: { character: Character }) {
  const { hair } = character.colors;
  return (
    <>
      <mesh>
        <sphereGeometry args={[r * 1.05, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
        <Faceted color={hair} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.04, 8, 5, 0, Math.PI, 0, Math.PI * 0.75]} />
        <Faceted color={hair} />
      </mesh>
      {LOCKS.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Faceted color={hair} />
        </mesh>
      ))}
    </>
  );
}

/** A wide-brimmed hat with a buckled band, its crown rising in three pieces that flop back, a star at the tip. */
export function WitchHat({ character }: { character: Character }) {
  const { headwear, trim } = character.colors;
  return (
    <>
      <WitchHair character={character} />
      <group rotation-z={0.12}>
        <mesh position-y={r * 0.5}>
          <cylinderGeometry args={[r * 2.1, r * 2.2, r * 0.07, 12]} />
          <Faceted color={headwear} />
        </mesh>
        <mesh position-y={r * 0.62}>
          <cylinderGeometry args={[r * 0.98, r * 1.0, r * 0.2, TORSO_FACETS, 1, false, TORSO_TURN]} />
          <Faceted color={trim} />
        </mesh>
        <mesh position={[0, r * 0.62, -r * 0.97]}>
          <boxGeometry args={[r * 0.32, r * 0.26, r * 0.06]} />
          <Faceted color={BUCKLE} />
        </mesh>
        <mesh position={[0, r * 0.62, -r * 1.0]}>
          <boxGeometry args={[r * 0.18, r * 0.12, r * 0.04]} />
          <Faceted color={headwear} />
        </mesh>
        <group position-y={r * 0.6}>
          <mesh position-y={r * 0.42}>
            <cylinderGeometry args={[r * 0.68, r * 0.95, r * 0.85, TORSO_FACETS, 1, false, TORSO_TURN]} />
            <Faceted color={headwear} />
          </mesh>
          <group position-y={r * 0.85} rotation-x={0.4}>
            <mesh position-y={r * 0.32}>
              <cylinderGeometry args={[r * 0.4, r * 0.68, r * 0.65, TORSO_FACETS, 1, false, TORSO_TURN]} />
              <Faceted color={headwear} />
            </mesh>
            <group position-y={r * 0.65} rotation-x={0.7}>
              <mesh position-y={r * 0.3}>
                <coneGeometry args={[r * 0.4, r * 0.6, TORSO_FACETS, 1, false, TORSO_TURN]} />
                <Faceted color={headwear} />
              </mesh>
              <mesh position-y={r * 0.62}>
                <sphereGeometry args={[r * 0.16, 4, 2]} />
                <Faceted color={trim} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}

interface CapeShape {
  inner: number;
  flare: number;
  length: number;
  thickness: number;
  start: number;
  end: number;
}

/**
 * A cape round the back from `top` m up to `top - length`: a thick curved panel from `start` to `end` radians round the
 * Y axis (0 at the back, +Z), `inner` m from it at the top and `inner + flare` at the hem.
 */
function capeGeometry({ inner, flare, length, thickness, start, end }: CapeShape): BufferGeometry {
  const columns = 9;
  const rows = Array.from({ length: columns }, (_, j) => {
    const angle = start + ((end - start) * j) / (columns - 1);
    const at = (radius: number, y: number) => new Vector3(radius * Math.sin(angle), y, radius * Math.cos(angle));
    return [at(inner, 0), at(inner + thickness, 0), at(inner + flare + thickness, -length), at(inner + flare, -length)];
  });
  return loft(rows, { caps: true });
}

const CAPE_SHAPE = capeGeometry({ inner: 0.165, flare: 0.1, length: 0.72, thickness: 0.014, start: -1.35, end: 1.35 });

/** A small five-sided star, gold, flat to the front. */
function Star({ size, color }: { size: number; color: string }) {
  return (
    <mesh rotation-x={Math.PI / 2}>
      <cylinderGeometry args={[size, size, size * 0.4, 5]} />
      <Faceted color={color} />
    </mesh>
  );
}

const SKIRT = { top: 0.13, bottom: 0.27, height: 0.36 } as const;

/** A dress flaring over the legs with a gold hem and stars, a belt, a cape fastened with a star, and a broom on the back. */
export function WitchOutfit({ character }: { character: Character }) {
  const { body, trim } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  const hem = TORSO.bottom - SKIRT.height;
  return (
    <>
      <mesh position-y={TORSO.bottom - SKIRT.height / 2 + 0.02}>
        <cylinderGeometry args={[SKIRT.top, SKIRT.bottom, SKIRT.height, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={body} />
      </mesh>
      <mesh position-y={hem + 0.035}>
        <cylinderGeometry args={[SKIRT.bottom * 0.99, SKIRT.bottom * 1.03, 0.035, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={trim} />
      </mesh>
      {/* Stars dotted on the skirt's front faces. */}
      {[
        [-0.1, 0.16],
        [0.08, 0.1],
        [0.16, 0.24],
        [-0.02, 0.26],
      ].map(([x, down]) => {
        const radius = SKIRT.top + ((SKIRT.bottom - SKIRT.top) * (down + 0.02)) / SKIRT.height;
        const z = -(radius * Math.cos(TORSO_TURN)) - 0.006;
        const lean = Math.atan2(SKIRT.bottom - SKIRT.top, SKIRT.height);
        return (
          <group key={x} position={[x, TORSO.bottom - down, z]} rotation-x={-lean}>
            <Star size={0.016} color={trim} />
          </group>
        );
      })}
      <Band character={character} y={TORSO.bottom + 0.1} height={0.05} color={CAPE} />
      <OnFront character={character} y={TORSO.bottom + 0.1} lift={0.012}>
        <mesh>
          <boxGeometry args={[0.045, 0.04, 0.008]} />
          <Faceted color={BUCKLE} />
        </mesh>
      </OnFront>
      {/* A pointed collar, the cape, and the star that fastens it. */}
      <NeckBand color={CAPE} />
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.05} y={top - 0.035} lift={0.006}>
          <mesh rotation-z={side * 2.4} scale={[1, 1, 0.2]}>
            <coneGeometry args={[0.04, 0.09, 3]} />
            <Faceted color={CAPE} />
          </mesh>
        </OnFront>
      ))}
      <mesh geometry={CAPE_SHAPE} position-y={top + 0.01}>
        <Faceted color={CAPE} />
      </mesh>
      <OnFront character={character} y={top - 0.06} lift={0.014}>
        <Star size={0.032} color={trim} />
      </OnFront>
      {/*
        A broom on the back, short and high so that its bristles end at the waist: the aiming camera looks down from
        behind, and anything lower runs off the bottom of the screen.
      */}
      <OnBack character={character} y={TORSO.bottom + TORSO.height * 0.62 + 0.15} lift={0.06}>
        <group rotation-z={-0.6}>
          <mesh>
            <cylinderGeometry args={[0.014, 0.014, 0.66, 5]} />
            <Faceted color={WOOD} />
          </mesh>
          <mesh position-y={-0.38}>
            <cylinderGeometry args={[0.025, 0.09, 0.2, 7]} />
            <Faceted color={STRAW} />
          </mesh>
          <mesh position-y={-0.29}>
            <cylinderGeometry args={[0.035, 0.035, 0.025, 7]} />
            <Faceted color={TIE} />
          </mesh>
        </group>
      </OnBack>
    </>
  );
}

/** A sleeve flaring wide at the wrist, edged in gold. */
export function WitchArm({ character }: { character: Character }) {
  const { body, trim } = character.colors;
  const cuff = -ARM.length * 0.8;
  return (
    <>
      <mesh position-y={cuff}>
        <cylinderGeometry args={[ARM.radius * 1.05, ARM.radius * 1.6, ARM.length * 0.2, 7]} />
        <Faceted color={body} />
      </mesh>
      <mesh position-y={cuff - ARM.length * 0.1}>
        <cylinderGeometry args={[ARM.radius * 1.62, ARM.radius * 1.65, 0.018, 7]} />
        <Faceted color={trim} />
      </mesh>
    </>
  );
}

/** Striped stockings. */
export function WitchLeg() {
  return (
    <>
      {[0.08, 0.16, 0.24, 0.32].map((y) => (
        <mesh key={y} position-y={y}>
          <cylinderGeometry args={[LEG.radius * 1.04, LEG.radius * 1.04, 0.04, 6]} />
          <Faceted color={STOCKING} />
        </mesh>
      ))}
    </>
  );
}

/** A shoe whose toe runs out to a point curling up, and a gold buckle. */
export function WitchShoe({ character }: { character: Character }) {
  const { shoes } = character.colors;
  return (
    <>
      <Shoe color={shoes} sole="#120e1c" />
      <mesh position={[0, 0.035, -0.16]} rotation-x={-Math.PI / 2 + 0.5}>
        <coneGeometry args={[0.035, 0.1, 5]} />
        <Faceted color={shoes} />
      </mesh>
      <mesh position={[0, 0.06, -0.06]} rotation-x={-0.5}>
        <boxGeometry args={[0.04, 0.03, 0.008]} />
        <Faceted color={BUCKLE} />
      </mesh>
    </>
  );
}
