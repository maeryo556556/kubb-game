import { COURT } from '../../game/court';

const SNOW = '#f7fafd';

/**
 * [x, z, radius, height, sides, rock colour] of the mountains: a near range of dark, sharp peaks and a
 * far range of broad, pale ones that the haze fades further.
 */
const MOUNTAINS: readonly [number, number, number, number, number, string][] = [
  [-46, -76, 22, 30, 7, '#9eabbb'],
  [-12, -82, 26, 36, 8, '#a5b1c0'],
  [24, -78, 20, 26, 7, '#9eabbb'],
  [54, -70, 18, 22, 6, '#a5b1c0'],
  [-34, -44, 12, 16, 6, '#7d8ea3'],
  [-16, -50, 10, 20, 5, '#73859b'],
  [2, -46, 13, 13, 6, '#8394a8'],
  [18, -48, 11, 19, 5, '#73859b'],
  [36, -44, 13, 15, 6, '#7d8ea3'],
];
/** Share of a mountain's height, from the top, that is under snow. */
const SNOWLINE = 0.38;
/** [x, z, scale] of the snow-laden firs around the snowfield. */
const FIRS: readonly [number, number, number][] = [
  [-10, -15, 1.3],
  [-6, -18, 1],
  [-1, -20, 1.5],
  [4, -17, 1.1],
  [9, -15, 1.4],
  [14, -18, 1.2],
  [-14, -9, 1.1],
  [13, -8, 1.3],
  [-13, 0, 1.2],
  [14, 1, 1],
  [-12, 8, 1.3],
  [12, 9, 1.1],
  [-18, -14, 1.6],
  [18, -13, 1.5],
];
/** [x, z, width, height] of the drifts heaped along the court. */
const DRIFTS: readonly [number, number, number, number][] = [
  [-5, -7, 2.4, 0.5],
  [5.5, -3, 3, 0.6],
  [-5.5, 3, 2.6, 0.45],
  [6, 6, 2, 0.4],
  [-3, -12, 3.4, 0.7],
  [4, -11, 2.6, 0.5],
];
/** A forest edge in the distance, between the firs and the mountains: [x, z, radius]. */
const FOREST: readonly [number, number, number][] = [
  [-30, -30, 4],
  [-21, -31, 4.6],
  [-12, -30, 4],
  [-3, -32, 4.4],
  [7, -30, 4],
  [16, -31, 4.6],
  [26, -30, 4.2],
];

export function Snowfield() {
  return (
    <>
      {MOUNTAINS.map(([x, z, r, h, sides, rock]) => (
        <group key={`${x},${z}`} position={[x, 0, z]} rotation-y={x}>
          <mesh position-y={h / 2}>
            <coneGeometry args={[r, h, sides]} />
            <meshStandardMaterial color={rock} flatShading />
          </mesh>
          {/* The cap shares the peak and slopes of the mountain, sitting just proud of it. */}
          <mesh position-y={h - (h * SNOWLINE) / 2 + 0.05}>
            <coneGeometry args={[r * SNOWLINE * 1.02, h * SNOWLINE, sides]} />
            <meshStandardMaterial color={SNOW} flatShading />
          </mesh>
        </group>
      ))}
      {FOREST.map(([x, z, r]) => (
        <mesh key={`${x},${z}`} position={[x, r * 0.9, z]}>
          <coneGeometry args={[r, r * 2.4, 7]} />
          <meshStandardMaterial color="#3b5a4c" flatShading />
        </mesh>
      ))}
      {FIRS.map(([x, z, s]) => (
        <group key={`${x},${z}`} position={[x, 0, z]} scale={s}>
          <mesh position-y={0.4}>
            <cylinderGeometry args={[0.15, 0.2, 0.8, 8]} />
            <meshStandardMaterial color="#5b3f2a" />
          </mesh>
          {[0, 1, 2].map((k) => (
            <group key={k} position-y={1.2 + k * 0.85}>
              <mesh>
                <coneGeometry args={[1.3 - k * 0.32, 1.4, 10]} />
                <meshStandardMaterial color="#24503c" />
              </mesh>
              {/* Snow lying on each tier. */}
              <mesh position-y={0.28}>
                <coneGeometry args={[(1.3 - k * 0.32) * 0.6, 0.85, 10]} />
                <meshStandardMaterial color={SNOW} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {DRIFTS.map(([x, z, w, h]) => (
        <mesh key={`${x},${z}`} position={[x, 0, z]} scale={[w, h, w * 0.6]}>
          <sphereGeometry args={[1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={SNOW} />
        </mesh>
      ))}
      <Snowman x={COURT.width / 2 + 2.4} z={-5} />
      <Kamakura x={-8.5} z={-10} />
      <Sled x={-(COURT.width / 2 + 2.2)} z={-2.5} />
      <Woodpile x={8.5} z={-9.5} />
      <SkiJump />
      <Cabin x={11.2} z={-13.6} />
      <SkiRack x={-6.8} z={-4.2} />
      <FlagPole x={7.4} z={-12.6} />
      {/* Lanterns on posts marking the way across the snow, either side of the far end. */}
      {[-1, 1].map((side) => (
        <LanternPost key={side} x={side * 5.9} z={-9.6} />
      ))}
    </>
  );
}

function Snowman({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={-0.6}>
      <mesh position-y={0.4}>
        <sphereGeometry args={[0.45, 16, 12]} />
        <meshStandardMaterial color={SNOW} />
      </mesh>
      <mesh position-y={1.05}>
        <sphereGeometry args={[0.3, 16, 12]} />
        <meshStandardMaterial color={SNOW} />
      </mesh>
      <mesh position={[0, 1.08, 0.3]} rotation-x={Math.PI / 2}>
        <coneGeometry args={[0.05, 0.22, 8]} />
        <meshStandardMaterial color="#e07a2b" />
      </mesh>
      {[-0.1, 0.1].map((ex) => (
        <mesh key={ex} position={[ex, 1.16, 0.26]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <meshStandardMaterial color="#222" />
        </mesh>
      ))}
      {/* A bucket for a hat. */}
      <mesh position-y={1.42} rotation-z={0.15}>
        <cylinderGeometry args={[0.17, 0.21, 0.26, 12]} />
        <meshStandardMaterial color="#b0352c" />
      </mesh>
    </group>
  );
}

const KAMAKURA_DOOR = { z: 1.15, r: 0.5, length: 0.6 } as const;

/** A snow hut (kamakura): a dome with a dark doorway and a warm light inside, facing the court. */
function Kamakura({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={0.7}>
      <mesh scale={[1.3, 1.05, 1.3]}>
        <sphereGeometry args={[1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={SNOW} />
      </mesh>
      {/* The entrance: a short arched tunnel out of the dome, dark inside. */}
      <mesh position-z={KAMAKURA_DOOR.z} rotation-x={Math.PI / 2}>
        <cylinderGeometry
          args={[KAMAKURA_DOOR.r, KAMAKURA_DOOR.r, KAMAKURA_DOOR.length, 12, 1, false, Math.PI / 2, Math.PI]}
        />
        <meshStandardMaterial color={SNOW} />
      </mesh>
      <mesh position-z={KAMAKURA_DOOR.z + KAMAKURA_DOOR.length / 2 + 0.005}>
        <circleGeometry args={[KAMAKURA_DOOR.r * 0.78, 12, 0, Math.PI]} />
        <meshBasicMaterial color="#4a3a2a" />
      </mesh>
      <mesh position={[0, 0.14, KAMAKURA_DOOR.z + KAMAKURA_DOOR.length / 2 + 0.01]}>
        <circleGeometry args={[0.09, 10]} />
        <meshBasicMaterial color="#ffb347" />
      </mesh>
    </group>
  );
}

/** A wooden sled with curled-up runners. */
function Sled({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={0.4}>
      {[-0.22, 0.22].map((side) => (
        <group key={side} position-x={side}>
          <mesh position-y={0.04}>
            <boxGeometry args={[0.04, 0.04, 1.1]} />
            <meshStandardMaterial color="#8c2f24" />
          </mesh>
          <mesh position={[0, 0.12, -0.58]} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.1, 0.02, 4, 8, Math.PI]} />
            <meshStandardMaterial color="#8c2f24" />
          </mesh>
          {[-0.3, 0.3].map((sz) => (
            <mesh key={sz} position={[0, 0.13, sz]}>
              <boxGeometry args={[0.04, 0.16, 0.04]} />
              <meshStandardMaterial color="#8c2f24" />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position-y={0.23}>
        <boxGeometry args={[0.56, 0.04, 0.9]} />
        <meshStandardMaterial color="#b98a55" />
      </mesh>
    </group>
  );
}

/** Split logs stacked under a little roof, with snow on top. */
function Woodpile({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={-0.5}>
      {[0, 1, 2].flatMap((row) =>
        Array.from({ length: 4 - row }, (_, i) => (
          <mesh
            key={`${row},${i}`}
            position={[(i - (3 - row) / 2) * 0.26, 0.12 + row * 0.22, 0]}
            rotation-x={Math.PI / 2}
          >
            <cylinderGeometry args={[0.12, 0.12, 0.9, 7]} />
            <meshStandardMaterial color={(row + i) % 2 ? '#8b6440' : '#a0754b'} />
          </mesh>
        )),
      )}
      <mesh position-y={0.82} rotation-z={Math.PI / 2} scale={[1, 1.4, 0.75]}>
        <cylinderGeometry args={[0.3, 0.3, 1.2, 3]} />
        <meshStandardMaterial color={SNOW} flatShading />
      </mesh>
      {/* A chopping block with its axe. */}
      <mesh position={[0.9, 0.2, 0.3]}>
        <cylinderGeometry args={[0.22, 0.24, 0.4, 9]} />
        <meshStandardMaterial color="#8b6440" />
      </mesh>
      <mesh position={[0.9, 0.55, 0.3]} rotation-z={0.5}>
        <cylinderGeometry args={[0.02, 0.025, 0.6, 6]} />
        <meshStandardMaterial color="#6b4a2f" />
      </mesh>
      <mesh position={[0.9, 0.41, 0.3]}>
        <boxGeometry args={[0.16, 0.05, 0.03]} />
        <meshStandardMaterial color="#555b61" />
      </mesh>
    </group>
  );
}

/**
 * Lillehammer's ski jump on the hillside far behind the forest: a tower, the steep inrun, and the
 * landing slope sweeping down, kept pale so it sits in the haze.
 */
function SkiJump() {
  return (
    <group position={[-25, 0, -40]} rotation-y={0.35}>
      {/* The tower the jumpers climb. */}
      <mesh position={[0, 7, 0]}>
        <boxGeometry args={[2.2, 14, 2.2]} />
        <meshStandardMaterial color="#8d99a6" />
      </mesh>
      <mesh position={[0, 14.4, 0]}>
        <boxGeometry args={[3, 0.8, 3]} />
        <meshStandardMaterial color="#7c8896" />
      </mesh>
      {/* The inrun: a steep chute from the tower top, flattening at the take-off. */}
      <mesh position={[4.6, 10.6, 0]} rotation-z={-0.62}>
        <boxGeometry args={[11, 0.5, 1.6]} />
        <meshStandardMaterial color="#c8d2dc" />
      </mesh>
      {/* The landing slope, a broad white wedge running down to the outrun. */}
      <mesh position={[13.5, 3.4, 0]} rotation-z={-0.42}>
        <boxGeometry args={[15, 0.6, 5]} />
        <meshStandardMaterial color="#e6edf3" />
      </mesh>
      {/* Floodlight masts either side of the slope. */}
      {[-3.4, 3.4].map((side) => (
        <group key={side} position={[11, 0, side]}>
          <mesh position-y={4}>
            <cylinderGeometry args={[0.12, 0.16, 8, 6]} />
            <meshStandardMaterial color="#6d7885" />
          </mesh>
          <mesh position-y={8.2}>
            <boxGeometry args={[0.5, 0.7, 1.4]} />
            <meshStandardMaterial color="#5d6874" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** A log cabin with a snow-laden roof, lit windows, and smoke curling from the chimney. */
function Cabin({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={-0.4}>
      <mesh position-y={1}>
        <boxGeometry args={[3.4, 2, 2.6]} />
        <meshStandardMaterial color="#7a5638" />
      </mesh>
      {/* Log ends and courses picked out on the front wall. */}
      {[0.35, 0.8, 1.25, 1.7].map((y) => (
        <mesh key={y} position={[0, y, 1.31]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.07, 0.07, 3.4, 6]} />
          <meshStandardMaterial color="#8a6544" />
        </mesh>
      ))}
      {/* The roof: two slabs meeting at the ridge, snow lying thick on each. */}
      <mesh position-y={2.3}>
        <boxGeometry args={[3.4, 0.7, 2.2]} />
        <meshStandardMaterial color="#6b4c32" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[0, 2.62, side * 0.68]} rotation-x={side * 0.62}>
            <boxGeometry args={[3.9, 0.12, 1.75]} />
            <meshStandardMaterial color="#5d4630" />
          </mesh>
          <mesh position={[0, 2.74, side * 0.6]} rotation-x={side * 0.62}>
            <boxGeometry args={[3.95, 0.1, 1.45]} />
            <meshStandardMaterial color={SNOW} />
          </mesh>
        </group>
      ))}
      {/* Door and two warm windows on the front. */}
      <mesh position={[-0.9, 0.75, 1.32]}>
        <boxGeometry args={[0.7, 1.5, 0.06]} />
        <meshStandardMaterial color="#4e3826" />
      </mesh>
      {[0.35, 1.25].map((wx) => (
        <group key={wx} position={[wx, 1.25, 1.32]}>
          <mesh>
            <boxGeometry args={[0.62, 0.62, 0.06]} />
            <meshStandardMaterial color="#e8e0cc" />
          </mesh>
          <mesh position-z={0.04}>
            <planeGeometry args={[0.48, 0.48]} />
            <meshBasicMaterial color="#ffc46b" />
          </mesh>
          <mesh position-z={0.05}>
            <boxGeometry args={[0.05, 0.48, 0.01]} />
            <meshStandardMaterial color="#e8e0cc" />
          </mesh>
        </group>
      ))}
      {/* Chimney, with a few puffs of smoke frozen above it. */}
      <mesh position={[1.1, 3.3, -0.4]}>
        <boxGeometry args={[0.45, 1.1, 0.45]} />
        <meshStandardMaterial color="#8a7f76" />
      </mesh>
      {(
        [
          [1.1, 4.05, -0.4, 0.22],
          [1.35, 4.4, -0.45, 0.3],
          [1.7, 4.8, -0.5, 0.42],
        ] as const
      ).map(([sx, sy, sz, r]) => (
        <mesh key={sy} position={[sx, sy, sz]} scale={[1.25, 0.75, 1]}>
          <sphereGeometry args={[r, 8, 6]} />
          <meshStandardMaterial color="#eef2f5" />
        </mesh>
      ))}
    </group>
  );
}

/** Skis and poles racked by the court, tips up, in muted winter colours. */
function SkiRack({ x, z }: { x: number; z: number }) {
  const skis: readonly [number, string][] = [
    [-0.55, '#a83a32'],
    [-0.18, '#3a5a8a'],
    [0.2, '#c8a03a'],
    [0.58, '#3f6f4f'],
  ];
  return (
    <group position={[x, 0, z]} rotation-y={0.45}>
      {[-0.85, 0.85].map((px) => (
        <mesh key={px} position={[px, 0.55, 0]}>
          <boxGeometry args={[0.07, 1.1, 0.07]} />
          <meshStandardMaterial color="#6b4a2f" />
        </mesh>
      ))}
      <mesh position-y={1.02}>
        <boxGeometry args={[1.85, 0.06, 0.06]} />
        <meshStandardMaterial color="#6b4a2f" />
      </mesh>
      {/* Each pair leans on the rail, tips curving up at the top. */}
      {skis.map(([sx, color]) =>
        [-0.07, 0.07].map((off) => (
          <group key={`${sx},${off}`} position={[sx + off, 0, 0.16]} rotation-x={-0.22}>
            <mesh position-y={0.78}>
              <boxGeometry args={[0.09, 1.6, 0.025]} />
              <meshStandardMaterial color={color} />
            </mesh>
            <mesh position={[0, 1.62, 0.05]} rotation-x={0.7}>
              <boxGeometry args={[0.09, 0.16, 0.025]} />
              <meshStandardMaterial color={color} />
            </mesh>
          </group>
        )),
      )}
      {/* Poles stuck in the snow beside the rack. */}
      {[1.05, 1.2].map((px) => (
        <mesh key={px} position={[px, 0.55, 0.1]} rotation-z={0.12}>
          <cylinderGeometry args={[0.014, 0.014, 1.15, 5]} />
          <meshStandardMaterial color="#555b61" />
        </mesh>
      ))}
    </group>
  );
}

/** A Norwegian flag on a pole, red field with its blue-and-white cross. */
function FlagPole({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={1.6}>
        <cylinderGeometry args={[0.03, 0.045, 3.2, 7]} />
        <meshStandardMaterial color="#e8e4da" />
      </mesh>
      <group position={[0.5, 2.85, 0]} rotation-y={0.25}>
        <mesh>
          <boxGeometry args={[0.95, 0.62, 0.02]} />
          <meshStandardMaterial color="#a83a42" />
        </mesh>
        {/* White cross first, then the narrower blue one over it. */}
        <mesh position-x={-0.16}>
          <boxGeometry args={[0.2, 0.62, 0.03]} />
          <meshStandardMaterial color="#f2f0ea" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.95, 0.2, 0.03]} />
          <meshStandardMaterial color="#f2f0ea" />
        </mesh>
        <mesh position-x={-0.16}>
          <boxGeometry args={[0.11, 0.62, 0.04]} />
          <meshStandardMaterial color="#2e4a7a" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.95, 0.11, 0.04]} />
          <meshStandardMaterial color="#2e4a7a" />
        </mesh>
      </group>
    </group>
  );
}

/** A lantern hanging from a bent post, lit against the snow. */
function LanternPost({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={x > 0 ? Math.PI : 0}>
      <mesh position-y={0.85}>
        <cylinderGeometry args={[0.04, 0.055, 1.7, 7]} />
        <meshStandardMaterial color="#4a3a2c" />
      </mesh>
      <mesh position={[0.22, 1.72, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.03, 0.03, 0.5, 6]} />
        <meshStandardMaterial color="#4a3a2c" />
      </mesh>
      <mesh position={[0.42, 1.48, 0]}>
        <boxGeometry args={[0.2, 0.28, 0.2]} />
        <meshStandardMaterial color="#3a3a3a" />
      </mesh>
      <mesh position={[0.42, 1.48, 0]}>
        <boxGeometry args={[0.15, 0.2, 0.15]} />
        <meshBasicMaterial color="#ffd27a" />
      </mesh>
      <mesh position={[0.42, 1.68, 0]}>
        <coneGeometry args={[0.18, 0.14, 4]} />
        <meshStandardMaterial color={SNOW} flatShading />
      </mesh>
    </group>
  );
}
