// The lumberjack, in the low-poly look (issue #179): a ribbed beanie with a pompom, a full beard and bushy brows, a
// buffalo-check shirt with its sleeves rolled up, braces, jeans turned up over work boots, and an axe on the back.
// Coordinates are as in the other thrower parts.

import { Vector3 } from 'three';

import { Character } from '../../game/characters';
import { Band, NeckBand, OnFront, RolledSleeve, Shoe, TORSO_FACETS, TORSO_TURN } from './clothes';
import { Faceted, strand } from './lowPoly';
import { ARM, HALF_WIDTH, HEAD, LEG, TORSO, torsoDepth } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const RIB = '#24653f';
/** The check's dark stripes, and darker still where they cross. */
const CHECK = '#6e1a14';
const CROSSING = '#2e0d0a';
const BUTTON = '#e8dcc0';
const BRACES = '#2f2620';
const CLIP = '#c9a54a';
const WOOD = '#8a5a32';
const STEEL = '#9aa3ab';
const EDGE = '#e1e6ea';
const GRIP = '#3b2a1c';
const TURN_UP = '#4f6f96';
const BOOT_TOP = '#b08a5a';

/** The beanie's cuff, from its bottom to its top, clear of the brows. */
const CUFF = { bottom: r * 0.38, top: r * 0.72, radius: r * 1.04 } as const;

/** A slouchy beanie with a ribbed cuff and a pompom, over hair showing at the back below it. */
export function LumberjackBeanie({ character }: { character: Character }) {
  const { headwear, trim, hair } = character.colors;
  const faceOut = CUFF.radius * Math.cos(TORSO_TURN) + r * 0.01;
  return (
    <>
      <mesh position-y={CUFF.top - r * 0.12}>
        <sphereGeometry args={[r * 1.0, 8, 3, TORSO_TURN, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={headwear} />
      </mesh>
      <mesh position-y={(CUFF.bottom + CUFF.top) / 2}>
        <cylinderGeometry args={[CUFF.radius, CUFF.radius * 1.02, CUFF.top - CUFF.bottom, 8, 1, false, TORSO_TURN]} />
        <Faceted color={headwear} />
      </mesh>
      {Array.from({ length: TORSO_FACETS }, (_, k) => {
        const angle = (k * Math.PI * 2) / TORSO_FACETS;
        return (
          <mesh
            key={k}
            position={[faceOut * Math.sin(angle), (CUFF.bottom + CUFF.top) / 2, faceOut * Math.cos(angle)]}
            rotation-y={angle}
          >
            <boxGeometry args={[r * 0.05, CUFF.top - CUFF.bottom, r * 0.03]} />
            <Faceted color={RIB} />
          </mesh>
        );
      })}
      <mesh position-y={CUFF.top + r * 0.95}>
        <sphereGeometry args={[r * 0.32, 5, 4]} />
        <Faceted color={trim} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.03, 8, 3, 0, Math.PI, Math.PI * 0.36, Math.PI * 0.36]} />
        <Faceted color={hair} />
      </mesh>
    </>
  );
}

/** Tufts across the chin, the middle ones longest. */
const CHIN = [-2, -1, 0, 1, 2].map((k) => {
  const x = k * 0.2;
  const drop = 1.25 + 0.25 * (1 - Math.abs(k) / 2);
  return strand(v(x, -0.55, -0.8 + Math.abs(k) * 0.08), v(x * 1.1, -0.95, -0.98), v(x * 1.05, -drop, -0.75), r * 0.22);
});
/** Sideburns running down into the beard, the moustache, and bushy brows. */
const FACE_HAIR = [-1, 1].flatMap((side) => [
  strand(v(side * 0.9, 0.3, -0.1), v(side * 1.02, -0.3, -0.35), v(side * 0.72, -0.95, -0.6), r * 0.2),
  strand(v(side * 0.05, -0.25, -0.98), v(side * 0.4, -0.22, -1.08), v(side * 0.62, -0.45, -0.88), r * 0.12),
  strand(v(side * 0.15, 0.3, -0.98), v(side * 0.42, 0.38, -0.98), v(side * 0.7, 0.26, -0.78), r * 0.09),
]);

/** A full, bushy beard from the sideburns down, a moustache over it, and bushy brows. */
export function LumberjackBeard({ character }: { character: Character }) {
  const { hair } = character.colors;
  return (
    <>
      <mesh position={[0, -r * 0.5, -r * 0.45]} scale={[1.22, 1.05, 0.8]}>
        <sphereGeometry args={[r * 0.64, 7, 5]} />
        <Faceted color={hair} />
      </mesh>
      {[...CHIN, ...FACE_HAIR].map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Faceted color={hair} />
        </mesh>
      ))}
    </>
  );
}

const FRONT = torsoDepth('block', 0);
/** The check's stripes: across at these heights, and down at these offsets from the middle of each face. */
const ACROSS = [0.12, 0.28, 0.44].map((up) => TORSO.bottom + up);
const DOWN = { wide: [-0.105, 0.105], deep: [0] } as const;
const STRIPE = 0.05;

/**
 * The check on one face of the box torso, `half` m either side of its middle, `out` m from the axis: stripes across and
 * down, darker where they cross. `turn` turns it to the face.
 */
function Check({ turn, half, out, down }: { turn: number; half: number; out: number; down: readonly number[] }) {
  return (
    <group rotation-y={turn}>
      {ACROSS.map((y) => (
        <mesh key={y} position={[0, y, -out - 0.002]}>
          <boxGeometry args={[half * 2, STRIPE, 0.004]} />
          <Faceted color={CHECK} />
        </mesh>
      ))}
      {down.map((x) => (
        <mesh key={x} position={[x, TORSO.bottom + TORSO.height / 2, -out - 0.003]}>
          <boxGeometry args={[STRIPE, TORSO.height, 0.004]} />
          <Faceted color={CHECK} />
        </mesh>
      ))}
      {ACROSS.flatMap((y) =>
        down.map((x) => (
          <mesh key={`${x}:${y}`} position={[x, y, -out - 0.004]}>
            <boxGeometry args={[STRIPE, STRIPE, 0.004]} />
            <Faceted color={CROSSING} />
          </mesh>
        )),
      )}
    </group>
  );
}

/** A buffalo-check shirt buttoned down the front, braces over it, jeans at the waist, and an axe slung on the back. */
export function LumberjackOutfit({ character }: { character: Character }) {
  const { body, legs } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  const side = HALF_WIDTH.block;
  return (
    <>
      {[0, Math.PI].map((turn) => (
        <Check key={turn} turn={turn} half={side} out={FRONT} down={DOWN.wide} />
      ))}
      {[Math.PI / 2, -Math.PI / 2].map((turn) => (
        <Check key={turn} turn={turn} half={FRONT} out={side} down={DOWN.deep} />
      ))}
      <NeckBand color={body} />
      {[-1, 1].map((s) => (
        <OnFront key={s} character={character} x={s * 0.05} y={top - 0.03} lift={0.006}>
          <mesh rotation-z={s * 0.55}>
            <boxGeometry args={[0.08, 0.045, 0.008]} />
            <Faceted color={CHECK} />
          </mesh>
        </OnFront>
      ))}
      {[0.15, 0.25, 0.35, 0.45].map((up) => (
        <mesh key={up} position={[0, TORSO.bottom + up, -FRONT - 0.008]}>
          <boxGeometry args={[0.018, 0.018, 0.008]} />
          <Faceted color={BUTTON} />
        </mesh>
      ))}
      <Band character={character} y={TORSO.bottom + 0.04} height={0.08} color={legs} out={0.008} />
      {/* Braces: down the front to clips at the jeans, over the shoulders, and crossed on the back. */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.1, (TORSO.bottom + top) / 2 + 0.04, -FRONT - 0.012]}>
            <boxGeometry args={[0.035, TORSO.height - 0.08, 0.006]} />
            <Faceted color={BRACES} />
          </mesh>
          <mesh position={[s * 0.1, TORSO.bottom + 0.09, -FRONT - 0.016]}>
            <boxGeometry args={[0.042, 0.03, 0.008]} />
            <Faceted color={CLIP} />
          </mesh>
          <mesh position={[s * 0.1, top + 0.004, 0]}>
            <boxGeometry args={[0.035, 0.008, FRONT * 2 + 0.024]} />
            <Faceted color={BRACES} />
          </mesh>
          <mesh position={[0, (TORSO.bottom + top) / 2 + 0.04, FRONT + 0.012]} rotation-z={s * 0.36}>
            <boxGeometry args={[0.035, TORSO.height - 0.02, 0.006]} />
            <Faceted color={BRACES} />
          </mesh>
        </group>
      ))}
      {/* The axe, leaning across the back, its head up at the right shoulder. */}
      <group position={[0, TORSO.bottom + TORSO.height * 0.55, FRONT + 0.045]} rotation-z={0.5}>
        <mesh>
          <cylinderGeometry args={[0.016, 0.02, 0.62, 5]} />
          <Faceted color={WOOD} />
        </mesh>
        <mesh position-y={-0.26}>
          <cylinderGeometry args={[0.023, 0.023, 0.07, 5]} />
          <Faceted color={GRIP} />
        </mesh>
        <mesh position={[0.05, 0.26, 0]}>
          <boxGeometry args={[0.11, 0.08, 0.022]} />
          <Faceted color={STEEL} />
        </mesh>
        <mesh position={[0.11, 0.26, 0]}>
          <boxGeometry args={[0.02, 0.1, 0.024]} />
          <Faceted color={EDGE} />
        </mesh>
      </group>
    </>
  );
}

/** A check stripe round the upper arm, and the sleeve rolled up to the elbow. */
export function LumberjackArm({ character }: { character: Character }) {
  return (
    <>
      <mesh position-y={-ARM.length * 0.25}>
        <cylinderGeometry args={[ARM.radius * 1.04, ARM.radius * 1.04, STRIPE, 6]} />
        <Faceted color={CHECK} />
      </mesh>
      <RolledSleeve character={character} cuff={character.colors.body} />
    </>
  );
}

/** Work boots' legs, padded at the top, under the jeans turned up. */
export function LumberjackLeg({ character }: { character: Character }) {
  return (
    <>
      <mesh position-y={0.065}>
        <cylinderGeometry args={[LEG.radius * 0.98, LEG.radius * 1.02, 0.11, 6]} />
        <Faceted color={character.colors.shoes} />
      </mesh>
      <mesh position-y={0.122}>
        <cylinderGeometry args={[LEG.radius * 1.02, LEG.radius * 1.02, 0.018, 6]} />
        <Faceted color={BOOT_TOP} />
      </mesh>
      <mesh position-y={0.15}>
        <cylinderGeometry args={[LEG.radius * 1.0, LEG.radius * 1.0, 0.035, 6]} />
        <Faceted color={TURN_UP} />
      </mesh>
    </>
  );
}

export const LumberjackShoe = ({ character }: { character: Character }) => (
  <Shoe color={character.colors.shoes} sole="#1f150d" />
);
