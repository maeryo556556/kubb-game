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
