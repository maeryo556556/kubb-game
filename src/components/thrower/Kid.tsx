// The kid, in the low-poly look (issue #179): a round yellow school hat, a plaster on the cheek, a striped T-shirt with
// a name tag, shorts, a school satchel on the back, white socks and sneakers. Coordinates are as in the other thrower
// parts.

import { Vector3 } from 'three';

import { Character } from '../../game/characters';
import { ArmRing, Band, Ears, OnFront, Shoe, TORSO_FACETS, TORSO_TURN, frontAt, torsoRadius } from './clothes';
import { Faceted, strand } from './lowPoly';
import { HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const SHORTS = '#2c3e78';
const WHITE = '#ffffff';
const PLASTER = '#f0c48e';
const FLAP = '#b52f2f';
const CLASP = '#d9b43a';
/** The hat sits high, its brim clear of the brows. */
const HAT_Y = r * 0.5;

/** Tufts at the temples, under the brim. */
const TUFTS = [-1, 1].map((side) =>
  strand(v(side * 0.86, 0.55, -0.35), v(side * 1.04, 0.28, -0.45), v(side * 0.96, 0.05, -0.3), r * 0.17),
);

/** The round hat of a Japanese school kid, with a band, over short hair at the back and sides. */
export function KidHat({ character }: { character: Character }) {
  const { headwear, trim, hair } = character.colors;
  return (
    <>
      <mesh position-y={HAT_Y} scale={[1, 0.85, 1]}>
        <sphereGeometry args={[r * 1.05, 8, 3, TORSO_TURN, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={headwear} />
      </mesh>
      <mesh position-y={HAT_Y + r * 0.03}>
        <cylinderGeometry args={[r * 1.5, r * 1.56, r * 0.05, 10]} />
        <Faceted color={headwear} />
      </mesh>
      <mesh position-y={HAT_Y + r * 0.13}>
        <cylinderGeometry args={[r * 1.04, r * 1.07, r * 0.16, 8, 1, false, TORSO_TURN]} />
        <Faceted color={trim} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.04, 8, 4, 0, Math.PI, Math.PI * 0.15, Math.PI * 0.57]} />
        <Faceted color={hair} />
      </mesh>
      {TUFTS.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Faceted color={hair} />
        </mesh>
      ))}
      <Ears character={character} />
    </>
  );
}

/** A plaster on the cheek, from a fall in the playground. */
export function KidPlaster() {
  const [x, y] = [-r * 0.52, -r * 0.02];
  return (
    <mesh position={[x, y, -Math.sqrt(r * r - x * x - y * y) - 0.002]} rotation={[0, 0.5, 0.4]}>
      <boxGeometry args={[r * 0.26, r * 0.09, r * 0.03]} />
      <Faceted color={PLASTER} />
    </mesh>
  );
}

/** Where the satchel hangs on the back: its middle's height, and how deep and how far off the back it is. */
const SATCHEL = { y: TORSO.bottom + 0.31, width: 0.24, height: 0.27, depth: 0.15 } as const;

/** A striped T-shirt with a name tag, shorts, and a school satchel on straps over the shoulders. */
export function KidOutfit({ character }: { character: Character }) {
  const { trim } = character.colors;
  const back = frontAt('round', 0, SATCHEL.y) + SATCHEL.depth / 2 - 0.02;
  const middle = TORSO.bottom + TORSO.height / 2;
  return (
    <>
      {[0.2, 0.34].map((up) => (
        <Band key={up} character={character} y={TORSO.bottom + up} height={0.035} color={WHITE} out={0.008} />
      ))}
      <mesh position-y={TORSO.bottom} scale={[1, 1, 0.85]}>
        <cylinderGeometry args={[0.17, 0.18, 0.13, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={SHORTS} />
      </mesh>
      {/* A name tag, a white card with a red tulip on it. */}
      <OnFront character={character} x={-0.1} y={TORSO.bottom + 0.4} lift={0.004}>
        <mesh>
          <boxGeometry args={[0.07, 0.045, 0.006]} />
          <Faceted color={WHITE} />
        </mesh>
        <mesh position={[-0.02, 0, -0.004]}>
          <boxGeometry args={[0.018, 0.022, 0.004]} />
          <Faceted color={trim} />
        </mesh>
      </OnFront>
      {/* The satchel: its body, a darker flap over the back of it with a clasp, and a strap over each shoulder. */}
      <group position={[0, SATCHEL.y, back]}>
        <mesh>
          <boxGeometry args={[SATCHEL.width, SATCHEL.height, SATCHEL.depth]} />
          <Faceted color={trim} />
        </mesh>
        <mesh position={[0, 0.035, SATCHEL.depth / 2 + 0.006]}>
          <boxGeometry args={[SATCHEL.width + 0.006, SATCHEL.height - 0.06, 0.012]} />
          <Faceted color={FLAP} />
        </mesh>
        <mesh position={[0, SATCHEL.height / 2 + 0.006, 0.01]}>
          <boxGeometry args={[SATCHEL.width + 0.006, 0.012, SATCHEL.depth - 0.02]} />
          <Faceted color={FLAP} />
        </mesh>
        <mesh position={[0, -0.09, SATCHEL.depth / 2 + 0.014]}>
          <boxGeometry args={[0.035, 0.03, 0.01]} />
          <Faceted color={CLASP} />
        </mesh>
      </group>
      {[-1, 1].map((side) => {
        // Over the shoulder, from the front to the back, following the torso round.
        const across = torsoRadius('round', middle);
        const deep = frontAt('round', side * 0.1, middle) + 0.008;
        const high = (TORSO.height / 2) * Math.sqrt(1 - (0.1 / across) ** 2) + 0.008;
        return (
          <group key={side} position={[side * 0.1, middle, 0]} scale={[1, high / deep, 1]}>
            <mesh rotation-y={Math.PI / 2}>
              <torusGeometry args={[deep, 0.014, 3, 8, Math.PI]} />
              <Faceted color={trim} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

/** White cuffs at the wrists. */
export function KidArm() {
  return <ArmRing along={0.88} color={WHITE} height={0.028} />;
}

/** White socks with a red stripe round the top. */
export function KidLeg({ character }: { character: Character }) {
  return (
    <>
      <mesh position-y={0.065}>
        <cylinderGeometry args={[LEG.radius * 0.93, LEG.radius * 0.9, 0.1, 6]} />
        <Faceted color={WHITE} />
      </mesh>
      <mesh position-y={0.11}>
        <cylinderGeometry args={[LEG.radius * 0.95, LEG.radius * 0.95, 0.014, 6]} />
        <Faceted color={character.colors.trim} />
      </mesh>
    </>
  );
}

export const KidShoe = ({ character }: { character: Character }) => <Shoe color={character.colors.shoes} sole={WHITE} />;
