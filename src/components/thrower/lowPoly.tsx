// The low-poly look (issue #165): parts drawn with few, flat-shaded faces so every facet shows, and builders for
// shapes primitives cannot make (bent, tapering horns, tufts, jagged fur, boots). A character joins the look by
// being listed in LOW_POLY; its plain parts then take `segments` and `Surface` and turn faceted with no more work.

import { ThreeElements } from '@react-three/fiber';
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

import { Character, CharacterId } from '../../game/characters';
import { PAINTED } from '../bake';

/** Characters drawn in the low-poly look: the viking (issue #165), then those made or remade for issue #179. */
export const LOW_POLY: readonly CharacterId[] = [
  'viking',
  'papa',
  'mama',
  'kid',
  'lumberjack',
  'robot',
  'witch',
  'chef',
  'rabbit',
  'slugger',
  'angel',
  'macho',
  'doctor',
  'ninja',
  'alien',
];

export const isLowPoly = (character: Character) => LOW_POLY.includes(character.id);

/**
 * Low-poly characters whose round parts (head, body, arms, legs, hair) are smooth-shaded and finely divided, so they
 * look round, while their hard parts (helmet, shield, fittings) stay `Faceted`: issue #184, tried on the viking.
 */
export const SMOOTH: readonly CharacterId[] = ['viking'];

export const isSmooth = (character: Character) => SMOOTH.includes(character.id);

/** How many faces go round a round part: `smooth` normally, `facets` in the low-poly look unless it is `SMOOTH`. */
export const segments = (character: Character, smooth: number, facets: number) =>
  isLowPoly(character) && !isSmooth(character) ? facets : smooth;

type MaterialProps = ThreeElements['meshStandardMaterial'];

/**
 * The low-poly material: flat-shaded, so each face takes one shade, and matte, so the shades stay apart. Its color is
 * painted on the vertices once baked (issue #173), so parts in any number of colors that hang from the same joint are
 * one draw call: detail costs triangles, not draw calls.
 */
export function Faceted(props: MaterialProps) {
  return <meshStandardMaterial flatShading roughness={0.85} userData={PAINTED} {...props} />;
}

/**
 * The material for a round part of a `SMOOTH` character: as `Faceted`, painted once baked and matte, but its shades
 * blend across the faces. A hard part made with `facets` keeps its facets under it, and so shares its draw call.
 */
export function Smooth(props: MaterialProps) {
  return <meshStandardMaterial roughness={0.85} userData={PAINTED} {...props} />;
}

/**
 * `geometry` with every face on vertices of its own, so that it shows flat facets under `Smooth` too: a hard part on
 * a joint that has only smooth parts besides, drawn with them in one call rather than costing a call of its own.
 * Still indexed, as bake merges only indexed with indexed.
 */
export function facets(geometry: BufferGeometry): BufferGeometry {
  const flat = geometry.index === null ? geometry : geometry.toNonIndexed();
  flat.computeVertexNormals();
  flat.setIndex(Array.from({ length: flat.getAttribute('position').count }, (_, i) => i));
  return flat;
}

/** Props that let a material of a low-poly character have its color painted on once baked, as `Faceted` does. */
export const paintedIn = (character: Character) => (isLowPoly(character) ? { userData: PAINTED } : {});

/** A character's material for a plain part: `Smooth` if it is `SMOOTH`, `Faceted` in the low-poly look, else plain. */
export function Surface({ character, ...props }: MaterialProps & { character: Character }) {
  if (isSmooth(character)) return <Smooth {...props} />;
  return isLowPoly(character) ? <Faceted {...props} /> : <meshStandardMaterial {...props} />;
}

/** A point across a section: `side` to the right and `up`, seen from ahead of where the rows run. */
export type SectionPoint = readonly [side: number, up: number];

/**
 * A surface through rows of points: each row a loop the same length, its points running anticlockwise seen from
 * ahead of the rows, so the faces point out. `around` joins the last row back to the first, as in a ring; `caps`
 * closes the first and last rows with a fan each.
 */
export function loft(rows: Vector3[][], { around = false, caps = false } = {}): BufferGeometry {
  const n = rows[0].length;
  const positions = rows.flatMap((row) => row.flatMap((p) => [p.x, p.y, p.z]));
  const index: number[] = [];
  const at = (i: number, j: number) => i * n + (j % n);
  for (let i = 0; i < (around ? rows.length : rows.length - 1); i++) {
    const next = (i + 1) % rows.length;
    for (let j = 0; j < n; j++) index.push(at(i, j), at(i, j + 1), at(next, j + 1), at(i, j), at(next, j + 1), at(next, j));
  }
  if (caps) {
    for (const [i, flip] of [
      [0, true],
      [rows.length - 1, false],
    ] as const) {
      const centre = rows[i].reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(n);
      const c = positions.length / 3;
      positions.push(centre.x, centre.y, centre.z);
      for (let j = 0; j < n; j++) index.push(...(flip ? [c, at(i, j + 1), at(i, j)] : [c, at(i, j), at(i, j + 1)]));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  // Untextured, but with the attributes the built-in shapes have, so that bake can merge it with them.
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A solid swept along `path`, its section at the i-th point given by `section(i)`. The section's `up` is as near
 * `up` as the path allows (any way round where the path runs along `up`). The ends are capped.
 */
export function sweep(path: Vector3[], section: (i: number) => readonly SectionPoint[], up = new Vector3(0, 1, 0)) {
  const rows = path.map((p, i) => {
    const ahead = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize();
    const side = up.clone().cross(ahead);
    // Running straight along `up`, any side will do.
    if (side.lengthSq() < 1e-12) side.set(1, 0, 0).cross(ahead);
    side.normalize();
    const top = ahead.clone().cross(side);
    return section(i).map(([s, u]) => p.clone().addScaledVector(side, s).addScaledVector(top, u));
  });
  return loft(rows, { caps: true });
}

/** A round section of `sides` faces and radius `radius`, for `sweep`. */
export const roundSection = (radius: number, sides: number): SectionPoint[] =>
  Array.from({ length: sides }, (_, k) => [radius * Math.cos((2 * Math.PI * k) / sides), radius * Math.sin((2 * Math.PI * k) / sides)]);

/** A tube along `path` whose radius is `radii[i]` at the i-th point (0 closes it to a point), `sides` faces round. */
export const tube = (path: Vector3[], radii: readonly number[], sides: number, up?: Vector3) =>
  sweep(path, (i) => roundSection(radii[i], sides), up);

/** `count` points along a quadratic Bézier from `from` past `via` to `to`, or along the part of it from `start` to `end`. */
export function bend(from: Vector3, via: Vector3, to: Vector3, count: number, start = 0, end = 1): Vector3[] {
  return Array.from({ length: count }, (_, i) => {
    const t = start + ((end - start) * i) / (count - 1);
    return from
      .clone()
      .multiplyScalar((1 - t) ** 2)
      .addScaledVector(via, 2 * t * (1 - t))
      .addScaledVector(to, t * t);
  });
}

/** A fixed pseudo-random number in [0, 1) for `i`, so jagged shapes come out the same every time. */
export function jitter(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface FringeShape {
  /** Radius where the fringe hangs from, round the Y axis. */
  radius: number;
  /** How thick it is at the top. */
  thickness: number;
  /** How many points hang down. */
  teeth: number;
  /** How far the long and the short points hang below the top. */
  long: number;
  short: number;
  /** How far out from `radius` the points' tips stand. */
  flare: number;
}

/**
 * A ring of jagged fur or cloth round the Y axis, hanging from its top at y 0: a thick, rolled edge whose
 * underside comes down in points of uneven length, as on a fur collar or a ragged hem.
 */
export function fringe({ radius, thickness, teeth, long, short, flare }: FringeShape): BufferGeometry {
  const columns = teeth * 2;
  const rows = Array.from({ length: columns }, (_, j) => {
    const angle = (2 * Math.PI * j) / columns;
    const point = (r: number, y: number) => new Vector3(r * Math.sin(angle), y, r * Math.cos(angle));
    const tip = j % 2 === 0;
    const hang = tip ? long * (0.75 + 0.25 * jitter(j)) : short * (0.6 + 0.4 * jitter(j + 100));
    return [
      point(radius - thickness, 0),
      point(radius + thickness * (0.4 + 0.3 * jitter(j + 200)), thickness * 0.6),
      point(radius + (tip ? flare : flare * 0.5), -hang),
    ];
  });
  return loft(rows, { around: true });
}

/**
 * A lock of hair from `from`, bowed out through `via`, tapering from `radius` at its root to a point at `to`, `sides`
 * faces round.
 */
export function strand(from: Vector3, via: Vector3, to: Vector3, radius: number, sides = 5): BufferGeometry {
  const count = 5;
  const radii = Array.from({ length: count }, (_, i) => radius * (1 - i / (count - 1)) ** 0.8);
  return tube(bend(from, via, to, count), radii, sides);
}
