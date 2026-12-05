import { DoubleSide } from 'three';

import { COURT } from '../../game/court';

const SHORE_Z = -14;
/** Bands of sea out from the shore, [depth from the shore, colour]: shallow and pale, then deep. */
const SEA_BANDS: readonly [number, string][] = [
  [5, '#6fb5c9'],
  [14, '#4a8fb5'],
  [72, '#2f6c97'],
];
const SEA_WIDTH = 170;
/** Wet sand the waves have just left, then the foam where they break, as [offset from the shore, width]. */
const WET_SAND = { width: 1.4, color: '#bfa775' } as const;
/** [x offset, length] of the patches of foam along the shore; they overlap into a broken line. */
const FOAM: readonly [number, number][] = [
  [-34, 22],
  [-14, 14],
  [-1, 9],
  [9, 16],
  [26, 20],
];
/** [x, z, height, width] of the raukar, Gotland's limestone sea stacks, along the shore. */
const RAUKAR: readonly [number, number, number, number][] = [
  [-12, -17, 4.5, 1.4],
  [-5, -19, 3, 1],
  [-2.5, -16.5, 2.2, 0.8],
  [3.5, -18, 5, 1.6],
  [8, -16, 2.8, 1],
  [14, -20, 3.6, 1.2],
];
/** [x, z, scale] of the limestone boulders scattered on the beach and in the shallows. */
const ROCKS: readonly [number, number, number][] = [
  [-9, -13, 0.7],
  [-8.2, -12.4, 0.4],
  [6, -12.8, 0.5],
  [11.5, -14.6, 0.9],
  [-15, -15, 0.8],
  [-6.6, -8, 0.45],
  [7.4, -7, 0.55],
];
/** [x, z, scale, colour] of the tufts of beach grass among the stones. */
const GRASS: readonly [number, number, number, string][] = [
  [-7.5, -7.5, 1, '#7b8f45'],
  [-8.4, -8.6, 0.8, '#9aa357'],
  [7, -6.2, 0.9, '#8b9a4c'],
  [8.3, -7.8, 1.1, '#7b8f45'],
  [-10, -11, 1, '#9aa357'],
  [10.4, -11.6, 0.8, '#8b9a4c'],
  [-6.8, 3.5, 0.9, '#8b9a4c'],
  [7.2, 4.2, 1, '#9aa357'],
];
/** A lighthouse on a rocky islet off to the right of the view. */
const LIGHTHOUSE = { x: 17, z: -30 } as const;

export function Gotland() {
  return (
    <>
      {SEA_BANDS.map(([depth, color], i) => {
        const from = i === 0 ? 0 : SEA_BANDS[i - 1][0];
        return (
          <mesh key={color} rotation-x={-Math.PI / 2} position={[0, -0.001, SHORE_Z - (from + depth) / 2]}>
            <planeGeometry args={[SEA_WIDTH, depth - from]} />
            <meshStandardMaterial color={color} />
          </mesh>
        );
      })}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.0015, SHORE_Z + WET_SAND.width / 2]}>
        <planeGeometry args={[SEA_WIDTH, WET_SAND.width]} />
        <meshStandardMaterial color={WET_SAND.color} />
      </mesh>
      {FOAM.map(([x, length], i) => (
        <mesh
          key={x}
          rotation-x={-Math.PI / 2}
          position={[x + length / 2, 0.002, SHORE_Z - 0.15 - (i % 2) * 0.25]}
          scale={[length / 2, 0.6, 1]}
        >
          <circleGeometry args={[1, 20]} />
          <meshStandardMaterial color="#f2f8f8" />
        </mesh>
      ))}
      {/* A second, fainter line of breakers further out. */}
      {FOAM.map(([x, length], i) => (
        <mesh
          key={`out${x}`}
          rotation-x={-Math.PI / 2}
          position={[x + length / 3 + 4, 0.001, SHORE_Z - 3.2 - (i % 3) * 0.5]}
          scale={[length / 3, 0.3, 1]}
        >
          <circleGeometry args={[1, 16]} />
          <meshStandardMaterial color="#cfe7ec" />
        </mesh>
      ))}
      {/* A low, distant island on the horizon, and a sail on the way to it. */}
      <mesh position={[-38, 0, -78]} scale={[22, 3, 6]}>
        <sphereGeometry args={[1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#6b8a6a" />
      </mesh>
      <Sailboat x={-10} z={-48} />
      <Lighthouse />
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
      {ROCKS.map(([x, z, s]) => (
        <mesh key={`${x},${z}`} position={[x, s * 0.2, z]} scale={[s * 1.4, s * 0.6, s]} rotation-y={x * 2}>
          <dodecahedronGeometry args={[0.6, 0]} />
          <meshStandardMaterial color={s > 0.6 ? '#aaa598' : '#c2bdb0'} flatShading />
        </mesh>
      ))}
      {GRASS.map(([x, z, s, color]) => (
        <GrassTuft key={`${x},${z}`} x={x} z={z} scale={s} color={color} />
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

/** A clump of thin, leaning blades of beach grass. */
function GrassTuft({ x, z, scale, color }: { x: number; z: number; scale: number; color: string }) {
  return (
    <group position={[x, 0, z]} scale={scale} rotation-y={x}>
      {(
        [
          [0, 0, 0],
          [0.12, 0.05, 0.35],
          [-0.1, -0.06, -0.3],
          [0.03, 0.12, 0.2],
          [-0.05, -0.12, -0.15],
        ] as const
      ).map(([bx, bz, lean]) => (
        <mesh key={`${bx},${bz}`} position={[bx, 0.25, bz]} rotation={[bz * 2, 0, lean]}>
          <coneGeometry args={[0.05, 0.5, 4]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** A white tower banded in red, with its lamp room lit, standing on a rocky islet. */
function Lighthouse() {
  return (
    <group position={[LIGHTHOUSE.x, 0, LIGHTHOUSE.z]}>
      <mesh position-y={0.4} scale={[3, 1, 2.4]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#9f9a8e" flatShading />
      </mesh>
      <mesh position-y={4}>
        <cylinderGeometry args={[0.65, 0.95, 6.4, 12]} />
        <meshStandardMaterial color="#f4f1ea" />
      </mesh>
      <mesh position-y={4.6}>
        <cylinderGeometry args={[0.73, 0.79, 1, 12]} />
        <meshStandardMaterial color="#c0392b" />
      </mesh>
      {/* Gallery, lamp room and roof. */}
      <mesh position-y={7.25}>
        <cylinderGeometry args={[0.95, 0.95, 0.12, 12]} />
        <meshStandardMaterial color="#3a3a3a" />
      </mesh>
      <mesh position-y={7.7}>
        <cylinderGeometry args={[0.5, 0.5, 0.8, 10]} />
        <meshBasicMaterial color="#ffe9a3" />
      </mesh>
      <mesh position-y={8.35}>
        <coneGeometry args={[0.7, 0.6, 10]} />
        <meshStandardMaterial color="#c0392b" />
      </mesh>
    </group>
  );
}

function Sailboat({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={0.5}>
      <mesh position-y={0.15} scale={[1.6, 0.35, 0.5]}>
        <sphereGeometry args={[1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#7a4a2a" side={DoubleSide} />
      </mesh>
      <mesh position={[0.2, 1.7, 0]} rotation-y={Math.PI / 2}>
        <coneGeometry args={[0.9, 2.8, 3]} />
        <meshStandardMaterial color="#fbfbf7" flatShading />
      </mesh>
    </group>
  );
}
