import { COURT } from '../game/court';
import { StageId } from '../game/stages';

/** What surrounds the court at each place. Pure decoration: none of it takes part in the physics. */
export function Scenery({ stage }: { stage: StageId }) {
  const Place = PLACES[stage];
  return <Place />;
}

/** [x, z, scale] of the trees around the park's open lawn. */
const TREES: readonly [number, number, number][] = [
  [-9, -14, 1.2],
  [-5, -17, 1],
  [0, -19, 1.3],
  [5, -16, 1.1],
  [10, -13, 1.2],
  [-12, -7, 1],
  [12, -6, 1.1],
  [-13, 1, 1.3],
  [13, 2, 1],
  [-11, 9, 1.1],
  [11, 10, 1.2],
  [-16, -12, 1.4],
  [16, -11, 1.3],
];

function Park() {
  return (
    <>
      {TREES.map(([x, z, s]) => (
        <group key={`${x},${z}`} position={[x, 0, z]} scale={s}>
          <mesh position-y={0.9}>
            <cylinderGeometry args={[0.18, 0.25, 1.8, 8]} />
            <meshStandardMaterial color="#6b4a2f" />
          </mesh>
          <mesh position-y={2.6}>
            <sphereGeometry args={[1.3, 12, 10]} />
            <meshStandardMaterial color="#2f6b2a" />
          </mesh>
          <mesh position={[0.5, 3.3, 0.2]}>
            <sphereGeometry args={[0.8, 10, 8]} />
            <meshStandardMaterial color="#3b7d33" />
          </mesh>
        </group>
      ))}
      {/* Benches beside the lawn. */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (COURT.width / 2 + 2.5), 0, -1]} rotation-y={(side * Math.PI) / 2}>
          <mesh position-y={0.45}>
            <boxGeometry args={[1.6, 0.08, 0.45]} />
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
    </>
  );
}

const SHORE_Z = -14;
const SEA_DEPTH = 80;
/** [x, z, height, width] of the raukar, Gotland's limestone sea stacks, along the shore. */
const RAUKAR: readonly [number, number, number, number][] = [
  [-12, -17, 4.5, 1.4],
  [-5, -19, 3, 1],
  [-2.5, -16.5, 2.2, 0.8],
  [3.5, -18, 5, 1.6],
  [8, -16, 2.8, 1],
  [14, -20, 3.6, 1.2],
];

function Gotland() {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.001, SHORE_Z - SEA_DEPTH / 2]}>
        <planeGeometry args={[160, SEA_DEPTH]} />
        <meshStandardMaterial color="#3d7fa8" />
      </mesh>
      {RAUKAR.map(([x, z, h, w]) => (
        <group key={`${x},${z}`} position={[x, 0, z]}>
          <mesh position-y={h * 0.3}>
            <boxGeometry args={[w * 1.3, h * 0.6, w * 1.1]} />
            <meshStandardMaterial color="#b9b4a8" />
          </mesh>
          <mesh position={[w * 0.1, h * 0.75, 0]} rotation-y={0.4}>
            <boxGeometry args={[w * 0.8, h * 0.5, w * 0.7]} />
            <meshStandardMaterial color="#a8a397" />
          </mesh>
          <mesh position={[-w * 0.05, h * 1.05, w * 0.05]} rotation-y={-0.3}>
            <boxGeometry args={[w, h * 0.15, w * 0.9]} />
            <meshStandardMaterial color="#c4bfb3" />
          </mesh>
        </group>
      ))}
      {/* A low dry-stone wall, as around Gotland's fields. */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (COURT.width / 2 + 4), 0.3, -2]}>
          <boxGeometry args={[0.5, 0.6, 14]} />
          <meshStandardMaterial color="#9d9789" />
        </mesh>
      ))}
    </>
  );
}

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
const SNOW = '#f7fafd';

function Snowfield() {
  return (
    <>
      {/* Snowy mountains on the horizon. */}
      {[-30, -8, 16, 36].map((x, i) => (
        <group key={x} position={[x, 0, -42 - (i % 2) * 6]}>
          <mesh position-y={7 + (i % 2) * 3}>
            <coneGeometry args={[13, 14 + (i % 2) * 6, 6]} />
            <meshStandardMaterial color="#8394a8" flatShading />
          </mesh>
          <mesh position-y={12.5 + (i % 2) * 5.5}>
            <coneGeometry args={[5.2, 5 + (i % 2) * 2, 6]} />
            <meshStandardMaterial color={SNOW} flatShading />
          </mesh>
        </group>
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

/** [x, z, scale, colour] of the maples, turned red and gold. */
const MAPLES: readonly [number, number, number, string][] = [
  [-9, -14, 1.2, '#c8321e'],
  [-3, -17, 1, '#e0782a'],
  [9, -13, 1.3, '#d24124'],
  [12, -4, 1.1, '#e9a43a'],
  [-12, -5, 1.2, '#b82a1f'],
  [-11, 7, 1, '#e0782a'],
  [12, 8, 1.2, '#c8321e'],
];
/** [x, z, scale] of the garden stones. */
const STONES: readonly [number, number, number][] = [
  [-4.6, -6, 0.7],
  [-5.2, -5.2, 0.4],
  [5, 2, 0.6],
  [5.6, 2.7, 0.35],
  [-4.8, 5, 0.5],
  [2, -12, 0.9],
  [3, -11.4, 0.5],
];
const POND = { x: 6, z: -10, rx: 3.2, rz: 2 };
const STONE = '#8f8c86';

function Garden() {
  return (
    <>
      {/* The garden's clay wall with its tiled coping. */}
      <mesh position={[0, 0.9, -19]}>
        <boxGeometry args={[40, 1.8, 0.4]} />
        <meshStandardMaterial color="#d9c7a3" />
      </mesh>
      <mesh position={[0, 1.88, -19]}>
        <boxGeometry args={[40.4, 0.18, 0.8]} />
        <meshStandardMaterial color="#4b4f57" />
      </mesh>
      {MAPLES.map(([x, z, s, leaves]) => (
        <group key={`${x},${z}`} position={[x, 0, z]} scale={s}>
          <mesh position-y={0.8} rotation-z={0.12}>
            <cylinderGeometry args={[0.12, 0.2, 1.6, 8]} />
            <meshStandardMaterial color="#4a3324" />
          </mesh>
          {[
            [0, 2.1, 0, 1.2],
            [0.8, 1.8, 0.3, 0.8],
            [-0.7, 1.9, -0.2, 0.85],
            [0.1, 2.7, 0.2, 0.75],
          ].map(([lx, ly, lz, r]) => (
            <mesh key={`${lx},${ly}`} position={[lx, ly, lz]} scale={[1, 0.7, 1]}>
              <sphereGeometry args={[r, 12, 10]} />
              <meshStandardMaterial color={leaves} />
            </mesh>
          ))}
        </group>
      ))}
      {STONES.map(([x, z, s]) => (
        <mesh key={`${x},${z}`} position={[x, s * 0.25, z]} scale={[s * 1.3, s * 0.7, s]} rotation-y={x}>
          <dodecahedronGeometry args={[0.6, 0]} />
          <meshStandardMaterial color={STONE} flatShading />
        </mesh>
      ))}
      <mesh rotation-x={-Math.PI / 2} position={[POND.x, 0.005, POND.z]} scale={[POND.rx, POND.rz, 1]}>
        <circleGeometry args={[1, 32]} />
        <meshStandardMaterial color="#3c6f78" />
      </mesh>
      <Lantern x={-COURT.width / 2 - 2.4} z={-3} />
      <Lantern x={COURT.width / 2 + 2.6} z={-8} />
      <Lantern x={POND.x - POND.rx - 0.8} z={POND.z + 0.6} />
    </>
  );
}

/** A stone lantern (tōrō): base, post, firebox with a light, roof and finial. */
function Lantern({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.1}>
        <cylinderGeometry args={[0.32, 0.36, 0.2, 6]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position-y={0.55}>
        <cylinderGeometry args={[0.11, 0.13, 0.7, 8]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      <mesh position-y={0.95}>
        <cylinderGeometry args={[0.3, 0.22, 0.12, 6]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position-y={1.17}>
        <boxGeometry args={[0.32, 0.32, 0.32]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      <mesh position={[0, 1.17, 0.161]}>
        <planeGeometry args={[0.16, 0.18]} />
        <meshBasicMaterial color="#ffd27a" />
      </mesh>
      <mesh position-y={1.45}>
        <coneGeometry args={[0.42, 0.26, 6]} />
        <meshStandardMaterial color="#7c7a75" flatShading />
      </mesh>
      <mesh position-y={1.64}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
    </group>
  );
}

const PLACES: Record<StageId, () => React.JSX.Element> = {
  tachikawa: Park,
  gotland: Gotland,
  snowfield: Snowfield,
  garden: Garden,
};
