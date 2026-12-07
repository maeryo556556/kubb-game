// The viking's own parts in the low-poly look (issue #165): a horned helmet, a beard of tufts, a fur-trimmed tunic
// with a belt, buckle and pouch, a shield on the back, and boots. Coordinates are as in the other thrower parts.

import { DoubleSide, Vector3 } from 'three';

import { Character } from '../../game/characters';
import { Faceted, SectionPoint, bend, fringe, sweep, tube } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const FUR = '#b08a5a';
const LEATHER = '#5a3d24';
const BRONZE = '#8a6a3a';
const WOOD = '#a0522d';

/** The barrel torso's radius across at height `y`, before it is squashed front to back by `DEPTH`. */
const girth = (y: number) => 0.22 * (1.15 - (0.25 * (y - TORSO.bottom)) / TORSO.height);
const DEPTH = 0.8;
/** Faces round the torso and what is worn on it, turned so that a face looks straight ahead. */
const FACETS = 8;
const TURN = Math.PI / FACETS;
const WAIST_Y = TORSO.bottom + 0.1;
const CHEST_Y = TORSO.bottom + TORSO.height * 0.62;

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/**
 * The one material for every metal part. Parts that share a material and hang from the same joint are drawn as one
 * mesh once baked (issue #142), so the viking keeps to few materials: a new color or setting costs a draw call.
 */
const Metal = ({ color }: { color: string }) => <Faceted color={color} metalness={0.4} roughness={0.5} />;
/** A taper from `radius` at the root to a point, over `count` points along a part. */
const taper = (radius: number, count: number, fat = 0.25) =>
  Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    // Swells a little past the root, then narrows to the point.
    return radius * (1 + fat * Math.sin(Math.PI * Math.min(1, t * 1.6))) * (1 - t) ** 0.7;
  });

// ---- Helmet -------------------------------------------------------------------------------------------------------

/** A horn's centre line, on the side `side`, from where it leaves the helmet (0) to its tip (1). */
const hornPath = (side: number, count: number, start = 0, end = 1) =>
  bend(v(side * r * 0.82, r * 0.42, 0.02), v(side * r * 1.9, r * 0.45, -r * 0.05), v(side * r * 1.75, r * 1.55, -r * 0.45), count, start, end);
const HORN_ROOT = r * 0.22;
const hornRadius = (t: number) => HORN_ROOT * (1 - t) ** 0.85;

const HORNS = [-1, 1].map((side) => {
  const path = hornPath(side, 12);
  return {
    side,
    horn: tube(path, path.map((_, i) => hornRadius(i / (path.length - 1))), 6, v(0, 0, 1)),
    // Bronze bands round the horn: a socket at the root, then two rings.
    rings: [
      { from: 0.04, to: 0.13, grow: 1.12 },
      { from: 0.36, to: 0.43, grow: 1.14 },
      { from: 0.6, to: 0.66, grow: 1.16 },
    ].map(({ from, to, grow }) => tube(hornPath(side, 3, from, to), [from, (from + to) / 2, to].map((t) => hornRadius(t) * grow), 6, v(0, 0, 1))),
  };
});

/** The viking's helmet: a dome of plates with ridges, a band of rivets, a nose guard and two bent, banded horns. */
export function VikingHelmet({ character }: { character: Character }) {
  const steel = character.colors.headwear;
  const horn = character.colors.trim;
  return (
    <>
      <mesh position-y={r * 0.15}>
        <sphereGeometry args={[r * 1.07, FACETS, 3, TURN, Math.PI * 2, 0, Math.PI / 2]} />
        <Metal color={steel} />
      </mesh>
      {/* Ridges over the top, front to back and side to side. */}
      {[0, Math.PI / 2].map((turn) => (
        <mesh key={turn} position-y={r * 0.15} rotation-y={turn}>
          <torusGeometry args={[r * 1.08, r * 0.06, 3, FACETS, Math.PI]} />
          <Metal color={BRONZE} />
        </mesh>
      ))}
      <mesh position-y={r * 1.27}>
        <sphereGeometry args={[r * 0.12, 4, 2]} />
        <Metal color={BRONZE} />
      </mesh>
      <mesh position-y={r * 0.2}>
        <cylinderGeometry args={[r * 1.1, r * 1.13, r * 0.22, FACETS, 1, false, TURN]} />
        <Metal color={BRONZE} />
      </mesh>
      {/* Rivets on the band's faces, but for the front, which holds the nose guard. */}
      {[1, 2, 3, 5, 6, 7].map((k) => {
        const angle = (2 * Math.PI * k) / FACETS;
        const out = r * 1.115 * Math.cos(TURN) + r * 0.02;
        return (
          <mesh key={k} position={[out * Math.sin(angle), r * 0.2, out * Math.cos(angle)]}>
            <sphereGeometry args={[r * 0.05, 4, 2]} />
            <Metal color={steel} />
          </mesh>
        );
      })}
      {/* The nose guard narrows to its tip. */}
      <mesh position={[0, r * 0.02, -r * 1.05]} rotation-x={Math.PI}>
        <cylinderGeometry args={[r * 0.1, r * 0.05, r * 0.4, 4, 1, false, Math.PI / 4]} />
        <Metal color={steel} />
      </mesh>
      {HORNS.map(({ side, horn: geometry, rings }) => (
        <group key={side}>
          <mesh geometry={geometry}>
            <Faceted color={horn} />
          </mesh>
          {rings.map((ring, i) => (
            <mesh key={i} geometry={ring}>
              <Metal color={BRONZE} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

// ---- Beard --------------------------------------------------------------------------------------------------------

/** A tuft of hair hanging from `from`, bowed out through `via`, to its point at `to`. */
const tuft = (from: Vector3, via: Vector3, to: Vector3, radius: number) => tube(bend(from, via, to, 6), taper(radius, 6), 5);

/** Tufts across the chin, the middle ones longest; the two either side of the middle are braided and beaded. */
const CHIN = [-3, -2, -1, 0, 1, 2, 3].map((k) => {
  const x = k * r * 0.17;
  const drop = r * (1.25 + 0.4 * (1 - Math.abs(k) / 3) ** 0.7);
  return {
    braided: Math.abs(k) === 1,
    geometry: tuft(
      v(x, -r * 0.5, -r * (0.82 - Math.abs(k) * 0.07)),
      v(x * 1.15, -r * 0.95, -r * 1.12),
      v(x * 1.05 + k * r * 0.03, -drop, -r * 0.88),
      r * (0.19 - Math.abs(k) * 0.015),
    ),
    bead: v(x * 1.08, -drop + r * 0.3, -r * 0.98),
  };
});
/** Tufts down the cheeks, from under the helmet to the jaw. */
const CHEEKS = [-1, 1].flatMap((side) => [
  tuft(v(side * r * 0.9, r * 0.05, -r * 0.15), v(side * r * 1.02, -r * 0.4, -r * 0.35), v(side * r * 0.72, -r * 0.92, -r * 0.62), r * 0.17),
  tuft(v(side * r * 0.72, -r * 0.3, -r * 0.62), v(side * r * 0.82, -r * 0.75, -r * 0.85), v(side * r * 0.62, -r * 1.2, -r * 0.82), r * 0.15),
]);
/** The moustache: a tuft swept out and down each side from under the nose. */
const MOUSTACHE = [-1, 1].map((side) =>
  tuft(v(side * r * 0.04, -r * 0.24, -r * 0.98), v(side * r * 0.36, -r * 0.24, -r * 1.06), v(side * r * 0.62, -r * 0.55, -r * 0.86), r * 0.12),
);

/** The viking's beard: a jaw of hair with tufts hanging from it, two of them braided, and a swept moustache. */
export function VikingBeard({ character }: { character: Character }) {
  const { hair, trim } = character.colors;
  return (
    <>
      <mesh position={[0, -r * 0.55, -r * 0.48]} scale={[1.2, 1, 0.8]}>
        <sphereGeometry args={[r * 0.62, 7, 5]} />
        <Faceted color={hair} side={DoubleSide} />
      </mesh>
      {[...CHIN.map((t) => t.geometry), ...CHEEKS, ...MOUSTACHE].map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Faceted color={hair} side={DoubleSide} />
        </mesh>
      ))}
      {CHIN.filter((t) => t.braided).map(({ bead }, i) => (
        <mesh key={i} position={bead}>
          <cylinderGeometry args={[r * 0.11, r * 0.11, r * 0.13, 6]} />
          <Faceted color={trim} />
        </mesh>
      ))}
    </>
  );
}

// ---- Clothes and gear on the torso --------------------------------------------------------------------------------

const COLLAR = fringe({ radius: 0.16, thickness: 0.08, teeth: 11, long: 0.13, short: 0.07, flare: 0.07 });
const HEM = fringe({ radius: girth(TORSO.bottom) + 0.004, thickness: 0.018, teeth: 9, long: 0.19, short: 0.13, flare: 0.05 });
const BELT = { y: WAIST_Y, height: 0.07 } as const;
/** How far out from the axis the belt's faces are, before the squash front to back. */
const BELT_OUT = (girth(BELT.y) + 0.014) * Math.cos(TURN);

/** Where on the belt the face `angle` round from the back is, `out` m further out. */
const onBelt = (angle: number, y: number, out: number) =>
  [(BELT_OUT + out) * Math.sin(angle), y, (BELT_OUT + out) * Math.cos(angle) * DEPTH] as const;

const POUCH_ANGLE = (5 * Math.PI) / 4;

/** The viking's clothes and gear: a fur collar, a ragged tunic hem, a belt with buckle and pouch, and a shield. */
export function VikingOutfit({ character }: { character: Character }) {
  const { body } = character.colors;
  const buckleZ = onBelt(Math.PI, 0, 0)[2] - 0.008;
  return (
    <>
      <mesh geometry={COLLAR} position-y={TORSO.bottom + TORSO.height} scale={[1.25, 1, 1]}>
        <Faceted color={FUR} />
      </mesh>
      <mesh geometry={HEM} position-y={BELT.y - 0.02} scale={[1, 1, DEPTH]}>
        <Faceted color={body} />
      </mesh>
      <mesh position-y={BELT.y} scale={[1, 1, DEPTH]}>
        <cylinderGeometry
          args={[girth(BELT.y + BELT.height / 2) + 0.014, girth(BELT.y - BELT.height / 2) + 0.014, BELT.height, FACETS, 1, false, TURN]}
        />
        <Faceted color={LEATHER} />
      </mesh>
      {/* A square buckle: a gold frame round the strap, and its tongue. */}
      <group position={[0, BELT.y, buckleZ]}>
        {[
          [0, 0.034, 0.08, 0.016],
          [0, -0.034, 0.08, 0.016],
          [0.034, 0, 0.016, 0.084],
          [-0.034, 0, 0.016, 0.084],
          [0, 0, 0.012, 0.06],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0]}>
            <boxGeometry args={[w, h, 0.016]} />
            <Metal color={BRONZE} />
          </mesh>
        ))}
      </group>
      {/* A pouch on the belt at the front left, its flap fastened with a bone toggle. */}
      <group position={onBelt(POUCH_ANGLE, BELT.y - 0.055, 0.028)} rotation-y={POUCH_ANGLE + Math.PI}>
        <mesh>
          <boxGeometry args={[0.085, 0.09, 0.05]} />
          <Faceted color={LEATHER} />
        </mesh>
        <mesh position={[0, 0.03, -0.006]} rotation-x={0.18}>
          <boxGeometry args={[0.09, 0.045, 0.05]} />
          <Faceted color={LEATHER} />
        </mesh>
        <mesh position={[0, 0.012, -0.032]}>
          <sphereGeometry args={[0.013, 4, 2]} />
          <Faceted color={character.colors.trim} />
        </mesh>
      </group>
      <Shield z={girth(CHEST_Y) * DEPTH + 0.04} steel={character.colors.headwear} />
    </>
  );
}

/** A round shield of planks with an iron rim and boss, hanging on the back at `z`. */
function Shield({ z, steel }: { z: number; steel: string }) {
  const radius = 0.21;
  return (
    <group position={[0, CHEST_Y, z]}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[radius, radius, 0.025, 10]} />
        <Faceted color={WOOD} />
      </mesh>
      {/* Seams between the planks. */}
      {[-0.1, 0, 0.1].map((x) => (
        <mesh key={x} position={[x, 0, 0.013]}>
          <boxGeometry args={[0.008, Math.sqrt(radius ** 2 - x ** 2) * 2 * 0.97, 0.004]} />
          <Faceted color={LEATHER} />
        </mesh>
      ))}
      <mesh position-z={0.006}>
        <torusGeometry args={[radius, 0.018, 3, 10]} />
        <Metal color={steel} />
      </mesh>
      <mesh position-z={0.012} rotation-x={Math.PI / 2}>
        <sphereGeometry args={[0.055, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Metal color={steel} />
      </mesh>
    </group>
  );
}

// ---- Arms and legs ------------------------------------------------------------------------------------------------

const CUFF_Y = -ARM.length * 0.8;

/** A leather bracer on the forearm. */
export function VikingBracer() {
  return (
    <mesh position-y={CUFF_Y}>
      <cylinderGeometry args={[ARM.radius * 1.2, ARM.radius * 1.32, ARM.length * 0.3, 6]} />
      <Faceted color={LEATHER} />
    </mesh>
  );
}

const SHAFT = { height: 0.2, radius: LEG.radius * 1.22 } as const;
const BOOT_FUR = fringe({ radius: SHAFT.radius * 1.05, thickness: 0.022, teeth: 7, long: 0.06, short: 0.035, flare: 0.018 });

/** A boot's leg up the shin, turned down in fur at the top, and wraps of the same fur crossing above it. */
export function VikingBootShaft({ character }: { character: Character }) {
  return (
    <>
      <mesh position-y={SHAFT.height / 2}>
        <cylinderGeometry args={[SHAFT.radius, SHAFT.radius * 0.92, SHAFT.height, 7]} />
        <Faceted color={character.colors.shoes} />
      </mesh>
      <mesh geometry={BOOT_FUR} position-y={SHAFT.height + 0.012}>
        <Faceted color={FUR} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position-y={SHAFT.height + 0.05 + side * 0.012} rotation-z={side * 0.22}>
          <cylinderGeometry args={[LEG.radius * 1.06, LEG.radius * 1.06, 0.022, 7]} />
          <Faceted color={FUR} />
        </mesh>
      ))}
    </>
  );
}

/** Sections of the boot's foot from the heel to the toe: where its middle is, and how wide, deep and high it is. */
const FOOT = [
  { z: 0.06, y: 0.05, wide: 0.045, high: 0.04 },
  { z: 0.02, y: 0.05, wide: 0.056, high: 0.05 },
  { z: -0.04, y: 0.04, wide: 0.062, high: 0.03 },
  { z: -0.09, y: 0.035, wide: 0.056, high: 0.02 },
  { z: -0.125, y: 0.032, wide: 0.04, high: 0.013 },
  { z: -0.142, y: 0.034, wide: 0.018, high: 0.006 },
] as const;
/** A section with a flat sole down at the ground, flaring sides, and a narrower top. */
const footSection = ({ y, wide, high }: { y: number; wide: number; high: number }): SectionPoint[] => [
  [wide * 0.85, -y],
  [wide, -y * 0.3],
  [wide * 0.65, high],
  [-wide * 0.65, high],
  [-wide, -y * 0.3],
  [-wide * 0.85, -y],
];
// Its sole sits at the ground but for the toe, which turns up.
const FOOT_GEOMETRY = sweep(
  FOOT.map(({ z, y }) => v(0, y, z)),
  (i) => footSection({ ...FOOT[i], y: FOOT[i].y - Math.max(0, -0.1 - FOOT[i].z) * 0.5 }),
);

/** The boot's foot, toe forward: heel, instep and a toe that turns up. */
export function VikingBoot({ character }: { character: Character }) {
  return (
    <mesh geometry={FOOT_GEOMETRY}>
      <Faceted color={character.colors.shoes} />
    </mesh>
  );
}
