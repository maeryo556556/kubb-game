// The mum, in the low-poly look (issue #179): hair in a bun with a scrunchie, swept bangs and locks framing the face,
// lashes, a blouse with a round collar and puffed sleeves under an apron tied at the back, and flat shoes.
// Coordinates are as in the other thrower parts.

import { Vector3 } from 'three';

import { Character } from '../../game/characters';
import { ArmRing, Band, NeckBand, OnBack, OnFront, Shoe } from './clothes';
import { Faceted, strand } from './lowPoly';
import { ARM, HEAD, TORSO } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const SCRUNCHIE = '#f2c94c';
const LASH = '#241a14';
const COLLAR = '#ffffff';
const FRILL = '#f3a6b6';
const BUN = { at: v(0, 0.92, 0.62), radius: r * 0.42 } as const;

/** Bangs swept a little to her left over the forehead, ending above the brows. */
const BANGS = [-1.5, -0.5, 0.5, 1.5].map((k) => {
  const x = k * 0.22;
  return strand(v(x * 0.6, 0.92, -0.45), v(x * 1.05 + 0.1, 0.86, -1.02), v(x * 1.1 + 0.15, 0.56, -0.98), r * 0.17);
});
/** Locks down either side of the face, and behind them over the ears. */
const LOCKS = [-1, 1].flatMap((side) => [
  strand(v(side * 0.85, 0.6, -0.45), v(side * 1.1, 0, -0.42), v(side * 0.9, -0.7, -0.22), r * 0.24),
  strand(v(side * 0.95, 0.5, 0), v(side * 1.14, -0.2, 0.1), v(side * 0.86, -0.85, 0.25), r * 0.26),
]);

/** Hair to below the ears, a bun high at the back tied with a scrunchie. */
export function MamaHair({ character }: { character: Character }) {
  const { hair } = character.colors;
  const tilt = -Math.atan2(BUN.at.y, BUN.at.z);
  return (
    <>
      <mesh>
        <sphereGeometry args={[r * 1.06, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.3]} />
        <Faceted color={hair} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.05, 8, 5, 0, Math.PI, 0, Math.PI * 0.8]} />
        <Faceted color={hair} />
      </mesh>
      {[...BANGS, ...LOCKS].map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Faceted color={hair} />
        </mesh>
      ))}
      <mesh position={BUN.at}>
        <sphereGeometry args={[BUN.radius, 6, 4]} />
        <Faceted color={hair} />
      </mesh>
      <mesh position={BUN.at.clone().multiplyScalar(0.84)} rotation-x={tilt}>
        <torusGeometry args={[r * 0.3, r * 0.09, 3, 7]} />
        <Faceted color={SCRUNCHIE} />
      </mesh>
    </>
  );
}

/** Lashes flicked up at the outer corner of each eye. */
export function MamaLashes() {
  const eye = { x: r * 0.36, y: r * 0.1 };
  return (
    <>
      {[-1, 1].map((side) => {
        const x = side * (eye.x + r * 0.12);
        const y = eye.y + r * 0.1;
        return (
          <mesh key={side} position={[x, y, -Math.sqrt(r * r - x * x - y * y) - 0.003]} rotation-z={side * 0.55}>
            <boxGeometry args={[r * 0.16, r * 0.035, r * 0.03]} />
            <Faceted color={LASH} />
          </mesh>
        );
      })}
    </>
  );
}

/** A blouse with a round collar, under an apron with a bib, a frilled hem and a pocket, tied in a bow at the back. */
export function MamaOutfit({ character }: { character: Character }) {
  const { body, trim } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  const waist = TORSO.bottom + 0.07;
  return (
    <>
      <NeckBand color={body} />
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.045} y={top - 0.025} lift={0.004}>
          <mesh rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.045, 0.045, 0.008, 6]} />
            <Faceted color={COLLAR} />
          </mesh>
        </OnFront>
      ))}
      {/* The bib, and its straps up over the shoulders and down the back. */}
      <OnFront character={character} y={TORSO.bottom + 0.31} lift={0.004}>
        <mesh>
          <boxGeometry args={[0.17, 0.2, 0.008]} />
          <Faceted color={trim} />
        </mesh>
        <mesh position-y={0.1}>
          <boxGeometry args={[0.175, 0.014, 0.01]} />
          <Faceted color={FRILL} />
        </mesh>
      </OnFront>
      {[-1, 1].map((side) => (
        <group key={side}>
          <OnFront character={character} x={side * 0.075} y={top - 0.07} lift={0.004}>
            <mesh>
              <boxGeometry args={[0.025, 0.13, 0.008]} />
              <Faceted color={trim} />
            </mesh>
          </OnFront>
          <mesh position={[side * 0.075, top + 0.004, 0]}>
            <boxGeometry args={[0.025, 0.008, 0.3]} />
            <Faceted color={trim} />
          </mesh>
          <OnBack character={character} x={side * 0.075} y={top - 0.17} lift={0.004}>
            <mesh>
              <boxGeometry args={[0.025, 0.34, 0.008]} />
              <Faceted color={trim} />
            </mesh>
          </OnBack>
        </group>
      ))}
      <Band character={character} y={waist} height={0.035} color={trim} />
      {/* The bow at the back: a knot, two loops and two tails. */}
      <OnBack character={character} y={waist} lift={0.012}>
        <mesh>
          <boxGeometry args={[0.03, 0.03, 0.02]} />
          <Faceted color={trim} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position-x={side * 0.045} scale={[1.6, 1, 0.5]}>
              <sphereGeometry args={[0.028, 5, 3]} />
              <Faceted color={trim} />
            </mesh>
            <mesh position={[side * 0.025, -0.06, 0]} rotation-z={side * 0.25}>
              <boxGeometry args={[0.022, 0.1, 0.006]} />
              <Faceted color={trim} />
            </mesh>
          </group>
        ))}
      </OnBack>
      {/* The apron's skirt, hanging straight down over the thighs from the waist, frilled at the hem, with a pocket. */}
      <group position={[0, waist - 0.14, -0.132]}>
        <mesh>
          <boxGeometry args={[0.26, 0.26, 0.008]} />
          <Faceted color={trim} />
        </mesh>
        <mesh position-y={-0.13}>
          <boxGeometry args={[0.27, 0.024, 0.012]} />
          <Faceted color={FRILL} />
        </mesh>
        <mesh position={[0.055, -0.03, -0.006]}>
          <boxGeometry args={[0.085, 0.07, 0.006]} />
          <Faceted color={FRILL} />
        </mesh>
      </group>
    </>
  );
}

/** A puffed sleeve at the shoulder and a white cuff at the wrist. */
export function MamaArm({ character }: { character: Character }) {
  return (
    <>
      <mesh position-y={-0.035}>
        <sphereGeometry args={[ARM.radius * 1.55, 6, 4]} />
        <Faceted color={character.colors.body} />
      </mesh>
      <ArmRing along={0.88} color={COLLAR} height={0.03} />
    </>
  );
}

export const MamaShoe = ({ character }: { character: Character }) => <Shoe color={character.colors.shoes} sole="#7a2e2a" />;
