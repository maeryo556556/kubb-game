import { ReactNode } from 'react';
import { DoubleSide } from 'three';

import { BodyShape, Character } from '../../game/characters';
import { ARM, HALF_WIDTH, LEG, TORSO, torsoDepth } from './rig';

const GOLD = '#d4a72c';
const WOOD = '#8a5a32';
const STEEL = '#b9c1c9';
const WAIST_Y = TORSO.bottom + 0.06;
const CHEST_Y = TORSO.bottom + TORSO.height * 0.62;

/** How much wider than deep each rounded torso is. */
const WIDTH_PER_DEPTH: Record<Exclude<BodyShape, 'block'>, number> = { barrel: 1 / 0.8, slim: 1, round: 1 / 0.85 };

/** A ring around the torso at height `y`, such as a belt. */
function Band({ character, y, color, height = 0.05 }: { character: Character; y: number; color: string; height?: number }) {
  const { body } = character;
  const depth = torsoDepth(body, y) + 0.008;
  return (
    <mesh position-y={y} scale={body === 'block' ? 1 : [WIDTH_PER_DEPTH[body], 1, 1]}>
      {body === 'block' ? (
        <boxGeometry args={[HALF_WIDTH.block * 2 + 0.016, height, depth * 2]} />
      ) : (
        <cylinderGeometry args={[depth, depth, height, 20]} />
      )}
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

/** A small part stuck on the front of the torso at (x, y). */
function OnChest({ character, x, y, children }: { character: Character; x: number; y: number; children: ReactNode }) {
  return <group position={[x, y, -torsoDepth(character.body, y) - 0.005]}>{children}</group>;
}

/** Something slung across the back, centred at height `y` and leaning by `lean` radians. */
function OnBack({ character, y, lean, children }: { character: Character; y: number; lean: number; children: ReactNode }) {
  return (
    <group position={[0, y, torsoDepth(character.body, y) + 0.04]} rotation-z={lean}>
      {children}
    </group>
  );
}

/** Clothes and gear on the torso and back that tell the characters apart. */
export function Outfit({ character }: { character: Character }) {
  const { body, legs, trim } = character.colors;
  switch (character.id) {
    case 'viking':
      return (
        <>
          <mesh position-y={TORSO.bottom + TORSO.height - 0.02} rotation-x={Math.PI / 2} scale={[1.15, 0.85, 1]}>
            <torusGeometry args={[0.16, 0.055, 8, 20]} />
            <meshStandardMaterial color="#b08a5a" roughness={1} />
          </mesh>
          <Band character={character} y={WAIST_Y + 0.04} color="#5a3d24" height={0.07} />
          <OnChest character={character} x={0} y={WAIST_Y + 0.04}>
            <mesh>
              <boxGeometry args={[0.07, 0.06, 0.02]} />
              <meshStandardMaterial color={GOLD} metalness={0.6} roughness={0.3} />
            </mesh>
          </OnChest>
          <OnBack character={character} y={CHEST_Y} lean={0}>
            <mesh rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.21, 0.21, 0.025, 24]} />
              <meshStandardMaterial color="#a0522d" />
            </mesh>
            <mesh position-z={0.015} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.21, 0.015, 6, 24]} />
              <meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position-z={0.02}>
              <sphereGeometry args={[0.05, 12, 8]} />
              <meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.35} />
            </mesh>
          </OnBack>
        </>
      );
    case 'lumberjack': {
      // Plaid: dark stripes across and down the shirt.
      const front = -torsoDepth('block', CHEST_Y) - 0.003;
      return (
        <>
          {[0.68, 0.84, 1.0].map((y) => (
            <mesh key={y} position={[0, y, front]}>
              <boxGeometry args={[HALF_WIDTH.block * 2, 0.035, 0.004]} />
              <meshStandardMaterial color="#6e1a14" />
            </mesh>
          ))}
          {[-0.12, 0, 0.12].map((x) => (
            <mesh key={x} position={[x, TORSO.bottom + TORSO.height / 2, front - 0.002]}>
              <boxGeometry args={[0.035, TORSO.height, 0.004]} />
              <meshStandardMaterial color="#6e1a14" />
            </mesh>
          ))}
          <Band character={character} y={WAIST_Y} color="#3b2a1c" />
          <OnBack character={character} y={CHEST_Y} lean={0.5}>
            <mesh>
              <cylinderGeometry args={[0.016, 0.018, 0.6, 8]} />
              <meshStandardMaterial color={WOOD} />
            </mesh>
            <mesh position={[0.05, 0.25, 0]}>
              <boxGeometry args={[0.12, 0.09, 0.02]} />
              <meshStandardMaterial color={STEEL} metalness={0.7} roughness={0.3} />
            </mesh>
          </OnBack>
        </>
      );
    }
    case 'robot':
      return (
        <>
          <OnChest character={character} x={0} y={CHEST_Y}>
            <mesh>
              <boxGeometry args={[0.24, 0.16, 0.02]} />
              <meshStandardMaterial color="#4a545e" metalness={0.4} />
            </mesh>
            {['#ff4d4d', '#ffd54a', '#5ad16b'].map((c, i) => (
              <mesh key={c} position={[(i - 1) * 0.065, 0.025, -0.012]}>
                <sphereGeometry args={[0.02, 8, 6]} />
                <meshBasicMaterial color={c} />
              </mesh>
            ))}
            <mesh position={[0, -0.04, -0.012]}>
              <boxGeometry args={[0.16, 0.025, 0.01]} />
              <meshBasicMaterial color="#8de3ff" />
            </mesh>
          </OnChest>
          {/* A neck, rivets at the corners and a vent on the back. */}
          <mesh position-y={TORSO.bottom + TORSO.height + 0.02}>
            <cylinderGeometry args={[0.06, 0.07, 0.06, 10]} />
            <meshStandardMaterial color={legs} metalness={0.6} />
          </mesh>
          {[-1, 1].flatMap((sx) =>
            [-1, 1].map((sy) => (
              <mesh key={`${sx}${sy}`} position={[sx * 0.17, CHEST_Y - 0.12 + sy * 0.16, -0.133]}>
                <sphereGeometry args={[0.014, 6, 4]} />
                <meshStandardMaterial color={STEEL} metalness={0.8} />
              </mesh>
            )),
          )}
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, CHEST_Y - i * 0.05, 0.133]}>
              <boxGeometry args={[0.2, 0.02, 0.01]} />
              <meshStandardMaterial color="#4a545e" />
            </mesh>
          ))}
        </>
      );
    case 'farmer': {
      // Dungarees: a bib and straps over the shirt, in the trousers' denim.
      const bibY = TORSO.bottom + 0.15;
      return (
        <>
          <Band character={character} y={TORSO.bottom + 0.05} color={legs} height={0.11} />
          <OnChest character={character} x={0} y={bibY}>
            <mesh>
              <boxGeometry args={[0.2, 0.2, 0.02]} />
              <meshStandardMaterial color={legs} />
            </mesh>
            <mesh position={[0, 0.02, -0.012]}>
              <boxGeometry args={[0.09, 0.06, 0.005]} />
              <meshStandardMaterial color="#2c46c9" />
            </mesh>
          </OnChest>
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh
                position={[side * 0.08, bibY + 0.2, -torsoDepth('slim', bibY + 0.2) - 0.006]}
                rotation-x={-0.06}
              >
                <boxGeometry args={[0.035, 0.24, 0.01]} />
                <meshStandardMaterial color={legs} />
              </mesh>
              <OnChest character={character} x={side * 0.08} y={bibY + 0.09}>
                <mesh position-z={-0.012}>
                  <sphereGeometry args={[0.014, 8, 6]} />
                  <meshStandardMaterial color={GOLD} metalness={0.6} />
                </mesh>
              </OnChest>
            </group>
          ))}
          <mesh position-y={TORSO.bottom + TORSO.height - 0.01} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.13, 0.03, 8, 18]} />
            <meshStandardMaterial color={trim} />
          </mesh>
        </>
      );
    }
    case 'witch':
      return (
        <>
          {/* A dress flaring out over the legs, with a gold hem. */}
          <mesh position-y={TORSO.bottom - 0.16}>
            <cylinderGeometry args={[0.13, 0.27, 0.36, 20]} />
            <meshStandardMaterial color={body} />
          </mesh>
          <mesh position-y={TORSO.bottom - 0.33}>
            <cylinderGeometry args={[0.272, 0.28, 0.03, 20]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          <Band character={character} y={TORSO.bottom + 0.1} color="#2a2140" height={0.05} />
          {/* A cape from the shoulders, and a star brooch to fasten it. */}
          <mesh position={[0, TORSO.bottom + TORSO.height * 0.35, 0.05]}>
            <cylinderGeometry args={[0.17, 0.27, TORSO.height * 1.3, 20, 1, true, Math.PI * 0.08, Math.PI * 0.84]} />
            <meshStandardMaterial color="#2a2140" side={DoubleSide} />
          </mesh>
          <OnChest character={character} x={0} y={TORSO.bottom + TORSO.height - 0.06}>
            <mesh>
              <octahedronGeometry args={[0.03]} />
              <meshStandardMaterial color={trim} emissive={trim} emissiveIntensity={0.3} />
            </mesh>
          </OnChest>
          {/*
            A broom on the back, short and high so that its bristles end at the waist: the aiming camera
            looks down from behind, and anything lower runs off the bottom of the screen.
          */}
          <OnBack character={character} y={CHEST_Y + 0.15} lean={-0.6}>
            <mesh position-z={0.03}>
              <cylinderGeometry args={[0.014, 0.014, 0.66, 8]} />
              <meshStandardMaterial color={WOOD} />
            </mesh>
            <mesh position={[0, -0.38, 0.03]}>
              <cylinderGeometry args={[0.025, 0.09, 0.2, 12]} />
              <meshStandardMaterial color="#d9b65a" roughness={1} />
            </mesh>
            <mesh position={[0, -0.29, 0.03]}>
              <cylinderGeometry args={[0.035, 0.035, 0.025, 10]} />
              <meshStandardMaterial color="#c0392b" />
            </mesh>
          </OnBack>
        </>
      );
    case 'chef': {
      // Double-breasted buttons and a red neckerchief.
      return (
        <>
          {[-1, 1].flatMap((side) =>
            [0, 1, 2].map((row) => (
              <OnChest key={`${side}${row}`} character={character} x={side * 0.06} y={TORSO.bottom + 0.15 + row * 0.1}>
                <mesh>
                  <sphereGeometry args={[0.016, 8, 6]} />
                  <meshStandardMaterial color="#cfcfc8" />
                </mesh>
              </OnChest>
            )),
          )}
          <mesh position-y={TORSO.bottom + TORSO.height - 0.01} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.15, 0.035, 8, 20]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          <OnChest character={character} x={0} y={TORSO.bottom + TORSO.height - 0.06}>
            <mesh rotation-x={Math.PI / 2} rotation-y={Math.PI / 4} scale={[1, 1, 0.25]}>
              <coneGeometry args={[0.06, 0.02, 4]} />
              <meshStandardMaterial color={trim} />
            </mesh>
          </OnChest>
          <Band character={character} y={WAIST_Y + 0.04} color="#e8e8e0" height={0.06} />
        </>
      );
    }
    case 'knight':
      return (
        <>
          {/* A red cross on the breastplate, a belt, and a shield on the back. */}
          <OnChest character={character} x={0} y={CHEST_Y}>
            <mesh>
              <boxGeometry args={[0.05, 0.22, 0.01]} />
              <meshStandardMaterial color={trim} />
            </mesh>
            <mesh position-y={0.03}>
              <boxGeometry args={[0.18, 0.05, 0.01]} />
              <meshStandardMaterial color={trim} />
            </mesh>
          </OnChest>
          <Band character={character} y={WAIST_Y + 0.03} color="#5a3d24" height={0.06} />
          <OnChest character={character} x={0} y={WAIST_Y + 0.03}>
            <mesh>
              <boxGeometry args={[0.06, 0.06, 0.02]} />
              <meshStandardMaterial color={GOLD} metalness={0.6} roughness={0.3} />
            </mesh>
          </OnChest>
          <mesh position-y={TORSO.bottom - 0.06}>
            <cylinderGeometry args={[0.2, 0.22, 0.12, 16]} />
            <meshStandardMaterial color={legs} metalness={0.5} roughness={0.4} />
          </mesh>
          <OnBack character={character} y={CHEST_Y - 0.03} lean={0}>
            <mesh>
              <boxGeometry args={[0.3, 0.32, 0.03]} />
              <meshStandardMaterial color={trim} />
            </mesh>
            <mesh position-y={-0.16} rotation-z={Math.PI / 4}>
              <boxGeometry args={[0.212, 0.212, 0.03]} />
              <meshStandardMaterial color={trim} />
            </mesh>
            <mesh position={[0, -0.03, 0.02]}>
              <boxGeometry args={[0.05, 0.36, 0.01]} />
              <meshStandardMaterial color={GOLD} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.04, 0.02]}>
              <boxGeometry args={[0.24, 0.05, 0.01]} />
              <meshStandardMaterial color={GOLD} metalness={0.5} />
            </mesh>
          </OnBack>
        </>
      );
    case 'ninja':
      return (
        <>
          <Band character={character} y={WAIST_Y + 0.03} color={trim} height={0.07} />
          {/* The sash's knot hangs at the side. */}
          <mesh position={[-0.13, WAIST_Y - 0.03, -0.06]} rotation-z={-0.2}>
            <boxGeometry args={[0.04, 0.12, 0.02]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          {/* Crossed lapels. */}
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 0.035, CHEST_Y + 0.04, -torsoDepth('slim', CHEST_Y + 0.04) - 0.004]}
              rotation-z={side * 0.55}
            >
              <boxGeometry args={[0.03, 0.26, 0.008]} />
              <meshStandardMaterial color="#44445a" />
            </mesh>
          ))}
          <OnBack character={character} y={CHEST_Y} lean={-0.7}>
            <mesh>
              <boxGeometry args={[0.035, 0.62, 0.025]} />
              <meshStandardMaterial color="#111116" />
            </mesh>
            <mesh position-y={0.32}>
              <cylinderGeometry args={[0.04, 0.04, 0.012, 12]} />
              <meshStandardMaterial color={GOLD} metalness={0.6} />
            </mesh>
            <mesh position-y={0.41}>
              <cylinderGeometry args={[0.017, 0.017, 0.17, 8]} />
              <meshStandardMaterial color={trim} />
            </mesh>
          </OnBack>
        </>
      );
    case 'rabbit':
      return (
        <>
          <OnChest character={character} x={0} y={TORSO.bottom + TORSO.height * 0.45}>
            <mesh scale={[1, 1.25, 0.35]}>
              <sphereGeometry args={[0.15, 16, 12]} />
              <meshStandardMaterial color="#fde3ea" />
            </mesh>
          </OnChest>
          <mesh position={[0, TORSO.bottom + 0.1, torsoDepth('round', TORSO.bottom + 0.1) + 0.02]}>
            <icosahedronGeometry args={[0.075, 1]} />
            <meshStandardMaterial color="#ffffff" flatShading />
          </mesh>
          <mesh position-y={TORSO.bottom + TORSO.height - 0.04} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.1, 0.022, 8, 18]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          <OnChest character={character} x={0} y={TORSO.bottom + TORSO.height - 0.06}>
            <mesh rotation-z={Math.PI / 2}>
              <coneGeometry args={[0.035, 0.08, 4]} />
              <meshStandardMaterial color={trim} />
            </mesh>
          </OnChest>
        </>
      );
    case 'slugger':
      return (
        <>
          {/* A buttoned jersey with blue piping down the front, a number and a belt. */}
          <mesh position={[0, CHEST_Y - 0.02, -torsoDepth('round', CHEST_Y - 0.02) - 0.002]}>
            <boxGeometry args={[0.02, 0.24, 0.01]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <OnChest key={i} character={character} x={0} y={CHEST_Y + 0.06 - i * 0.07}>
              <mesh position-z={-0.005}>
                <sphereGeometry args={[0.01, 6, 4]} />
                <meshStandardMaterial color="#e0e0e0" />
              </mesh>
            </OnChest>
          ))}
          <OnChest character={character} x={-0.1} y={CHEST_Y + 0.02}>
            {/* "1" on the chest. */}
            <mesh rotation-y={-0.4}>
              <boxGeometry args={[0.025, 0.1, 0.01]} />
              <meshStandardMaterial color={trim} />
            </mesh>
          </OnChest>
          <Band character={character} y={TORSO.bottom + 0.07} color={character.colors.shoes} height={0.05} />
          <mesh position-y={TORSO.bottom + TORSO.height - 0.02} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.11, 0.02, 8, 18]} />
            <meshStandardMaterial color={trim} />
          </mesh>
        </>
      );
  }
}

/** Gear on an arm, hanging from its shoulder pivot: -1 is the left arm, 1 the throwing arm. */
export function ArmGear({ character, side }: { character: Character; side: -1 | 1 }) {
  const { trim } = character.colors;
  const cuffY = -ARM.length * 0.8;
  switch (character.id) {
    case 'knight':
      return (
        <>
          <mesh position-y={0.02} scale={[1.2, 0.9, 1.2]}>
            <sphereGeometry args={[ARM.radius * 1.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position-y={cuffY}>
            <cylinderGeometry args={[ARM.radius * 1.15, ARM.radius * 1.3, ARM.length * 0.3, 10]} />
            <meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.35} />
          </mesh>
        </>
      );
    case 'viking':
      return (
        <mesh position-y={cuffY}>
          <cylinderGeometry args={[ARM.radius * 1.15, ARM.radius * 1.2, ARM.length * 0.3, 10]} />
          <meshStandardMaterial color="#5a3d24" />
        </mesh>
      );
    case 'robot':
      return (
        <mesh position-y={-ARM.length / 2} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[ARM.radius * 1.2, ARM.radius * 1.2, ARM.radius * 2.6, 10]} />
          <meshStandardMaterial color="#5d6873" metalness={0.7} roughness={0.3} />
        </mesh>
      );
    case 'chef':
    case 'witch':
      // Wide sleeve ends.
      return (
        <mesh position-y={cuffY}>
          <cylinderGeometry args={[ARM.radius * 1.05, ARM.radius * 1.5, ARM.length * 0.18, 12]} />
          <meshStandardMaterial color={character.id === 'witch' ? trim : '#ffffff'} />
        </mesh>
      );
    case 'slugger':
      // Blue piping round each short sleeve, and a glove on the free hand.
      return (
        <>
          <mesh position-y={-ARM.length * 0.35}>
            <cylinderGeometry args={[ARM.radius * 1.12, ARM.radius * 1.12, 0.025, 10]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          {side === -1 && (
            <mesh position={[0, -ARM.length - 0.01, -0.01]} scale={[0.75, 1.1, 1]}>
              <sphereGeometry args={[ARM.hand * 1.5, 12, 10]} />
              <meshStandardMaterial color="#8b4a1e" />
            </mesh>
          )}
        </>
      );
    case 'rabbit':
      // A carrot in the free hand.
      return side === -1 ? (
        <group position={[0, -ARM.length, -0.04]} rotation-x={-Math.PI / 2}>
          <mesh position-y={0.06} rotation-x={Math.PI}>
            <coneGeometry args={[0.03, 0.14, 10]} />
            <meshStandardMaterial color="#f07a1a" />
          </mesh>
          <mesh position-y={-0.03}>
            <coneGeometry args={[0.025, 0.07, 6]} />
            <meshStandardMaterial color="#4caf50" />
          </mesh>
        </group>
      ) : null;
    default:
      return null;
  }
}

/** Gear on a leg, centred on it, from the ground up. */
export function LegGear({ character }: { character: Character }) {
  const { trim } = character.colors;
  const ring = (y: number, color: string, h = 0.04, metal = 0) => (
    <mesh key={y} position-y={y}>
      <cylinderGeometry args={[LEG.radius * 1.04, LEG.radius * 1.04, h, 12]} />
      <meshStandardMaterial color={color} metalness={metal} />
    </mesh>
  );
  switch (character.id) {
    case 'witch':
      // Striped stockings.
      return <>{[0.08, 0.16, 0.24, 0.32].map((y) => ring(y, '#e8dff5'))}</>;
    case 'slugger':
      // Blue socks under white trousers.
      return <>{ring(0.14, trim, 0.16)}</>;
    case 'viking':
    case 'ninja':
      // Leg wraps.
      return <>{[0.1, 0.17, 0.24].map((y) => ring(y, character.id === 'viking' ? '#8a6a3a' : '#44445a', 0.03))}</>;
    case 'knight':
      return <>{ring(LEG.length * 0.45, STEEL, 0.07, 0.6)}</>;
    case 'robot':
      return <>{ring(LEG.length * 0.5, '#4a545e', 0.05, 0.6)}</>;
    default:
      return null;
  }
}
