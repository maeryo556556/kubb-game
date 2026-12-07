// The viking's own parts in the low-poly look (issue #165): a horned helmet, a beard of tufts, a fur-trimmed tunic
// with a belt, buckle and pouch, a shield on the back, and boots. Coordinates are as in the other thrower parts.
//
// Issue #173 adds detail within a budget of draw calls and triangles per body for a phone (see renderBudget.test).
// Every part here is `Faceted` or `Smooth`, whose color is painted on the vertices once baked, so a part in a new color costs
// triangles but no draw call; a new material setting (side, metalness) would cost one per joint it hangs from.
//
// Issue #184 smooths its round parts toward the concept art of the "refined low-poly" look: the head, body, limbs,
// hair, fur, horns and leather are `Smooth` and finely divided, while the helmet, shield and fittings stay `Faceted`.
// On a joint that has nothing else faceted (an arm, a foot) a hard part is shaped with `facets` under `Smooth`
// instead, so that it costs no draw call.

import { TorusGeometry, Vector3 } from 'three';

import { Character } from '../../game/characters';
import { Faceted, SectionPoint, Smooth, bend, facets, fringe, jitter, sweep, tube } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const FUR = '#b08a5a';
/** Lighter locks of fur, between the others. */
const FUR_LIGHT = '#c49e6c';
const LEATHER = '#5a3d24';
const BRONZE = '#8a6a3a';
const WOOD = '#a0522d';
/** The red of the diamonds woven into the trim. */
const MADDER = '#a8392b';
/** The tunic's own blue, darker, for its seams. */
const SEAM = '#2f5590';

/** The barrel torso's radius across at height `y`, before it is squashed front to back by `DEPTH`. */
const girth = (y: number) => 0.22 * (1.15 - (0.25 * (y - TORSO.bottom)) / TORSO.height);
const DEPTH = 0.8;
/** Faces round the helmet's plates and band, turned so that a face looks straight ahead. */
const FACETS = 8;
const TURN = Math.PI / FACETS;
/** Faces round the torso and what is worn round it: enough to look round once smooth-shaded. */
const ROUND = 24;
const WAIST_Y = TORSO.bottom + 0.1;
const CHEST_Y = TORSO.bottom + TORSO.height * 0.62;

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/**
 * The one material for every metal part. Parts whose materials differ only in color and hang from the same joint are
 * drawn as one mesh once baked (issues #142, #173), so metal is one draw call per joint that has any.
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
/** Faces round a horn, and round its bands, which must have as many so as not to sink into it. */
const HORN_SIDES = 12;

const HORNS = [-1, 1].map((side) => {
  const path = hornPath(side, 18);
  return {
    side,
    horn: tube(path, path.map((_, i) => hornRadius(i / (path.length - 1))), HORN_SIDES, v(0, 0, 1)),
    // Bronze bands round the horn: a socket at the root, then two rings.
    rings: [
      { from: 0.04, to: 0.13, grow: 1.12 },
      { from: 0.36, to: 0.43, grow: 1.14 },
      { from: 0.6, to: 0.66, grow: 1.16 },
    ].map(({ from, to, grow }) =>
      tube(hornPath(side, 3, from, to), [from, (from + to) / 2, to].map((t) => hornRadius(t) * grow), HORN_SIDES, v(0, 0, 1)),
    ),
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
      {/* Rolled rims along the band's top and bottom edges. */}
      {[
        { y: r * 0.31, radius: r * 1.1 },
        { y: r * 0.09, radius: r * 1.13 },
      ].map(({ y, radius }) => (
        <mesh key={y} position-y={y} rotation={[Math.PI / 2, 0, TURN]}>
          <torusGeometry args={[radius, r * 0.035, 3, FACETS]} />
          <Metal color={BRONZE} />
        </mesh>
      ))}
      {/* On each of the band's faces but the front, which holds the nose guard: a rivet between two diamonds. */}
      {[0, 1, 2, 3, 5, 6, 7].map((k) => {
        const angle = (2 * Math.PI * k) / FACETS;
        const out = r * 1.115 * Math.cos(TURN) + r * 0.02;
        const at = (along: number) =>
          [out * Math.sin(angle) + along * Math.cos(angle), r * 0.2, out * Math.cos(angle) - along * Math.sin(angle)] as const;
        return (
          <group key={k}>
            <mesh position={at(0)}>
              <sphereGeometry args={[r * 0.05, 4, 2]} />
              <Metal color={steel} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={at(side * r * 0.24)} rotation={[0, angle, Math.PI / 4]}>
                <boxGeometry args={[r * 0.075, r * 0.075, r * 0.03]} />
                <Metal color={steel} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* Rivets down each ridge, holding the plates. */}
      {[0, Math.PI / 2].flatMap((turn) =>
        [-1, 1].flatMap((side) =>
          [0.5, 0.95].map((rise) => (
            <mesh
              key={`${turn}:${side}:${rise}`}
              position={[
                side * r * 1.13 * Math.cos(rise) * Math.cos(turn),
                r * 0.15 + r * 1.13 * Math.sin(rise),
                -side * r * 1.13 * Math.cos(rise) * Math.sin(turn),
              ]}
            >
              <sphereGeometry args={[r * 0.04, 4, 2]} />
              <Metal color={steel} />
            </mesh>
          )),
        ),
      )}
      {/* The nose guard narrows to its tip. */}
      <mesh position={[0, r * 0.02, -r * 1.05]} rotation-x={Math.PI}>
        <cylinderGeometry args={[r * 0.1, r * 0.05, r * 0.4, 4, 1, false, Math.PI / 4]} />
        <Metal color={steel} />
      </mesh>
      {HORNS.map(({ side, horn: geometry, rings }) => (
        <group key={side}>
          <mesh geometry={geometry}>
            <Smooth color={horn} />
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
const tuft = (from: Vector3, via: Vector3, to: Vector3, radius: number) => tube(bend(from, via, to, 9), taper(radius, 9), 8);

/**
 * A braid from `from`, bowed out through `via`, to `to`: `lobes` plaited lobes, each a swelling that leans to the
 * other side from the last, pinched between, `width` across at its thickest.
 */
function plait(from: Vector3, via: Vector3, to: Vector3, lobes: number, width: number) {
  const count = lobes * 6 + 1;
  /** How far through its lobes each point is: a lobe is each half turn of a sine. */
  const phase = (i: number) => (Math.PI * lobes * i) / (count - 1);
  const path = bend(from, via, to, count).map((p, i) => p.add(v(width * 0.2 * Math.sin(phase(i)), 0, 0)));
  const radii = path.map((_, i) => width * (1 - (0.3 * i) / (count - 1)) * (0.3 + 0.25 * Math.abs(Math.sin(phase(i)))));
  return tube(path, radii, 8);
}

/** Tufts across the chin, the middle ones longest; the two either side of the middle hang above the braids. */
const CHIN = [-3, -2, -1, 0, 1, 2, 3].map((k) => {
  const x = k * r * 0.17;
  const drop = r * (1.25 + 0.4 * (1 - Math.abs(k) / 3) ** 0.7);
  return tuft(
    v(x, -r * 0.5, -r * (0.82 - Math.abs(k) * 0.07)),
    v(x * 1.15, -r * 0.95, -r * 1.12),
    v(x * 1.05 + k * r * 0.03, -drop, -r * 0.88),
    r * (0.19 - Math.abs(k) * 0.015),
  );
});
/** A shorter row of tufts in front of the first, between them, so the beard looks thick. */
const CHIN_FRONT = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => {
  const x = k * r * 0.17;
  const drop = r * (1.05 + 0.3 * (1 - Math.abs(k) / 3));
  return tuft(
    v(x, -r * 0.42, -r * (0.92 - Math.abs(k) * 0.06)),
    v(x * 1.2, -r * 0.8, -r * 1.2),
    v(x * 1.1, -drop, -r * 1.06),
    r * 0.13,
  );
});
/**
 * Two braids from among the middle tufts, each bound with a bead and a bronze ring at its end. They end no lower than
 * the longest tuft, so that the head is no taller as an icon, which would shrink it to fit.
 */
const BRAIDS = [-1, 1].map((side) => {
  const x = side * r * 0.2;
  const end = v(x * 1.1, -r * 1.58, -r * 1.02);
  return {
    geometry: plait(v(x, -r * 0.8, -r * 1.12), v(x * 1.2, -r * 1.2, -r * 1.2), end, 4, r * 0.3),
    bead: v(x * 1.1, -r * 1.34, -r * 1.12),
    ring: end,
  };
});
/** Tufts down the cheeks, from under the helmet to the jaw. */
const CHEEKS = [-1, 1].flatMap((side) => [
  tuft(v(side * r * 0.9, r * 0.05, -r * 0.15), v(side * r * 1.02, -r * 0.4, -r * 0.35), v(side * r * 0.72, -r * 0.92, -r * 0.62), r * 0.17),
  tuft(v(side * r * 0.72, -r * 0.3, -r * 0.62), v(side * r * 0.82, -r * 0.75, -r * 0.85), v(side * r * 0.62, -r * 1.2, -r * 0.82), r * 0.15),
  tuft(v(side * r * 0.95, -r * 0.05, r * 0.15), v(side * r * 1.05, -r * 0.5, 0), v(side * r * 0.85, -r * 1.0, -r * 0.3), r * 0.15),
]);
/** The moustache: a tuft swept out and down each side from under the nose, and a shorter one over it. */
const MOUSTACHE = [-1, 1].flatMap((side) => [
  tuft(v(side * r * 0.04, -r * 0.24, -r * 0.98), v(side * r * 0.36, -r * 0.24, -r * 1.06), v(side * r * 0.62, -r * 0.55, -r * 0.86), r * 0.12),
  tuft(v(side * r * 0.06, -r * 0.18, -r * 1.0), v(side * r * 0.3, -r * 0.14, -r * 1.06), v(side * r * 0.5, -r * 0.3, -r * 0.94), r * 0.08),
]);
/** Bushy brows sticking out from under the helmet's band at the outer corners of the eyes, sloping down outward. */
const BROWS = [-1, 1].map((side) =>
  tuft(v(side * r * 0.2, r * 0.14, -r * 1.0), v(side * r * 0.45, r * 0.16, -r * 1.02), v(side * r * 0.72, r * 0.02, -r * 0.82), r * 0.07),
);
/** A braid hanging from under the helmet at the back, down the nape and over the collar. */
const NAPE_END = v(0, -r * 1.15, r * 1.32);
const NAPE = plait(v(0, -r * 0.3, r * 1.0), v(0, -r * 0.75, r * 1.3), NAPE_END, 3, r * 0.34);
/** Locks fanned round the back of the head below the helmet, where the hair ends. */
const LOCKS = [-2, -1, 1, 2].map((k) => {
  const angle = (k * Math.PI) / 7;
  const at = (out: number, y: number) => v(out * r * Math.sin(angle), y * r, out * r * Math.cos(angle));
  return tuft(at(0.95, -0.25), at(1.12, -0.55), at(1.0, -0.85), r * 0.14);
});

const HAIR = [...CHIN, ...CHIN_FRONT, ...BRAIDS.map((b) => b.geometry), ...CHEEKS, ...MOUSTACHE, ...BROWS, NAPE, ...LOCKS];

/**
 * The viking's beard: a jaw of hair with tufts hanging from it in two rows, two braids, a swept moustache, brows. All
 * closed shapes, so one-sided, and so drawn with the head.
 */
export function VikingBeard({ character }: { character: Character }) {
  const { hair, trim } = character.colors;
  return (
    <>
      <mesh position={[0, -r * 0.55, -r * 0.48]} scale={[1.2, 1, 0.8]}>
        <sphereGeometry args={[r * 0.62, 16, 12]} />
        <Smooth color={hair} />
      </mesh>
      {HAIR.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Smooth color={hair} />
        </mesh>
      ))}
      {BRAIDS.map(({ bead, ring }, i) => (
        <group key={i}>
          <mesh position={bead}>
            <cylinderGeometry args={[r * 0.1, r * 0.1, r * 0.12, 6]} />
            <Faceted color={trim} />
          </mesh>
          <mesh position={ring}>
            <cylinderGeometry args={[r * 0.08, r * 0.08, r * 0.08, 6]} />
            <Metal color={BRONZE} />
          </mesh>
        </group>
      ))}
      <mesh position={NAPE_END}>
        <cylinderGeometry args={[r * 0.1, r * 0.1, r * 0.1, 6]} />
        <Metal color={BRONZE} />
      </mesh>
    </>
  );
}

// ---- Clothes and gear on the torso --------------------------------------------------------------------------------

const COLLAR = fringe({ radius: 0.16, thickness: 0.08, teeth: 16, long: 0.13, short: 0.07, flare: 0.07 });
/**
 * Locks of fur lying over the collar, from its top down past its edge, long and short by turns: the shaggy look of fur
 * that the collar's smooth roll would lose. Faces round each are few, as they are many.
 */
const COLLAR_LOCKS = Array.from({ length: 18 }, (_, k) => {
  const angle = (2 * Math.PI * (k + 0.5)) / 18;
  const at = (out: number, y: number) => v(out * Math.sin(angle), y, out * Math.cos(angle));
  const hang = (k % 2 === 0 ? 0.13 : 0.085) * (0.85 + 0.3 * jitter(k + 300));
  return tube(bend(at(0.17, 0.05), at(0.225, 0.02), at(0.225 + 0.02 * jitter(k), -hang), 6), taper(0.032, 6, 0.4), 6);
});
const HEM = fringe({ radius: girth(TORSO.bottom) + 0.004, thickness: 0.018, teeth: 13, long: 0.19, short: 0.13, flare: 0.05 });
/** The hem's lining, in the trim's color, its points showing below the hem's. */
const LINING = fringe({
  radius: girth(TORSO.bottom) - 0.002,
  thickness: 0.014,
  teeth: 13,
  long: 0.215,
  short: 0.15,
  flare: 0.05,
});
const BELT = { y: WAIST_Y, height: 0.07 } as const;
/** How far out from the axis the belt is, before the squash front to back. */
const BELT_OUT = girth(BELT.y) + 0.014;

/** Where on the belt the point `angle` round from the back is, `out` m further out. */
const onBelt = (angle: number, y: number, out: number) =>
  [(BELT_OUT + out) * Math.sin(angle), y, (BELT_OUT + out) * Math.cos(angle) * DEPTH] as const;

const POUCH_ANGLE = (5 * Math.PI) / 4;
const SEAX_ANGLE = (3 * Math.PI) / 4;

/** The front opening's woven band, from the belt up to under the collar. */
const PLACKET = { from: BELT.y + BELT.height / 2, to: TORSO.bottom + TORSO.height - 0.11, width: 0.05 } as const;

/**
 * A strip lying on the torso's face `angle` round from the back, from `from` up to `to`, `width` across, with a
 * diamond of `MADDER` woven in at each of `marks` (shares of the way up).
 */
interface StripProps {
  angle: number;
  from: number;
  to: number;
  width: number;
  color: string;
  marks?: readonly number[];
}
function OnTorso({ angle, from, to, width, color, marks = [] }: StripProps) {
  // Clear of the torso's round where the strip's edges lie on it.
  const out = (y: number) => Math.sqrt(girth(y) ** 2 + (width / 2) ** 2) + 0.003;
  const lean = Math.atan2(out(from) - out(to), to - from);
  const mid = (from + to) / 2;
  const length = (to - from) / Math.cos(lean);
  return (
    <group scale={[1, 1, DEPTH]}>
      <group rotation-y={angle} position-y={mid}>
        <group position-z={out(mid)} rotation-x={-lean}>
          <mesh>
            <boxGeometry args={[width, length, 0.008]} />
            <Faceted color={color} />
          </mesh>
          {marks.map((t) => (
            <mesh key={t} position={[0, (t - 0.5) * length, 0.004]} rotation-z={Math.PI / 4}>
              <boxGeometry args={[width * 0.45, width * 0.45, 0.006]} />
              <Faceted color={MADDER} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

/**
 * The viking's clothes and gear: a fur collar, a ragged tunic hem lined in the trim's color, a woven band down the
 * front and seams down the sides, a studded belt with buckle, pouch and a seax, and a painted shield.
 */
export function VikingOutfit({ character }: { character: Character }) {
  const { body, trim } = character.colors;
  const buckleZ = onBelt(Math.PI, 0, 0)[2] - 0.008;
  return (
    <>
      <mesh geometry={COLLAR} position-y={TORSO.bottom + TORSO.height} scale={[1.25, 1, 1]}>
        <Smooth color={FUR} />
      </mesh>
      {COLLAR_LOCKS.map((geometry, i) => (
        <mesh key={i} geometry={geometry} position-y={TORSO.bottom + TORSO.height} scale={[1.25, 1, 1]}>
          <Smooth color={i % 2 === 0 ? FUR : FUR_LIGHT} />
        </mesh>
      ))}
      <mesh geometry={HEM} position-y={BELT.y - 0.02} scale={[1, 1, DEPTH]}>
        <Smooth color={body} />
      </mesh>
      <mesh geometry={LINING} position-y={BELT.y - 0.02} scale={[1, 1, DEPTH]}>
        <Smooth color={trim} />
      </mesh>
      <OnTorso angle={Math.PI} {...PLACKET} color={trim} marks={[0.15, 0.38, 0.62, 0.85]} />
      {[-1, 1].map((side) => (
        <OnTorso
          key={side}
          angle={(side * Math.PI) / 2}
          from={PLACKET.from}
          to={TORSO.bottom + TORSO.height - 0.06}
          width={0.012}
          color={SEAM}
        />
      ))}
      {/* Pairs of studs round the belt, at the back and sides; the front holds the buckle, the pouch and the seax. */}
      {[0, 1, 2, 6, 7].flatMap((k) =>
        [-1, 1].map((along) => {
          const angle = (2 * Math.PI * k) / 8;
          const [x, y, z] = onBelt(angle, BELT.y, 0.004);
          const step = along * 0.035;
          return (
            <mesh key={`${k}:${along}`} position={[x + step * Math.cos(angle), y, z - step * Math.sin(angle) * DEPTH]}>
              <sphereGeometry args={[0.011, 4, 2]} />
              <Metal color={BRONZE} />
            </mesh>
          );
        }),
      )}
      <mesh position-y={BELT.y} scale={[1, 1, DEPTH]}>
        <cylinderGeometry
          args={[girth(BELT.y + BELT.height / 2) + 0.014, girth(BELT.y - BELT.height / 2) + 0.014, BELT.height, ROUND]}
        />
        <Smooth color={LEATHER} />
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
        {/* The belt's end, through the buckle and hanging down, tipped in bronze. */}
        <mesh position={[0.075, -0.05, 0.004]} rotation-z={0.12}>
          <boxGeometry args={[0.04, 0.1, 0.008]} />
          <Faceted color={LEATHER} />
        </mesh>
        <mesh position={[0.081, -0.105, 0.004]} rotation-z={0.12}>
          <boxGeometry args={[0.044, 0.022, 0.012]} />
          <Metal color={BRONZE} />
        </mesh>
      </group>
      <Seax />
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
      <Shield z={girth(CHEST_Y) * DEPTH + 0.04} steel={character.colors.headwear} paint={trim} />
    </>
  );
}

/** A seax, the viking's long knife, worn level along the belt at the front right in its sheath. */
function Seax() {
  const [x, y, z] = onBelt(SEAX_ANGLE, BELT.y - 0.005, 0.03);
  return (
    <group position={[x, y, z]} rotation-y={SEAX_ANGLE + Math.PI} rotation-z={0.1}>
      {/* The sheath, its point toward the back, with a bronze chape at the tip and a band at the mouth. */}
      <mesh position-x={-0.03} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.018, 0.012, 0.13, 4, 1, false, Math.PI / 4]} />
        <Faceted color={LEATHER} />
      </mesh>
      {[-0.093, 0.03].map((at) => (
        <mesh key={at} position-x={at} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.019, 0.019, 0.012, 4, 1, false, Math.PI / 4]} />
          <Metal color={BRONZE} />
        </mesh>
      ))}
      {/* The grip, toward the front, and its pommel. */}
      <mesh position-x={0.07} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.01, 0.012, 0.07, 5]} />
        <Faceted color={WOOD} />
      </mesh>
      <mesh position-x={0.108}>
        <sphereGeometry args={[0.014, 4, 2]} />
        <Metal color={BRONZE} />
      </mesh>
    </group>
  );
}

/**
 * A round shield of planks hanging on the back at `z`: painted in `paint` in every other of eight wedges, the
 * planks' seams showing between, with an iron rim, rivets round it and a boss.
 */
function Shield({ z, steel, paint }: { z: number; steel: string; paint: string }) {
  const radius = 0.21;
  const wedge = Math.PI / 4;
  return (
    <group position={[0, CHEST_Y, z]}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[radius, radius, 0.025, 16]} />
        <Faceted color={WOOD} />
      </mesh>
      {[0, 2, 4, 6].map((k) => (
        <mesh key={k} position-z={0.0125} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[radius * 0.9, radius * 0.9, 0.003, 2, 1, false, k * wedge + wedge / 2, wedge]} />
          <Faceted color={paint} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, k) => {
        const angle = (k + 0.5) * wedge;
        return (
          <mesh key={k} position={[radius * 0.86 * Math.cos(angle), radius * 0.86 * Math.sin(angle), 0.016]}>
            <sphereGeometry args={[0.01, 4, 2]} />
            <Metal color={steel} />
          </mesh>
        );
      })}
      {/* Seams between the planks. */}
      {[-0.1, 0, 0.1].map((x) => (
        <mesh key={x} position={[x, 0, 0.013]}>
          <boxGeometry args={[0.008, Math.sqrt(radius ** 2 - x ** 2) * 2 * 0.97, 0.004]} />
          <Faceted color={LEATHER} />
        </mesh>
      ))}
      <mesh position-z={0.006}>
        <torusGeometry args={[radius, 0.018, 3, 16]} />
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
/** Faces round the arm's and leg's gear: enough to look round once smooth-shaded. */
const LIMB = 14;
/**
 * The bronze ring round the upper arm, faceted as metal is: shaped with `facets`, so that it is drawn with the
 * smooth arm and costs no draw call of its own.
 */
const ARM_RING = facets(new TorusGeometry(ARM.radius * 1.08, 0.009, 4, LIMB).rotateX(Math.PI / 2));

/**
 * A leather bracer on the forearm, laced crosswise, with the sleeve's woven cuff above it, and a bronze ring round
 * the upper arm.
 */
export function VikingBracer({ character }: { character: Character }) {
  const bracer = ARM.length * 0.3;
  return (
    <>
      <mesh position-y={CUFF_Y}>
        <cylinderGeometry args={[ARM.radius * 1.2, ARM.radius * 1.32, bracer, LIMB]} />
        <Smooth color={LEATHER} />
      </mesh>
      {[-1, 1].map((tilt) => (
        <mesh key={tilt} position-y={CUFF_Y} rotation={[tilt * 0.45, 0, 0]}>
          <cylinderGeometry args={[ARM.radius * 1.32, ARM.radius * 1.36, 0.01, LIMB]} />
          <Smooth color={FUR} />
        </mesh>
      ))}
      <mesh position-y={CUFF_Y + bracer / 2 + 0.008}>
        <cylinderGeometry args={[ARM.radius * 1.14, ARM.radius * 1.18, 0.018, LIMB]} />
        <Smooth color={character.colors.trim} />
      </mesh>
      {/* Matte, so that it joins the rest of the arm in one draw call: a metal one would cost one more per arm. */}
      <mesh geometry={ARM_RING} position-y={-ARM.length * 0.3}>
        <Smooth color={BRONZE} />
      </mesh>
    </>
  );
}

const SHAFT = { height: 0.2, radius: LEG.radius * 1.22 } as const;
const BOOT_FUR = fringe({ radius: SHAFT.radius * 1.05, thickness: 0.022, teeth: 11, long: 0.06, short: 0.035, flare: 0.018 });

/** A boot's leg up the shin, turned down in fur at the top, and wraps of the same fur crossing above it. */
export function VikingBootShaft({ character }: { character: Character }) {
  return (
    <>
      <mesh position-y={SHAFT.height / 2}>
        <cylinderGeometry args={[SHAFT.radius, SHAFT.radius * 0.92, SHAFT.height, LIMB]} />
        <Smooth color={character.colors.shoes} />
      </mesh>
      <mesh geometry={BOOT_FUR} position-y={SHAFT.height + 0.012}>
        <Smooth color={FUR} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position-y={SHAFT.height + 0.05 + side * 0.012} rotation-z={side * 0.22}>
          <cylinderGeometry args={[LEG.radius * 1.06, LEG.radius * 1.06, 0.022, LIMB]} />
          <Smooth color={FUR} />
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
/** A section with a flat sole down at the ground, and sides that bulge out and round over into the top. */
const footSection = ({ y, wide, high }: { y: number; wide: number; high: number }): SectionPoint[] => {
  const arc = Array.from({ length: 9 }, (_, k): SectionPoint => {
    const angle = (Math.PI * k) / 8;
    return [wide * Math.cos(angle), -y * 0.3 + (high + y * 0.3) * Math.sin(angle) ** 0.8];
  });
  return [[wide * 0.85, -y], ...arc, [-wide * 0.85, -y]];
};
// Its sole sits at the ground but for the toe, which turns up.
const lift = (i: number) => FOOT[i].y - Math.max(0, -0.1 - FOOT[i].z) * 0.5;
const FOOT_GEOMETRY = sweep(
  FOOT.map(({ z, y }) => v(0, y, z)),
  (i) => footSection({ ...FOOT[i], y: lift(i) }),
);
/** A thicker sole under the foot, standing out a little round it, and following the toe up. */
const SOLE_GEOMETRY = facets(sweep(
  FOOT.map(({ z, y }) => v(0, y, z)),
  (i) => {
    const wide = FOOT[i].wide * 0.85 + 0.005;
    const y = lift(i);
    return [
      [wide, -y],
      [wide, -y + 0.014],
      [-wide, -y + 0.014],
      [-wide, -y],
    ];
  },
));
/** A strap crossing the instep. */
const INSTEP = { z: -0.068, y: 0.056, width: 0.1 } as const;
const SOLE = '#2a1c12';

/** The boot's foot, toe forward: heel, instep and a toe that turns up, on a darker sole, a strap over the instep. */
export function VikingBoot({ character }: { character: Character }) {
  return (
    <>
      <mesh geometry={FOOT_GEOMETRY}>
        <Smooth color={character.colors.shoes} />
      </mesh>
      {/* Hard edged, as a box is, but drawn with the smooth foot. */}
      <mesh geometry={SOLE_GEOMETRY}>
        <Smooth color={SOLE} />
      </mesh>
      <mesh position={[0, INSTEP.y, INSTEP.z]} rotation-x={-0.3}>
        <boxGeometry args={[INSTEP.width, 0.014, 0.022]} />
        <Smooth color={FUR} />
      </mesh>
    </>
  );
}
