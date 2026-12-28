import { COURT } from '../../game/court';

/** Tree shapes: a broad zelkova with spreading branches, or a tall, narrow ginkgo. */
type TreeKind = 'zelkova' | 'ginkgo';
/** [x, z, scale, kind, leaf colour] of the trees around the park's open lawn. */
const TREES: readonly [number, number, number, TreeKind, string][] = [
  [-9, -14, 1.2, 'zelkova', '#2f6b2a'],
  [-5, -17, 1, 'ginkgo', '#7fa83a'],
  [0, -19, 1.3, 'zelkova', '#3b7d33'],
  [5, -16.5, 1.1, 'zelkova', '#4c8a2e'],
  [10, -13, 1.2, 'ginkgo', '#8db33f'],
  [-12, -7, 1, 'zelkova', '#3b7d33'],
  [12, -6, 1.1, 'zelkova', '#2f6b2a'],
  [-13, 1, 1.3, 'ginkgo', '#7fa83a'],
  [13, 2, 1, 'zelkova', '#4c8a2e'],
  [-11, 9, 1.1, 'zelkova', '#2f6b2a'],
  [11, 10, 1.2, 'ginkgo', '#8db33f'],
  [-16, -12, 1.4, 'zelkova', '#356f2c'],
  [16, -11, 1.3, 'zelkova', '#3b7d33'],
];
/** A path runs across the park behind the far end of the lawn. */
const PATH = { z: -11, width: 1.6 } as const;
/** x of the street lamps along the path; none stands in line with the court. */
const LAMPS = [-14, -7, 7, 14] as const;
/** [x, z, width, depth] of the rounded hedges lining the path. */
const HEDGES: readonly [number, number, number, number][] = [
  [-11.5, -12.6, 3, 0.9],
  [-4.5, -12.6, 2.4, 0.8],
  [4.8, -12.6, 2.6, 0.8],
  [12, -12.6, 3.2, 0.9],
  [-7.5, -9.4, 1.8, 0.7],
  [8.2, -9.4, 2, 0.7],
];
/** [x, z, width, depth, flower colours] of the raised flower beds. */
const BEDS: readonly [number, number, number, number, readonly string[]][] = [
  [-7.5, -6.5, 2.4, 1.2, ['#e84a5f', '#ffd23f', '#f78fb3']],
  [7.8, -5, 2.2, 1.1, ['#f7a440', '#ffffff', '#c86dd7']],
];
/** Where the fence runs, behind the trees at the far edge of the park. */
const FENCE = { z: -21, from: -18, to: 18, every: 2 } as const;
/** [x, z, width, height] of the city's buildings, far off behind the park. */
const BUILDINGS: readonly [number, number, number, number][] = [
  [-40, -66, 8, 9],
  [-29, -70, 6, 14],
  [-19, -64, 7, 7],
  [16, -68, 9, 11],
  [26, -64, 6, 16],
  [38, -70, 8, 8],
];
/** [x, z, turn] of the pigeons pecking about the edge of the path. */
const PIGEONS: readonly [number, number, number][] = [
  [-4.2, -9.7, 0.6],
  [-3.7, -10.1, -0.9],
  [5.4, -9.8, 2.4],
];
/** [x, z, radius] of the woods in the distance, a dark band below the city. */
const WOODS: readonly [number, number, number][] = [
  [-34, -34, 6],
  [-23, -37, 7],
  [-11, -35, 6.5],
  [1, -38, 7.5],
  [13, -35, 6],
  [24, -37, 7],
  [35, -33, 6.5],
];

export function Park() {
  return (
    <>
      {BUILDINGS.map(([x, z, w, h]) => (
        <mesh key={`${x},${z}`} position={[x, h / 2, z]}>
          <boxGeometry args={[w, h, w * 0.8]} />
          <meshStandardMaterial color="#b4c2cf" />
        </mesh>
      ))}
      {WOODS.map(([x, z, r]) => (
        <mesh key={`${x},${z}`} position={[x, 0, z]} scale={[1.4, 0.75, 1]}>
          <sphereGeometry args={[r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#2c5a2a" />
        </mesh>
      ))}
      {TREES.map(([x, z, s, kind, leaves]) =>
        kind === 'zelkova' ? (
          <Zelkova key={`${x},${z}`} x={x} z={z} scale={s} leaves={leaves} />
        ) : (
          <Ginkgo key={`${x},${z}`} x={x} z={z} scale={s} leaves={leaves} />
        ),
      )}
      {/* The path: gravel with a kerb along each side. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.001, PATH.z]}>
        <planeGeometry args={[40, PATH.width]} />
        <meshStandardMaterial color="#cdbb97" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 0.03, PATH.z + (side * PATH.width) / 2]}>
          <boxGeometry args={[40, 0.06, 0.1]} />
          <meshStandardMaterial color="#a19a8c" />
        </mesh>
      ))}
      {HEDGES.map(([x, z, w, d]) => (
        <mesh key={`${x},${z}`} position={[x, 0.15, z]} scale={[w / 2, 0.55, d / 2]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#2e6a30" />
        </mesh>
      ))}
      {BEDS.map(([x, z, w, d, flowers]) => (
        <FlowerBed key={`${x},${z}`} x={x} z={z} w={w} d={d} flowers={flowers} />
      ))}
      {LAMPS.map((x) => (
        <StreetLamp key={x} x={x} z={PATH.z - PATH.width / 2 - 0.4} />
      ))}
      <Fence />
      {/* Benches beside the lawn. */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (COURT.width / 2 + 2.5), 0, -1]} rotation-y={(side * Math.PI) / 2}>
          <mesh position-y={0.45}>
            <boxGeometry args={[1.6, 0.08, 0.45]} />
            <meshStandardMaterial color="#9c6b3f" />
          </mesh>
          <mesh position={[0, 0.72, -0.2]} rotation-x={-0.15}>
            <boxGeometry args={[1.6, 0.3, 0.05]} />
            <meshStandardMaterial color="#9c6b3f" />
          </mesh>
          {[-0.65, 0.65].map((x) => (
            <mesh key={x} position={[x, 0.22, 0]}>
              <boxGeometry args={[0.08, 0.44, 0.4]} />
              <meshStandardMaterial color="#555" />
            </mesh>
          ))}
        </group>
      ))}
      {/* A litter bin by the left bench. */}
      <mesh position={[-(COURT.width / 2 + 2.5), 0.3, 0.6]}>
        <cylinderGeometry args={[0.22, 0.2, 0.6, 10]} />
        <meshStandardMaterial color="#3f6f4f" />
      </mesh>
      <Fountain x={7.6} z={-15.6} />
      <Signboard x={6.1} z={-9.5} />
      <Swings x={-9.6} z={-2.6} />
      <PicnicBlanket x={6.8} z={1.8} />
      {PIGEONS.map(([x, z, turn]) => (
        <Pigeon key={`${x},${z}`} x={x} z={z} turn={turn} />
      ))}
    </>
  );
}

/** A small fountain in a paved circle beyond the path, its jets falling back into the basin. */
function Fountain({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
        <circleGeometry args={[2.1, 20]} />
        <meshStandardMaterial color="#c9c2b2" />
      </mesh>
      <mesh position-y={0.22}>
        <cylinderGeometry args={[1.5, 1.6, 0.44, 16]} />
        <meshStandardMaterial color="#a8a294" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.45}>
        <circleGeometry args={[1.36, 16]} />
        <meshStandardMaterial color="#7fb6c4" />
      </mesh>
      <mesh position-y={0.75}>
        <cylinderGeometry args={[0.14, 0.22, 0.7, 8]} />
        <meshStandardMaterial color="#a8a294" />
      </mesh>
      <mesh position-y={1.12}>
        <cylinderGeometry args={[0.55, 0.3, 0.18, 12]} />
        <meshStandardMaterial color="#b3ac9c" />
      </mesh>
      <mesh position-y={1.32}>
        <sphereGeometry args={[0.13, 8, 6]} />
        <meshStandardMaterial color="#a8a294" />
      </mesh>
      {/* Arcs of water from the upper bowl, as thin tilted rods. */}
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k * Math.PI) / 3;
        return (
          <mesh
            key={k}
            position={[Math.cos(a) * 0.85, 0.95, Math.sin(a) * 0.85]}
            rotation={[Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7]}
          >
            <cylinderGeometry args={[0.025, 0.025, 0.85, 5]} />
            <meshStandardMaterial color="#bfe0e8" />
          </mesh>
        );
      })}
    </group>
  );
}

/** The park's notice board by the path: two posts, a pale panel under a little roof. */
function Signboard({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={-0.25}>
      {[-0.55, 0.55].map((px) => (
        <mesh key={px} position={[px, 0.55, 0]}>
          <boxGeometry args={[0.09, 1.1, 0.09]} />
          <meshStandardMaterial color="#6b4a2f" />
        </mesh>
      ))}
      <mesh position-y={1.05}>
        <boxGeometry args={[1.5, 0.85, 0.07]} />
        <meshStandardMaterial color="#7a5a3c" />
      </mesh>
      <mesh position={[0, 1.05, 0.045]}>
        <boxGeometry args={[1.3, 0.65, 0.02]} />
        <meshStandardMaterial color="#e8e2d0" />
      </mesh>
      {/* Lines of writing and a green map patch, too small to read from the court. */}
      {[-0.18, 0, 0.18].map((y) => (
        <mesh key={y} position={[-0.28, 1.05 + y, 0.06]}>
          <boxGeometry args={[0.62, 0.05, 0.01]} />
          <meshStandardMaterial color="#8a94a0" />
        </mesh>
      ))}
      <mesh position={[0.4, 1.05, 0.06]}>
        <boxGeometry args={[0.34, 0.45, 0.01]} />
        <meshStandardMaterial color="#7fae6a" />
      </mesh>
      <mesh position-y={1.56} rotation-z={0.0}>
        <boxGeometry args={[1.7, 0.06, 0.34]} />
        <meshStandardMaterial color="#5e6a5a" />
      </mesh>
    </group>
  );
}

/** A pair of swings off to the left of the lawn, at rest. */
function Swings({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={0.5}>
      {/* A patch of worn sand under the swings. */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
        <planeGeometry args={[3.4, 1.8]} />
        <meshStandardMaterial color="#d8c49a" />
      </mesh>
      {[-1.4, 1.4].map((px) =>
        [-1, 1].map((side) => (
          <mesh key={`${px},${side}`} position={[px, 0.85, side * 0.3]} rotation-x={side * 0.35}>
            <cylinderGeometry args={[0.035, 0.035, 1.85, 6]} />
            <meshStandardMaterial color="#4a7a7c" />
          </mesh>
        )),
      )}
      <mesh position-y={1.72} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.04, 0.04, 3, 6]} />
        <meshStandardMaterial color="#4a7a7c" />
      </mesh>
      {[-0.7, 0.7].map((sx) => (
        <group key={sx} position-x={sx}>
          {[-0.18, 0.18].map((cx) => (
            <mesh key={cx} position={[cx, 1.05, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 1.3, 4]} />
              <meshStandardMaterial color="#777" />
            </mesh>
          ))}
          <mesh position-y={0.38}>
            <boxGeometry args={[0.5, 0.05, 0.22]} />
            <meshStandardMaterial color="#b06a4a" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** A picnic blanket on the grass to the right, with a basket left on it. */
function PicnicBlanket({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={0.4}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
        <planeGeometry args={[1.9, 1.5]} />
        <meshStandardMaterial color="#e6ddcb" />
      </mesh>
      {[-0.6, 0, 0.6].map((sx) => (
        <mesh key={sx} rotation-x={-Math.PI / 2} position={[sx, 0.016, 0]}>
          <planeGeometry args={[0.28, 1.5]} />
          <meshStandardMaterial color="#c46a5e" />
        </mesh>
      ))}
      <mesh position={[-0.55, 0.14, -0.35]}>
        <boxGeometry args={[0.5, 0.28, 0.36]} />
        <meshStandardMaterial color="#b98a55" />
      </mesh>
      <mesh position={[-0.55, 0.31, -0.35]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.17, 0.02, 4, 10, Math.PI]} />
        <meshStandardMaterial color="#9c7143" />
      </mesh>
      {/* Two cushions waiting for their owners. */}
      {(
        [
          [0.45, -0.4, '#7a9a8a'],
          [0.5, 0.35, '#8a7ab0'],
        ] as const
      ).map(([cx, cz, color]) => (
        <mesh key={`${cx},${cz}`} position={[cx, 0.06, cz]} rotation-y={0.3}>
          <boxGeometry args={[0.42, 0.1, 0.42]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

/** A pigeon: a plump grey body, a small head, and a fanned tail. */
function Pigeon({ x, z, turn }: { x: number; z: number; turn: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={turn}>
      <mesh position-y={0.14} scale={[0.11, 0.1, 0.16]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#9aa3ab" />
      </mesh>
      <mesh position={[0, 0.24, 0.15]}>
        <sphereGeometry args={[0.055, 8, 6]} />
        <meshStandardMaterial color="#6a7a86" />
      </mesh>
      <mesh position={[0, 0.13, -0.2]} rotation-x={0.5}>
        <boxGeometry args={[0.1, 0.02, 0.14]} />
        <meshStandardMaterial color="#7c868f" />
      </mesh>
    </group>
  );
}

interface TreeProps {
  x: number;
  z: number;
  scale: number;
  leaves: string;
}

/** A broad tree: a trunk forking into two branches, each carrying a mass of leaves. */
function Zelkova({ x, z, scale, leaves }: TreeProps) {
  return (
    <group position={[x, 0, z]} scale={scale} rotation-y={x + z}>
      <mesh position-y={0.8}>
        <cylinderGeometry args={[0.16, 0.25, 1.6, 7]} />
        <meshStandardMaterial color="#6b4a2f" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.35, 1.9, 0]} rotation-z={-side * 0.5}>
          <cylinderGeometry args={[0.07, 0.12, 1.1, 6]} />
          <meshStandardMaterial color="#6b4a2f" />
        </mesh>
      ))}
      {(
        [
          [0, 2.9, 0, 1.3, 0],
          [-0.9, 2.5, 0.3, 0.95, 1],
          [0.95, 2.6, -0.2, 1, 1],
          [0.3, 3.5, 0.3, 0.8, 2],
        ] as const
      ).map(([lx, ly, lz, r, shade]) => (
        <mesh key={`${lx},${ly}`} position={[lx, ly, lz]} scale={[1, 0.8, 1]}>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={leaves} emissive={leaves} emissiveIntensity={shade * 0.08} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** A tall, narrow tree of stacked leaf masses, the shape of a ginkgo along a Tokyo avenue. */
function Ginkgo({ x, z, scale, leaves }: TreeProps) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position-y={1.4}>
        <cylinderGeometry args={[0.1, 0.2, 2.8, 7]} />
        <meshStandardMaterial color="#5e4430" />
      </mesh>
      {(
        [
          [1.6, 1.1],
          [2.6, 0.95],
          [3.5, 0.7],
        ] as const
      ).map(([ly, r]) => (
        <mesh key={ly} position-y={ly} scale={[1, 1.15, 1]}>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={leaves} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function FlowerBed({
  x,
  z,
  w,
  d,
  flowers,
}: {
  x: number;
  z: number;
  w: number;
  d: number;
  flowers: readonly string[];
}) {
  return (
    <group position={[x, 0, z]}>
      {/* A brick border around the soil. */}
      <mesh position-y={0.1}>
        <boxGeometry args={[w + 0.2, 0.2, d + 0.2]} />
        <meshStandardMaterial color="#a4553b" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.201}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#5a3b26" />
      </mesh>
      {/* Two rows of flowers, the colours taking turns. */}
      {[-0.25, 0.25].flatMap((row, r) =>
        [-0.36, -0.12, 0.12, 0.36].map((col, c) => (
          <mesh key={`${row},${col}`} position={[col * w, 0.3, row * d]}>
            <icosahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color={flowers[(r + c) % flowers.length]} flatShading />
          </mesh>
        )),
      )}
    </group>
  );
}

function StreetLamp({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={1.6}>
        <cylinderGeometry args={[0.05, 0.08, 3.2, 8]} />
        <meshStandardMaterial color="#3d4247" />
      </mesh>
      <mesh position-y={3.32}>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshBasicMaterial color="#fff3cf" />
      </mesh>
      <mesh position-y={3.52}>
        <coneGeometry args={[0.26, 0.16, 8]} />
        <meshStandardMaterial color="#3d4247" />
      </mesh>
    </group>
  );
}

/** A low wooden fence: posts with two rails, behind the trees. */
function Fence() {
  const posts: number[] = [];
  for (let x = FENCE.from; x <= FENCE.to; x += FENCE.every) posts.push(x);
  const length = FENCE.to - FENCE.from;
  return (
    <group position-z={FENCE.z}>
      {posts.map((x) => (
        <mesh key={x} position={[x, 0.45, 0]}>
          <boxGeometry args={[0.1, 0.9, 0.1]} />
          <meshStandardMaterial color="#7a5a3c" />
        </mesh>
      ))}
      {[0.35, 0.72].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[length, 0.08, 0.05]} />
          <meshStandardMaterial color="#8a6a48" />
        </mesh>
      ))}
    </group>
  );
}
