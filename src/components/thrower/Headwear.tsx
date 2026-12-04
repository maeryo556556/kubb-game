import { Character } from '../../game/characters';
import { HEAD } from './rig';

/** What sits on (or is) the head, centred on the head. */
export function Headwear({ character }: { character: Character }) {
  const { headwear, trim } = character.colors;
  const r = HEAD.radius;
  switch (character.headwear) {
    case 'horns':
      return (
        <>
          <mesh position-y={r * 0.15}>
            <sphereGeometry args={[r * 1.06, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={headwear} metalness={0.4} roughness={0.5} />
          </mesh>
          <mesh position-y={r * 0.2}>
            <cylinderGeometry args={[r * 1.08, r * 1.08, r * 0.16, 20]} />
            <meshStandardMaterial color="#8a6a3a" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position-y={r * 0.6}>
            <boxGeometry args={[r * 0.16, r * 0.1, r * 2.18]} />
            <meshStandardMaterial color="#8a6a3a" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, -r * 0.05, -r * 1.02]}>
            <boxGeometry args={[r * 0.14, r * 0.5, r * 0.08]} />
            <meshStandardMaterial color={headwear} metalness={0.4} roughness={0.5} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * r * 1.15, r * 0.55, 0]} rotation-z={-side * 0.9}>
              <coneGeometry args={[r * 0.22, r * 0.9, 10]} />
              <meshStandardMaterial color={trim} />
            </mesh>
          ))}
        </>
      );
    case 'beanie':
      return (
        <>
          <mesh position-y={r * 0.1}>
            <sphereGeometry args={[r * 1.08, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 0.1}>
            <cylinderGeometry args={[r * 1.1, r * 1.1, r * 0.3, 18]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 0.62}>
            <cylinderGeometry args={[r * 0.92, r * 0.98, r * 0.12, 18]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          <mesh position-y={r * 1.25}>
            <icosahedronGeometry args={[r * 0.3, 1]} />
            <meshStandardMaterial color={trim} flatShading />
          </mesh>
        </>
      );
    case 'antenna':
      return (
        <>
          <mesh position-y={r * 1.25}>
            <cylinderGeometry args={[r * 0.06, r * 0.06, r * 0.7, 6]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 1.65}>
            <sphereGeometry args={[r * 0.18, 10, 8]} />
            <meshBasicMaterial color={trim} />
          </mesh>
        </>
      );
    case 'straw':
      return (
        <>
          <mesh position-y={r * 0.55}>
            <cylinderGeometry args={[r * 2.1, r * 2.1, r * 0.08, 24]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 0.85}>
            <cylinderGeometry args={[r * 0.85, r * 0.95, r * 0.6, 18]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 0.68}>
            <cylinderGeometry args={[r * 0.97, r * 0.97, r * 0.16, 18]} />
            <meshStandardMaterial color={trim} />
          </mesh>
        </>
      );
    case 'witch':
      return (
        <group rotation-z={0.12}>
          <mesh position-y={r * 0.5}>
            <cylinderGeometry args={[r * 2.1, r * 2.2, r * 0.07, 28]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 0.62}>
            <cylinderGeometry args={[r * 0.98, r * 1.0, r * 0.2, 20]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          <mesh position={[0, r * 0.62, -r * 1.0]}>
            <boxGeometry args={[r * 0.32, r * 0.26, r * 0.06]} />
            <meshStandardMaterial color="#c9a227" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, r * 0.62, -r * 1.03]}>
            <boxGeometry args={[r * 0.18, r * 0.12, r * 0.04]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          {/* The crown rises in three pieces, each leaning further back, so the tip flops over. */}
          <group position-y={r * 0.6}>
            <mesh position-y={r * 0.42}>
              <cylinderGeometry args={[r * 0.68, r * 0.95, r * 0.85, 20]} />
              <meshStandardMaterial color={headwear} />
            </mesh>
            <group position-y={r * 0.85} rotation-x={0.4}>
              <mesh position-y={r * 0.32}>
                <cylinderGeometry args={[r * 0.4, r * 0.68, r * 0.65, 18]} />
                <meshStandardMaterial color={headwear} />
              </mesh>
              <group position-y={r * 0.65} rotation-x={0.7}>
                <mesh position-y={r * 0.3}>
                  <coneGeometry args={[r * 0.4, r * 0.6, 16]} />
                  <meshStandardMaterial color={headwear} />
                </mesh>
                <mesh position-y={r * 0.62}>
                  <octahedronGeometry args={[r * 0.14]} />
                  <meshStandardMaterial color={trim} emissive={trim} emissiveIntensity={0.4} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      );
    case 'chef':
      return (
        <>
          <mesh position-y={r * 1.05}>
            <cylinderGeometry args={[r * 0.95, r * 0.9, r * 1.2, 18]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 1.75} scale={[1, 0.7, 1]}>
            <sphereGeometry args={[r * 1.05, 18, 12]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.sin(a) * r * 0.65, r * 1.8, Math.cos(a) * r * 0.65]}>
                <sphereGeometry args={[r * 0.5, 12, 10]} />
                <meshStandardMaterial color={headwear} />
              </mesh>
            );
          })}
          <mesh position-y={r * 0.5}>
            <cylinderGeometry args={[r * 0.97, r * 0.97, r * 0.16, 18]} />
            <meshStandardMaterial color={trim} />
          </mesh>
        </>
      );
    case 'helmet':
      return (
        <>
          <mesh position-y={r * 0.05}>
            <sphereGeometry args={[r * 1.12, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={headwear} metalness={0.6} roughness={0.35} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * r * 0.95, -r * 0.3, 0]}>
              <boxGeometry args={[r * 0.18, r * 0.8, r * 1.2]} />
              <meshStandardMaterial color={headwear} metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, -r * 0.1, -r * 1.05]}>
            <boxGeometry args={[r * 0.14, r * 0.7, r * 0.1]} />
            <meshStandardMaterial color={headwear} metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, r * 1.25, r * 0.2]}>
            <boxGeometry args={[r * 0.18, r * 0.5, r * 1.3]} />
            <meshStandardMaterial color={trim} />
          </mesh>
        </>
      );
    case 'hood':
      return (
        <>
          <mesh position-y={r * 0.05}>
            <sphereGeometry args={[r * 1.06, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh>
            <sphereGeometry args={[r * 1.05, 18, 10, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 0.38}>
            <cylinderGeometry args={[r * 1.1, r * 1.1, r * 0.2, 18]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * r * 0.2, r * 0.05, r * 1.25]} rotation-x={0.5} rotation-z={side * 0.3}>
              <boxGeometry args={[r * 0.16, r * 0.7, r * 0.04]} />
              <meshStandardMaterial color={trim} />
            </mesh>
          ))}
        </>
      );
    case 'ears':
      return (
        <>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * r * 0.45, r * 1.45, 0]} rotation-z={-side * 0.15}>
              <mesh scale={[1, 3, 0.6]}>
                <sphereGeometry args={[r * 0.25, 12, 10]} />
                <meshStandardMaterial color={headwear} />
              </mesh>
              <mesh position-z={-r * 0.1} scale={[1, 3, 0.3]}>
                <sphereGeometry args={[r * 0.15, 10, 8]} />
                <meshStandardMaterial color={trim} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, -r * 0.15, -r * 0.98]}>
            <sphereGeometry args={[r * 0.1, 8, 6]} />
            <meshStandardMaterial color={trim} />
          </mesh>
        </>
      );
    case 'cap':
      return (
        <>
          <mesh position-y={r * 0.1}>
            <sphereGeometry args={[r * 1.07, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position={[0, r * 0.55, -r * 0.92]} rotation-x={0.5}>
            <torusGeometry args={[r * 0.18, r * 0.05, 6, 14]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          <mesh position={[0, r * 0.15, -r * 1.05]}>
            <boxGeometry args={[r * 1.4, r * 0.08, r * 0.9]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 1.17}>
            <sphereGeometry args={[r * 0.12, 8, 6]} />
            <meshStandardMaterial color={trim} />
          </mesh>
        </>
      );
  }
}
