// The ninja, in the low-poly look (issue #179): a hood and mask that leave only the eyes showing, a red headband with a
// steel plate and tails flying at the back, a wrap jacket, a red sash knotted at the side with a shuriken tucked in, a
// sword on the back, wrapped wrists and shins, and split-toed tabi. Coordinates are as in the other thrower parts.

import { Character } from '../../game/characters';
import { Band, OnBack, OnFront, Shoe, TORSO_FACETS, TORSO_TURN } from './clothes';
import { Faceted } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const WRAP = '#44445a';
const STEEL = '#b9c1c9';
const SHEATH = '#111116';
const GOLD = '#d4a72c';

/** A hood over the top of the head and a mask over the lower face, the eyes showing between, under a red headband. */
export function NinjaHood({ character }: { character: Character }) {
  const { headwear, trim } = character.colors;
  return (
    <>
      <mesh position-y={r * 0.05}>
        <sphereGeometry args={[r * 1.12, 8, 3, TORSO_TURN, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={headwear} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.12, 8, 3, TORSO_TURN, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42]} />
        <Faceted color={headwear} />
      </mesh>
      {/* The back of the head, covered between the hood and the mask. */}
      <mesh>
        <sphereGeometry args={[r * 1.1, 8, 2, 0, Math.PI, Math.PI * 0.45, Math.PI * 0.2]} />
        <Faceted color={headwear} />
      </mesh>
      <mesh position-y={r * 0.4}>
        <cylinderGeometry args={[r * 1.16, r * 1.16, r * 0.22, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={trim} />
      </mesh>
      <mesh position={[0, r * 0.4, -r * 1.14]}>
        <boxGeometry args={[r * 0.5, r * 0.18, r * 0.05]} />
        <Faceted color={STEEL} />
      </mesh>
      {/* The knot at the back, and its tails flying out behind. */}
      <mesh position={[0, r * 0.4, r * 1.16]}>
        <sphereGeometry args={[r * 0.14, 4, 2]} />
        <Faceted color={trim} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.22, r * 0.12, r * 1.3]} rotation-x={0.6} rotation-z={side * 0.35}>
          <boxGeometry args={[r * 0.17, r * 0.75, r * 0.04]} />
          <Faceted color={trim} />
        </mesh>
      ))}
    </>
  );
}

/** A small four-pointed throwing star, flat to the front. */
function Shuriken() {
  return (
    <>
      {[0, 1].map((k) => (
        <mesh key={k} rotation-z={(k * Math.PI) / 2 + Math.PI / 4} scale={[0.3, 1, 0.12]}>
          <sphereGeometry args={[0.04, 4, 2]} />
          <Faceted color={STEEL} />
        </mesh>
      ))}
    </>
  );
}

/** A wrap jacket with its lapels crossed, a red sash knotted at the side with a shuriken, and a sword on the back. */
export function NinjaOutfit({ character }: { character: Character }) {
  const { trim } = character.colors;
  const waist = TORSO.bottom + 0.09;
  const chest = TORSO.bottom + TORSO.height * 0.68;
  return (
    <>
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.035} y={chest} lift={0.003}>
          <mesh rotation-z={side * 0.55}>
            <boxGeometry args={[0.03, 0.26, 0.008]} />
            <Faceted color={WRAP} />
          </mesh>
        </OnFront>
      ))}
      <Band character={character} y={waist} height={0.07} color={trim} />
      {/* The sash's knot on the left hip, its ends hanging. */}
      <OnFront character={character} x={-0.1} y={waist} lift={0.012}>
        <mesh>
          <boxGeometry args={[0.04, 0.04, 0.02]} />
          <Faceted color={trim} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.015, -0.07, 0]} rotation-z={side * 0.2}>
            <boxGeometry args={[0.035, 0.11, 0.012]} />
            <Faceted color={trim} />
          </mesh>
        ))}
      </OnFront>
      <OnFront character={character} x={0.07} y={waist} lift={0.012}>
        <Shuriken />
      </OnFront>
      {/* The sword: a black sheath, a gold guard, and a hilt wrapped in red. */}
      <OnBack character={character} y={chest - 0.06} lift={0.035}>
        <group rotation-z={-0.7}>
          <mesh>
            <boxGeometry args={[0.035, 0.62, 0.025]} />
            <Faceted color={SHEATH} />
          </mesh>
          <mesh position-y={0.32}>
            <cylinderGeometry args={[0.04, 0.04, 0.014, 6]} />
            <Faceted color={GOLD} />
          </mesh>
          <mesh position-y={0.41}>
            <cylinderGeometry args={[0.018, 0.018, 0.17, 5]} />
            <Faceted color={trim} />
          </mesh>
          {[0.36, 0.41, 0.46].map((y) => (
            <mesh key={y} position-y={y} rotation-y={Math.PI / 4}>
              <boxGeometry args={[0.03, 0.012, 0.03]} />
              <Faceted color={SHEATH} />
            </mesh>
          ))}
          <mesh position-y={0.5}>
            <cylinderGeometry args={[0.02, 0.02, 0.015, 6]} />
            <Faceted color={GOLD} />
          </mesh>
        </group>
      </OnBack>
    </>
  );
}

/** Wraps round the forearm and wrist. */
export function NinjaArm() {
  return (
    <>
      {[0.66, 0.76, 0.86].map((along) => (
        <mesh key={along} position-y={-ARM.length * along} rotation-z={0.15}>
          <cylinderGeometry args={[ARM.radius * 1.08, ARM.radius * 1.08, 0.025, 6]} />
          <Faceted color={WRAP} />
        </mesh>
      ))}
    </>
  );
}

/** Wraps round the shins. */
export function NinjaLeg() {
  return (
    <>
      {[0.1, 0.17, 0.24].map((y) => (
        <mesh key={y} position-y={y} rotation-x={0.12}>
          <cylinderGeometry args={[LEG.radius * 1.06, LEG.radius * 1.06, 0.03, 6]} />
          <Faceted color={WRAP} />
        </mesh>
      ))}
    </>
  );
}

/** Split-toed tabi: a shoe with the big toe parted from the rest. */
export function NinjaShoe({ character }: { character: Character }) {
  return (
    <>
      <Shoe color={character.colors.shoes} sole="#0c0c10" />
      <mesh position={[-0.012, 0.03, -0.12]}>
        <boxGeometry args={[0.006, 0.05, 0.06]} />
        <Faceted color={WRAP} />
      </mesh>
    </>
  );
}
