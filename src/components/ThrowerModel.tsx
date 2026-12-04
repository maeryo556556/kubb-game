import { Ref } from 'react';
import { Group } from 'three';

import { Character } from '../game/characters';
import { HOLD } from '../game/court';
import { Face, Hair } from './thrower/Face';
import { Headwear } from './thrower/Headwear';
import { ArmGear, LegGear, Outfit } from './thrower/Outfit';
import { ARM, HALF_WIDTH, HEAD, LEG, SHOULDER_Y, TORSO } from './thrower/rig';

const REACH = ARM.length + ARM.hand / 2;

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

/** A thrower built from primitives, feet at the origin, facing -Z. */
export function ThrowerModel({ character, arm }: Props) {
  const { colors } = character;
  const shoulderX = HALF_WIDTH[character.body] + ARM.radius;
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * LEG.spread}>
          <mesh position-y={LEG.length / 2}>
            <cylinderGeometry args={[LEG.radius, LEG.radius * 0.85, LEG.length, 12]} />
            <meshStandardMaterial color={colors.legs} />
          </mesh>
          <LegGear character={character} />
          {/* A shoe, longer than wide and pointing forward. */}
          <mesh position={[0, 0.035, -0.03]} scale={[0.95, 0.55, 1.45]}>
            <sphereGeometry args={[0.07, 14, 10]} />
            <meshStandardMaterial color={colors.shoes} roughness={0.6} />
          </mesh>
        </group>
      ))}
      <group position-y={TORSO.bottom + TORSO.height / 2}>
        <Torso character={character} />
      </group>
      <Outfit character={character} />
      <group position={[-shoulderX, SHOULDER_Y, 0]} rotation-x={REST_ANGLE}>
        <Arm character={character} side={-1} />
      </group>
      <group ref={arm} position={[shoulderX, SHOULDER_Y, 0]} rotation-x={HOLD_ANGLE}>
        <Arm character={character} side={1} />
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
          <cylinderGeometry args={[half * 0.9, half * 1.15, TORSO.height, 20]} />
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
          <cylinderGeometry args={[half, half * 0.8, TORSO.height, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
      );
    case 'round':
      return (
        <mesh scale={[1, TORSO.height / (2 * half), 0.85]}>
          <sphereGeometry args={[half, 20, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
      );
  }
}

/** An arm hanging from its shoulder pivot: -1 is the left arm, 1 the throwing arm. */
function Arm({ character, side }: { character: Character; side: -1 | 1 }) {
  const metal = character.id === 'robot';
  return (
    <>
      {/* A rounded shoulder, so the arm does not show a cut end as it swings. */}
      <mesh>
        <sphereGeometry args={[ARM.radius * 1.15, 12, 8]} />
        <meshStandardMaterial color={character.colors.body} metalness={metal ? 0.5 : 0} />
      </mesh>
      <mesh position-y={-ARM.length / 2}>
        <cylinderGeometry args={[ARM.radius, ARM.radius * 0.85, ARM.length, 10]} />
        <meshStandardMaterial color={character.colors.body} metalness={metal ? 0.5 : 0} />
      </mesh>
      <mesh position-y={-ARM.length}>
        <sphereGeometry args={[ARM.hand, 12, 10]} />
        <meshStandardMaterial color={character.colors.skin} />
      </mesh>
      <ArmGear character={character} side={side} />
    </>
  );
}

function Head({ character }: { character: Character }) {
  const { skin } = character.colors;
  const r = HEAD.radius;
  return (
    <>
      {character.id === 'robot' ? (
        <mesh>
          <boxGeometry args={[r * 1.8, r * 1.7, r * 1.7]} />
          <meshStandardMaterial color={skin} metalness={0.5} roughness={0.4} />
        </mesh>
      ) : (
        <mesh>
          <sphereGeometry args={[r, 22, 16]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      )}
      <Hair character={character} />
      <Face character={character} />
      <Headwear character={character} />
    </>
  );
}
