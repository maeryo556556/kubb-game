import { Ref } from 'react';
import { Group } from 'three';

import { Character } from '../game/characters';
import { HOLD } from '../game/court';

const LEG = { radius: 0.065, length: 0.55, spread: 0.09 } as const;
const TORSO = { bottom: LEG.length, height: 0.55 } as const;
const SHOULDER_Y = TORSO.bottom + TORSO.height - 0.06;
const ARM = { radius: 0.045, length: 0.4, hand: 0.06 } as const;
const REACH = ARM.length + ARM.hand / 2;
const HEAD = { radius: 0.17, y: TORSO.bottom + TORSO.height + 0.17 } as const;

/** Half the torso's width at the shoulders, per body shape. */
const HALF_WIDTH = { barrel: 0.22, block: 0.21, slim: 0.16, round: 0.24 } as const;

/** Arm angle (rad, forward from hanging straight down) that puts the hand at holding height. */
const HOLD_ANGLE = Math.acos((SHOULDER_Y - HOLD.y) / REACH);
const REST_ANGLE = 0.15;
const FOLLOW_THROUGH = 2.6;
const SWING_S = 0.18;
const RELAX_S = 0.9;

/**
 * Where to stand a character so its right hand holds whatever is at the hand position:
 * offsets from that position, in the thrower's frame (facing -Z).
 */
export function handOffset(character: Character): { x: number; z: number } {
  return { x: -(HALF_WIDTH[character.body] + ARM.radius), z: Math.sin(HOLD_ANGLE) * REACH };
}

/**
 * The throwing arm's angle: held out while holding (null), then an underarm follow-through that
 * swings up past the shoulder and relaxes back down, `sinceThrow` seconds after letting go.
 */
export function armAngle(sinceThrow: number | null): number {
  if (sinceThrow === null) return HOLD_ANGLE;
  if (sinceThrow < SWING_S) {
    const t = sinceThrow / SWING_S;
    return HOLD_ANGLE + (FOLLOW_THROUGH - HOLD_ANGLE) * (1 - (1 - t) ** 2);
  }
  const t = Math.min((sinceThrow - SWING_S) / RELAX_S, 1);
  return FOLLOW_THROUGH + (REST_ANGLE - FOLLOW_THROUGH) * t * t * (3 - 2 * t);
}

interface Props {
  character: Character;
  /** The throwing (right) arm's pivot: set rotation.x to `armAngle(...)` to animate it. */
  arm?: Ref<Group>;
}

/** A simple thrower built from primitives, feet at the origin, facing -Z. */
export function ThrowerModel({ character, arm }: Props) {
  const { colors } = character;
  const half = HALF_WIDTH[character.body];
  const shoulderX = half + ARM.radius;
  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * LEG.spread, LEG.length / 2, 0]}>
          <cylinderGeometry args={[LEG.radius, LEG.radius * 0.9, LEG.length, 10]} />
          <meshStandardMaterial color={colors.legs} />
        </mesh>
      ))}
      <group position-y={TORSO.bottom + TORSO.height / 2}>
        <Torso character={character} />
      </group>
      <group position={[-shoulderX, SHOULDER_Y, 0]} rotation-x={REST_ANGLE}>
        <Arm character={character} />
      </group>
      <group ref={arm} position={[shoulderX, SHOULDER_Y, 0]} rotation-x={HOLD_ANGLE}>
        <Arm character={character} />
      </group>
      <group position-y={HEAD.y}>
        <Head character={character} />
      </group>
    </group>
  );
}

function Torso({ character }: { character: Character }) {
  const color = character.colors.body;
  const half = HALF_WIDTH[character.body];
  switch (character.body) {
    case 'barrel':
      return (
        <mesh scale={[1, 1, 0.8]}>
          <cylinderGeometry args={[half * 0.9, half * 1.15, TORSO.height, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
      );
    case 'block':
      return (
        <mesh>
          <boxGeometry args={[half * 2, TORSO.height, 0.26]} />
          <meshStandardMaterial color={color} />
        </mesh>
      );
    case 'slim':
      return (
        <mesh>
          <cylinderGeometry args={[half, half * 0.8, TORSO.height, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
      );
    case 'round':
      return (
        <mesh scale={[1, TORSO.height / (2 * half), 0.85]}>
          <sphereGeometry args={[half, 18, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
      );
  }
}

function Arm({ character }: { character: Character }) {
  return (
    <>
      <mesh position-y={-ARM.length / 2}>
        <cylinderGeometry args={[ARM.radius, ARM.radius * 0.85, ARM.length, 8]} />
        <meshStandardMaterial color={character.colors.body} />
      </mesh>
      <mesh position-y={-ARM.length}>
        <sphereGeometry args={[ARM.hand, 10, 8]} />
        <meshStandardMaterial color={character.colors.skin} />
      </mesh>
    </>
  );
}

function Head({ character }: { character: Character }) {
  const { skin, trim } = character.colors;
  const r = HEAD.radius;
  const face =
    character.headwear === 'antenna' ? (
      <mesh>
        <boxGeometry args={[r * 1.8, r * 1.7, r * 1.7]} />
        <meshStandardMaterial color={skin} />
      </mesh>
    ) : (
      <mesh>
        <sphereGeometry args={[r, 18, 14]} />
        <meshStandardMaterial color={skin} />
      </mesh>
    );
  return (
    <>
      {face}
      <Headwear character={character} />
      {/* Eyes on the face, which looks toward -Z. */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.38, r * 0.1, -r * 0.92]}>
          <sphereGeometry args={[r * 0.12, 8, 6]} />
          <meshBasicMaterial color={character.headwear === 'antenna' ? trim : '#222222'} />
        </mesh>
      ))}
    </>
  );
}

function Headwear({ character }: { character: Character }) {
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
          <mesh position-y={r * 1.25}>
            <sphereGeometry args={[r * 0.3, 10, 8]} />
            <meshStandardMaterial color={trim} />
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
    case 'wizard':
      return (
        <>
          <mesh position-y={r * 0.5}>
            <cylinderGeometry args={[r * 1.9, r * 1.9, r * 0.08, 24]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 1.55} rotation-x={-0.15}>
            <coneGeometry args={[r * 0.95, r * 2.2, 18]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 0.62}>
            <cylinderGeometry args={[r * 0.98, r * 0.98, r * 0.18, 18]} />
            <meshStandardMaterial color={trim} />
          </mesh>
        </>
      );
    case 'chef':
      return (
        <>
          <mesh position-y={r * 1.05}>
            <cylinderGeometry args={[r * 0.95, r * 0.9, r * 1.2, 18]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
          <mesh position-y={r * 1.75} scale={[1, 0.7, 1]}>
            <sphereGeometry args={[r * 1.15, 18, 12]} />
            <meshStandardMaterial color={headwear} />
          </mesh>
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
