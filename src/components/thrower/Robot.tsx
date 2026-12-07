// The robot, in the low-poly look (issue #179): a boxy head with a visor, lamp eyes, a speaker grille and bolts for ears,
// an antenna with a glowing tip, a chest panel of lights and a screen, rivets, a vent and a battery on the back, jointed
// arms with pincers, and boxy feet. Coordinates are as in the other thrower parts.

import { Character } from '../../game/characters';
import { PAINTED } from '../bake';
import { NeckBand, OnBack, OnFront } from './clothes';
import { Faceted } from './lowPoly';
import { ARM, HEAD, LEG, TORSO, torsoDepth } from './rig';

const r = HEAD.radius;
/** The head's box: half its width, height and depth. */
const BOX = { x: r * 0.9, y: r * 0.85, z: r * 0.85 } as const;
const PANEL = '#4a545e';
const DARK = '#3d464f';
const STEEL = '#b9c1c9';
const SCREEN = '#8de3ff';
const LIGHTS = ['#ff4d4d', '#ffd54a', '#5ad16b'] as const;
const BOLT = '#5d6873';

/** A lamp that glows: unlit, so it keeps its color in shade, and painted on like the eyes so it bakes with them. */
function Lamp({ color }: { color: string }) {
  return <meshBasicMaterial color={color} userData={PAINTED} />;
}

/** A boxy head with a lid on top. */
export function RobotHead({ character }: { character: Character }) {
  const { skin, legs } = character.colors;
  return (
    <>
      <mesh>
        <boxGeometry args={[BOX.x * 2, BOX.y * 2, BOX.z * 2]} />
        <Faceted color={skin} />
      </mesh>
      <mesh position-y={BOX.y + r * 0.05}>
        <boxGeometry args={[BOX.x * 1.7, r * 0.1, BOX.z * 1.7]} />
        <Faceted color={legs} />
      </mesh>
    </>
  );
}

/** A dark visor behind the eyes, a grille for a mouth and a bolt for each ear. */
export function RobotFace() {
  return (
    <>
      <mesh position={[0, r * 0.1, -BOX.z - 0.003]}>
        <boxGeometry args={[BOX.x * 1.6, r * 0.42, 0.006]} />
        <Faceted color={DARK} />
      </mesh>
      {[-1, 0, 1].map((row) => (
        <mesh key={row} position={[0, -r * 0.45 + row * r * 0.12, -BOX.z - 0.004]}>
          <boxGeometry args={[r * 0.8, r * 0.05, r * 0.04]} />
          <Faceted color={DARK} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * BOX.x} rotation-z={Math.PI / 2}>
          <mesh position-y={-side * r * 0.06}>
            <cylinderGeometry args={[r * 0.3, r * 0.3, r * 0.12, 6]} />
            <Faceted color={BOLT} />
          </mesh>
          <mesh position-y={-side * r * 0.14}>
            <cylinderGeometry args={[r * 0.14, r * 0.18, r * 0.06, 6]} />
            <Faceted color={STEEL} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** An antenna on a round base, its tip a glowing lamp. */
export function RobotAntenna({ character }: { character: Character }) {
  const { headwear, trim } = character.colors;
  const base = BOX.y + r * 0.1;
  return (
    <>
      <mesh position-y={base + r * 0.06}>
        <cylinderGeometry args={[r * 0.18, r * 0.24, r * 0.12, 6]} />
        <Faceted color={headwear} />
      </mesh>
      <mesh position-y={base + r * 0.4}>
        <cylinderGeometry args={[r * 0.05, r * 0.07, r * 0.6, 5]} />
        <Faceted color={STEEL} />
      </mesh>
      <mesh position-y={base + r * 0.78}>
        <sphereGeometry args={[r * 0.18, 6, 3]} />
        <Lamp color={trim} />
      </mesh>
    </>
  );
}

/** Four rivets round a rectangle `w` by `h` m, at the corners. */
function Rivets({ w, h }: { w: number; h: number }) {
  return (
    <>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => (
          <mesh key={`${sx}${sy}`} position={[(sx * w) / 2, (sy * h) / 2, -0.004]}>
            <sphereGeometry args={[0.012, 4, 2]} />
            <Faceted color={STEEL} />
          </mesh>
        )),
      )}
    </>
  );
}

/** A neck, a chest panel of lights over a screen, a belt of plates, a vent and a battery on the back. */
export function RobotOutfit({ character }: { character: Character }) {
  const { legs, trim } = character.colors;
  const chest = TORSO.bottom + TORSO.height * 0.64;
  const back = torsoDepth('block', 0);
  return (
    <>
      <NeckBand color={legs} />
      <mesh position-y={TORSO.bottom + TORSO.height + 0.035}>
        <cylinderGeometry args={[0.06, 0.07, 0.05, 6]} />
        <Faceted color={STEEL} />
      </mesh>
      <OnFront character={character} y={chest} lift={0.008}>
        <mesh>
          <boxGeometry args={[0.26, 0.18, 0.016]} />
          <Faceted color={PANEL} />
        </mesh>
        {LIGHTS.map((color, i) => (
          <mesh key={color} position={[(i - 1) * 0.065, 0.035, -0.012]}>
            <sphereGeometry args={[0.022, 4, 2]} />
            <Lamp color={color} />
          </mesh>
        ))}
        <mesh position={[0, -0.04, -0.01]}>
          <boxGeometry args={[0.18, 0.035, 0.006]} />
          <Lamp color={SCREEN} />
        </mesh>
        <Rivets w={0.23} h={0.15} />
      </OnFront>
      {/* A dial low on the front, red like the antenna's lamp. */}
      <OnFront character={character} x={0.1} y={TORSO.bottom + 0.17} lift={0.006}>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.03, 0.03, 0.012, 6]} />
          <Faceted color={trim} />
        </mesh>
      </OnFront>
      {/* The waist: a dark band of plates. */}
      <mesh position-y={TORSO.bottom + 0.04}>
        <boxGeometry args={[0.44, 0.07, back * 2 + 0.014]} />
        <Faceted color={legs} />
      </mesh>
      {[-1, 0, 1].map((k) => (
        <mesh key={k} position={[k * 0.12, TORSO.bottom + 0.04, -back - 0.009]}>
          <boxGeometry args={[0.06, 0.05, 0.006]} />
          <Faceted color={STEEL} />
        </mesh>
      ))}
      {/* On the back: a vent of slats, and a battery with a lamp. */}
      <OnBack character={character} y={TORSO.bottom + TORSO.height * 0.75} lift={0.003}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position-y={-i * 0.045}>
            <boxGeometry args={[0.2, 0.02, 0.01]} />
            <Faceted color={PANEL} />
          </mesh>
        ))}
      </OnBack>
      <OnBack character={character} y={TORSO.bottom + 0.2} lift={0.03}>
        <mesh>
          <boxGeometry args={[0.18, 0.14, 0.06]} />
          <Faceted color={PANEL} />
        </mesh>
        <mesh position={[0, 0.04, 0.032]}>
          <boxGeometry args={[0.12, 0.02, 0.006]} />
          <Faceted color={trim} />
        </mesh>
        <mesh position={[0, -0.02, 0.032]}>
          <boxGeometry args={[0.12, 0.02, 0.006]} />
          <Faceted color="#5ad16b" />
        </mesh>
      </OnBack>
    </>
  );
}

/** An elbow joint, a ring at the wrist, and pincers either side of the hand. */
export function RobotArm({ character }: { character: Character }) {
  const { legs } = character.colors;
  return (
    <>
      <mesh position-y={-ARM.length / 2} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[ARM.radius * 1.25, ARM.radius * 1.25, ARM.radius * 2.6, 6]} />
        <Faceted color={legs} />
      </mesh>
      <mesh position-y={-ARM.length / 2} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[ARM.radius * 0.6, ARM.radius * 0.6, ARM.radius * 2.9, 6]} />
        <Faceted color={STEEL} />
      </mesh>
      <mesh position-y={-ARM.length * 0.84}>
        <cylinderGeometry args={[ARM.radius * 1.15, ARM.radius * 1.05, 0.04, 6]} />
        <Faceted color={legs} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * ARM.hand * 0.6, -ARM.length - ARM.hand * 0.8, 0]} rotation-z={side * 0.3}>
          <boxGeometry args={[0.018, 0.06, 0.03]} />
          <Faceted color={STEEL} />
        </mesh>
      ))}
    </>
  );
}

/** A knee joint and a plate down the shin. */
export function RobotLeg({ character }: { character: Character }) {
  return (
    <>
      <mesh position-y={LEG.length * 0.48}>
        <cylinderGeometry args={[LEG.radius * 1.12, LEG.radius * 1.12, 0.05, 6]} />
        <Faceted color={PANEL} />
      </mesh>
      <mesh position={[0, 0.17, -LEG.radius * 0.85]}>
        <boxGeometry args={[0.06, 0.13, 0.016]} />
        <Faceted color={character.colors.body} />
      </mesh>
      <mesh position-y={0.075}>
        <cylinderGeometry args={[LEG.radius * 1.05, LEG.radius * 1.1, 0.03, 6]} />
        <Faceted color={PANEL} />
      </mesh>
    </>
  );
}

/** A boxy foot, a toe cap and a sole. */
export function RobotShoe({ character }: { character: Character }) {
  return (
    <>
      <mesh position={[0, 0.04, -0.03]}>
        <boxGeometry args={[0.12, 0.06, 0.2]} />
        <Faceted color={character.colors.shoes} />
      </mesh>
      <mesh position={[0, 0.035, -0.14]}>
        <boxGeometry args={[0.11, 0.05, 0.03]} />
        <Faceted color={STEEL} />
      </mesh>
      <mesh position={[0, 0.006, -0.035]}>
        <boxGeometry args={[0.13, 0.012, 0.22]} />
        <Faceted color={DARK} />
      </mesh>
    </>
  );
}
