// The rabbit, in the low-poly look (issue #179): long ears with pink insides, one flopping over, puffed cheeks, a pink
// nose, buck teeth and whiskers, a pale belly, a pink bow tie, a round fluffy tail, a carrot in the free hand, and big
// hind feet. Coordinates are as in the other thrower parts.

import { Character } from '../../game/characters';
import { PAINTED } from '../bake';
import { OnBack, OnFront } from './clothes';
import { Faceted } from './lowPoly';
import { ARM, HEAD, TORSO } from './rig';

const r = HEAD.radius;
const BELLY = '#fde3ea';
const TOOTH = '#ffffff';
const WHISKER = '#8a7a72';
const MOUTH = '#c97a8a';
const CARROT = '#f07a1a';
const LEAF = '#4caf50';

/** Where a point on the head's front surface is, given its height and sideways offset. */
const onFace = (x: number, y: number, lift = 0) => -Math.sqrt(Math.max(0, r * r - x * x - y * y)) - lift;

/** An ear: long and flat, pink inside. */
function Ear({ character }: { character: Character }) {
  const { headwear, trim } = character.colors;
  return (
    <>
      <mesh position-y={r * 0.7} scale={[1, 3, 0.55]}>
        <sphereGeometry args={[r * 0.26, 6, 4]} />
        <Faceted color={headwear} />
      </mesh>
      <mesh position={[0, r * 0.7, -r * 0.09]} scale={[1, 3, 0.3]}>
        <sphereGeometry args={[r * 0.16, 6, 4]} />
        <Faceted color={trim} />
      </mesh>
    </>
  );
}

/** Two long ears, the left one flopping over halfway up, and a pink nose. */
export function RabbitEars({ character }: { character: Character }) {
  const { trim } = character.colors;
  return (
    <>
      <group position={[r * 0.42, r * 0.78, 0]} rotation-z={-0.15}>
        <Ear character={character} />
      </group>
      <group position={[-r * 0.42, r * 0.78, 0]} rotation-z={0.2}>
        <mesh position-y={r * 0.3} scale={[1, 1.4, 0.55]}>
          <sphereGeometry args={[r * 0.26, 6, 4]} />
          <Faceted color={character.colors.headwear} />
        </mesh>
        <group position-y={r * 0.55} rotation-z={0.9}>
          <Ear character={character} />
        </group>
      </group>
      <mesh position={[0, -r * 0.12, onFace(0, -r * 0.12, 0.012)]} scale={[1.3, 1, 0.8]}>
        <sphereGeometry args={[r * 0.11, 4, 2]} />
        <Faceted color={trim} />
      </mesh>
    </>
  );
}

/** Puffed cheeks either side of the mouth, buck teeth, a line down from the nose, and whiskers. */
export function RabbitMuzzle({ character }: { character: Character }) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * r * 0.2, -r * 0.3, onFace(r * 0.2, -r * 0.3, -0.03)]} scale={[1, 0.85, 0.8]}>
            <sphereGeometry args={[r * 0.26, 6, 4]} />
            <Faceted color={character.colors.skin} />
          </mesh>
          <mesh position={[side * r * 0.07, -r * 0.52, onFace(r * 0.07, -r * 0.45, 0.004)]}>
            <boxGeometry args={[r * 0.13, r * 0.18, r * 0.05]} />
            <Faceted color={TOOTH} />
          </mesh>
          {[-1, 0, 1].map((tilt) => (
            <mesh
              key={tilt}
              position={[side * r * 0.55, -r * 0.24 + tilt * r * 0.07, onFace(r * 0.3, -r * 0.24, 0.006)]}
              rotation-z={tilt * side * 0.2}
            >
              <boxGeometry args={[r * 0.48, r * 0.02, r * 0.02]} />
              <meshBasicMaterial color={WHISKER} userData={PAINTED} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, -r * 0.27, onFace(0, -r * 0.27, 0.01)]}>
        <boxGeometry args={[r * 0.03, r * 0.16, r * 0.03]} />
        <Faceted color={MOUTH} />
      </mesh>
    </>
  );
}

/** A pale belly, a pink bow tie on a collar, and a round fluffy tail. */
export function RabbitOutfit({ character }: { character: Character }) {
  const { trim, body } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  return (
    <>
      <OnFront character={character} y={TORSO.bottom + TORSO.height * 0.45} lift={-0.035}>
        <mesh scale={[1, 1.25, 0.35]}>
          <sphereGeometry args={[0.16, 8, 5]} />
          <Faceted color={BELLY} />
        </mesh>
      </OnFront>
      <mesh position-y={top - 0.04} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.1, 0.02, 4, 8]} />
        <Faceted color={trim} />
      </mesh>
      <OnFront character={character} y={top - 0.065} lift={0.03}>
        <mesh>
          <boxGeometry args={[0.03, 0.03, 0.025]} />
          <Faceted color={trim} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position-x={side * 0.04} rotation-z={side * (Math.PI / 2)} scale={[1, 1, 0.5]}>
            <coneGeometry args={[0.035, 0.06, 4]} />
            <Faceted color={trim} />
          </mesh>
        ))}
      </OnFront>
      <OnBack character={character} y={TORSO.bottom + 0.1} lift={0.01}>
        <mesh>
          <sphereGeometry args={[0.075, 6, 3]} />
          <Faceted color={TOOTH} />
        </mesh>
        <mesh position={[0.02, 0.025, 0.035]}>
          <sphereGeometry args={[0.045, 6, 3]} />
          <Faceted color={body} />
        </mesh>
      </OnBack>
    </>
  );
}

/** A carrot held in the free hand, its leaves sprouting from the top. */
export function RabbitArm({ side }: { side: -1 | 1 }) {
  if (side !== -1) return null;
  return (
    <group position={[0, -ARM.length, -0.04]} rotation-x={-Math.PI / 2}>
      <mesh position-y={0.06} rotation-x={Math.PI}>
        <coneGeometry args={[0.03, 0.14, 6]} />
        <Faceted color={CARROT} />
      </mesh>
      {[-1, 0, 1].map((k) => (
        <mesh key={k} position={[k * 0.012, -0.035, 0]} rotation-z={k * 0.4}>
          <coneGeometry args={[0.012, 0.07, 4]} />
          <Faceted color={LEAF} />
        </mesh>
      ))}
    </group>
  );
}

/** A big hind foot, long and soft, with three toes at the front. */
export function RabbitShoe({ character }: { character: Character }) {
  const { shoes } = character.colors;
  return (
    <>
      <mesh position={[0, 0.0, -0.04]} scale={[0.85, 0.75, 1.9]}>
        <sphereGeometry args={[0.07, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={shoes} />
      </mesh>
      {[-1, 0, 1].map((k) => (
        <mesh key={k} position={[k * 0.03, 0.02, -0.16]}>
          <sphereGeometry args={[0.025, 5, 3]} />
          <Faceted color={shoes} />
        </mesh>
      ))}
    </>
  );
}
