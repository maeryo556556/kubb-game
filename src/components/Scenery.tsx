import { COURT } from '../game/court';
import { LocationId } from '../game/stages';

/** What surrounds the court at each place. Pure decoration: none of it takes part in the physics. */
export function Scenery({ location }: { location: LocationId }) {
  return location === 'tachikawa' ? <Park /> : <Gotland />;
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
