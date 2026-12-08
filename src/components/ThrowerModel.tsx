import { Ref, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { Group, Object3D } from 'three';

import { ApplausePose } from '../game/applause';
import { Character } from '../game/characters';
import { releaseHeight } from '../game/court';
import { MOVES, bake } from './bake';
import { Face, Hair } from './thrower/Face';
import { Surface, isLowPoly, segments } from './thrower/lowPoly';
import { Headwear } from './thrower/Headwear';
import { ModelParts, modelOf } from './thrower/model';
import { ArmGear, LegGear, Outfit } from './thrower/Outfit';
import { ARM, HALF_WIDTH, HEAD, LEG, SHOULDER_Y, TORSO } from './thrower/rig';
import { AlienShoe } from './thrower/Alien';
import { AngelShoe } from './thrower/Angel';
import { ChefShoe } from './thrower/Chef';
import { DoctorShoe } from './thrower/Doctor';
import { KidShoe } from './thrower/Kid';
import { LumberjackShoe } from './thrower/Lumberjack';
import { MachoShoe } from './thrower/Macho';
import { MamaShoe } from './thrower/Mama';
import { NinjaShoe } from './thrower/Ninja';
import { PapaShoe } from './thrower/Papa';
import { RabbitShoe } from './thrower/Rabbit';
import { RobotHead, RobotShoe } from './thrower/Robot';
import { SluggerShoe } from './thrower/Slugger';
import { VikingBoot } from './thrower/Viking';
import { WitchShoe } from './thrower/Witch';

const REACH = ARM.length + ARM.hand / 2;
const REST_ANGLE = 0.15;
const FOLLOW_THROUGH = 2.6;
const SWING_S = 0.18;
const RELAX_S = 0.9;
/** Applauding: the arms reach `forward` rad up in front, and swing in from `open` rad apart to clap. */
const CLAP = { forward: 1.2, open: 0.2 } as const;
/**
 * Arms folded while watching (issue #113): each hand rests `drop` m below its shoulder and `across` m past the
 * middle on the other side, `ahead` m in front of the shoulders; the right arm lies over the left.
 */
const FOLD = { drop: 0.16, across: 0.07, ahead: { right: 0.3, left: 0.25 } } as const;

/** Fully crouched, the hips drop `sink` m and the upper body leans `lean` rad forward from them. */
const CROUCH_POSE = { sink: 0.2, lean: 0.4 } as const;
/** The leg bends at the knee: the shin from the ankle, the thigh from the knee up to the hip. */
const SHIN = 0.3;
const THIGH = LEG.length - SHIN;
/** Shoulder height above the hips. */
const SHOULDER_ABOVE_HIPS = SHOULDER_Y - TORSO.bottom;

/** How far the hips drop and the upper body leans forward for a crouch of `crouch` (0 standing, 1 fully). */
function crouchShape(crouch: number): { sink: number; lean: number } {
  return { sink: CROUCH_POSE.sink * crouch, lean: CROUCH_POSE.lean * crouch };
}

/**
 * Where the throwing hand holds the baton, crouched by `crouch`: the arm's angle forward from straight down,
 * in the world (`world`) and against the leaning upper body (`local`), and how far in front of the feet the
 * hand then is (`forward`, m). The hand is at `releaseHeight(crouch)`.
 */
function hold(crouch: number): { local: number; world: number; forward: number } {
  const { sink, lean } = crouchShape(crouch);
  const shoulderY = LEG.length - sink + SHOULDER_ABOVE_HIPS * Math.cos(lean);
  const shoulderForward = SHOULDER_ABOVE_HIPS * Math.sin(lean);
  const world = Math.acos((shoulderY - releaseHeight(crouch)) / REACH);
  return { local: world + lean, world, forward: shoulderForward + Math.sin(world) * REACH };
}

/**
 * How far the thrower is crouched, `sinceThrow` seconds after letting go of a throw made crouched by `crouch`
 * (null while still holding it): they stay down through the swing, then straighten up as the arm relaxes.
 */
export function shownCrouch(crouch: number, sinceThrow: number | null): number {
  if (sinceThrow === null || sinceThrow < SWING_S) return crouch;
  const t = Math.min((sinceThrow - SWING_S) / RELAX_S, 1);
  return crouch * (1 - t * t * (3 - 2 * t));
}

/**
 * Where to stand a character, crouched by `crouch`, so its right hand holds whatever is at the hand position:
 * offsets from that position, in the thrower's frame (facing -Z).
 */
export function handOffset(character: Character, crouch: number): { x: number; z: number } {
  return { x: -(HALF_WIDTH[character.body] + ARM.radius), z: hold(crouch).forward };
}

/**
 * The throwing arm's angle against the upper body: held out while holding (null), then an underarm
 * follow-through that swings up past the shoulder and relaxes back down, `sinceThrow` seconds after letting
 * go of a throw made crouched by `crouch`.
 */
function armAngle(crouch: number, sinceThrow: number | null): number {
  const held = hold(crouch).local;
  if (sinceThrow === null) return held;
  if (sinceThrow < SWING_S) {
    const t = sinceThrow / SWING_S;
    return held + (FOLLOW_THROUGH - held) * (1 - (1 - t) ** 2);
  }
  const t = Math.min((sinceThrow - SWING_S) / RELAX_S, 1);
  return FOLLOW_THROUGH + (REST_ANGLE - FOLLOW_THROUGH) * t * t * (3 - 2 * t);
}

/**
 * A folded arm's angles: `forward` from hanging toward the front, then `inward` across the body, so the hand
 * lies where `FOLD` puts it, for shoulders `shoulderX` m either side of the middle.
 */
function foldedArm(shoulderX: number, side: 'right' | 'left'): { forward: number; inward: number } {
  const across = shoulderX + FOLD.across;
  const ahead = FOLD.ahead[side];
  return {
    forward: Math.atan2(ahead, FOLD.drop),
    inward: Math.atan2(across, Math.hypot(ahead, FOLD.drop)),
  };
}

/** Moves a thrower model's joints. */
export interface ThrowerRig {
  /**
   * Poses the thrower for a throw made crouched by `crouch` (0 standing, 1 fully crouched): holding it while
   * `sinceThrow` is null, else that many seconds after letting go.
   */
  pose(crouch: number, sinceThrow: number | null): void;
  /** Poses a watcher standing with arms folded (null), or unfolding them to applaud as `applause` says. */
  watch(applause: ApplausePose | null): void;
}

interface Props {
  character: Character;
  /** Filled with the handle that poses the model. */
  rig?: Ref<ThrowerRig>;
}

/**
 * A thrower built from primitives, feet at the origin, facing -Z. Stands holding a throw until posed. Only the joints
 * move, so the rest is baked (issue #142).
 */
export function ThrowerModel({ character, rig }: Props) {
  const { colors } = character;
  const shoulderX = HALF_WIDTH[character.body] + ARM.radius;
  const folded = useMemo(() => ({ right: foldedArm(shoulderX, 'right'), left: foldedArm(shoulderX, 'left') }), [shoulderX]);
  const upper = useRef<Group>(null);
  const arm = useRef<Group>(null);
  const otherArm = useRef<Group>(null);
  const shins = useRef<(Group | null)[]>([]);
  const thighs = useRef<(Group | null)[]>([]);
  useImperativeHandle(
    rig,
    () => ({
      pose(crouch, sinceThrow) {
        const { sink, lean } = crouchShape(shownCrouch(crouch, sinceThrow));
        const hips = LEG.length - sink;
        upper.current?.position.setY(hips);
        upper.current?.rotation.set(-lean, 0, 0);
        // The knee bends forward so the hip stays over the ankle: the triangle of shin, thigh and ankle-to-hip.
        const ankle = Math.acos(Math.min(1, (SHIN * SHIN + hips * hips - THIGH * THIGH) / (2 * SHIN * hips)));
        const knee = { y: SHIN * Math.cos(ankle), z: -SHIN * Math.sin(ankle) };
        for (const shin of shins.current) shin?.rotation.set(-ankle, 0, 0);
        for (const thigh of thighs.current) {
          thigh?.position.set(0, knee.y, knee.z);
          thigh?.rotation.set(Math.atan2(-knee.z, hips - knee.y), 0, 0);
        }
        arm.current?.rotation.set(armAngle(crouch, sinceThrow), 0, 0);
      },
      watch(applause) {
        const lift = applause?.lift ?? 0;
        // Fully closed, the arm swings in until the hand reaches the middle, less the hand's own radius.
        const shut = Math.asin(Math.min(1, (shoulderX - ARM.hand) / ARM.length));
        const clapInward = CLAP.open + (shut - CLAP.open) * (applause?.closed ?? 0);
        // Raising the hands to clap unfolds the arms, and lowering them folds the arms again.
        const between = (from: number, to: number) => from + (to - from) * lift;
        const right = folded.right;
        const left = folded.left;
        arm.current?.rotation.set(between(right.forward, CLAP.forward), 0, -between(right.inward, clapInward));
        otherArm.current?.rotation.set(between(left.forward, CLAP.forward), 0, between(left.inward, clapInward));
      },
    }),
    [shoulderX, folded],
  );
  const root = useRef<Group>(null);
  useLayoutEffect(() => bake(root.current!), [character]);
  const kneeRadius = LEG.radius * (0.85 + (0.15 * SHIN) / LEG.length);
  // A model made in Blender (issue #197), if the character has one: its parts hang from the same joints.
  const model = modelOf(character.id);
  return (
    <group ref={root}>
      {[-1, 1].map((side, i) => (
        <group key={side} position-x={side * LEG.spread}>
          <group ref={(g) => void (shins.current[i] = g)} userData={MOVES}>
            {model ? (
              <Part model={model} name={side < 0 ? 'shin_l' : 'shin_r'} />
            ) : (
              <CodeShin character={character} kneeRadius={kneeRadius} />
            )}
          </group>
          <group ref={(g) => void (thighs.current[i] = g)} position-y={SHIN} userData={MOVES}>
            {model ? (
              <Part model={model} name={side < 0 ? 'thigh_l' : 'thigh_r'} />
            ) : (
              <mesh position-y={THIGH / 2}>
                <cylinderGeometry args={[LEG.radius, kneeRadius, THIGH, segments(character, 12, 7)]} />
                <Surface character={character} color={colors.legs} />
              </mesh>
            )}
          </group>
          {model ? <Part model={model} name={side < 0 ? 'foot_l' : 'foot_r'} /> : <Shoe character={character} />}
        </group>
      ))}
      {/* Everything above the hips, which drop and lean forward from them as the thrower crouches. */}
      <group ref={upper} position-y={TORSO.bottom} userData={MOVES}>
        <group position-y={-TORSO.bottom}>
          {model ? (
            <group position-y={TORSO.bottom}>
              <Part model={model} name="torso" />
            </group>
          ) : (
            <>
              <group position-y={TORSO.bottom + TORSO.height / 2}>
                <Torso character={character} />
              </group>
              <Outfit character={character} />
            </>
          )}
          <group ref={otherArm} position={[-shoulderX, SHOULDER_Y, 0]} rotation-x={REST_ANGLE} userData={MOVES}>
            {model ? <Part model={model} name="arm_l" /> : <Arm character={character} side={-1} />}
          </group>
          <group ref={arm} position={[shoulderX, SHOULDER_Y, 0]} rotation-x={hold(0).local} userData={MOVES}>
            {model ? <Part model={model} name="arm_r" /> : <Arm character={character} side={1} />}
          </group>
          <group position-y={HEAD.y}>
            <ThrowerHead character={character} />
          </group>
        </group>
      </group>
    </group>
  );
}

/** One part of a Blender-made model, drawn where its joint is. Each model drawn has its own copy; meshes are shared. */
function Part({ model, name }: { model: ModelParts; name: keyof ModelParts['parts'] }) {
  const object = useMemo<Object3D>(() => model.parts[name].clone(), [model, name]);
  return <primitive object={object} />;
}

/** A code-built shin from the ankle up to the knee, with what the character wears on it. */
function CodeShin({ character, kneeRadius }: { character: Character; kneeRadius: number }) {
  const { colors } = character;
  return (
    <>
      <mesh position-y={SHIN / 2}>
        <cylinderGeometry args={[kneeRadius, LEG.radius * 0.85, SHIN, segments(character, 12, 7)]} />
        <Surface character={character} color={colors.legs} />
      </mesh>
      <mesh position-y={SHIN}>
        <sphereGeometry args={[kneeRadius, segments(character, 12, 7), segments(character, 8, 4)]} />
        <Surface character={character} color={colors.legs} />
      </mesh>
      <LegGear character={character} />
    </>
  );
}

function Torso({ character }: { character: Character }) {
  const color = character.colors.body;
  const half = HALF_WIDTH[character.body];
  switch (character.body) {
    case 'barrel': {
      const sides = segments(character, 20, 8);
      return (
        <mesh scale={[1, 1, 0.8]}>
          {/* Low-poly, turned so that a face, not an edge, looks ahead. */}
          <cylinderGeometry
            args={[half * 0.9, half * 1.15, TORSO.height, sides, 1, false, isLowPoly(character) ? Math.PI / sides : 0]}
          />
          <Surface character={character} color={color} />
        </mesh>
      );
    }
    case 'block':
      return (
        <mesh>
          <boxGeometry args={[half * 2, TORSO.height, 0.26]} />
          <Surface character={character} color={color} />
        </mesh>
      );
    case 'slim': {
      const sides = segments(character, 16, 8);
      return (
        <mesh>
          <cylinderGeometry
            args={[half, half * 0.8, TORSO.height, sides, 1, false, isLowPoly(character) ? Math.PI / sides : 0]}
          />
          <Surface character={character} color={color} />
        </mesh>
      );
    }
    case 'round':
      return (
        <mesh scale={[1, TORSO.height / (2 * half), 0.85]}>
          <sphereGeometry args={[half, segments(character, 20, 8), segments(character, 16, 6)]} />
          <Surface character={character} color={color} />
        </mesh>
      );
  }
}

/** A foot, toe forward: each character's own. */
function Shoe({ character }: { character: Character }) {
  switch (character.id) {
    case 'viking':
      return <VikingBoot character={character} />;
    case 'papa':
      return <PapaShoe character={character} />;
    case 'mama':
      return <MamaShoe character={character} />;
    case 'kid':
      return <KidShoe character={character} />;
    case 'lumberjack':
      return <LumberjackShoe character={character} />;
    case 'robot':
      return <RobotShoe character={character} />;
    case 'witch':
      return <WitchShoe character={character} />;
    case 'chef':
      return <ChefShoe character={character} />;
    case 'rabbit':
      return <RabbitShoe character={character} />;
    case 'slugger':
      return <SluggerShoe character={character} />;
    case 'ninja':
      return <NinjaShoe character={character} />;
    case 'angel':
      return <AngelShoe character={character} />;
    case 'macho':
      return <MachoShoe character={character} />;
    case 'doctor':
      return <DoctorShoe character={character} />;
    case 'alien':
      return <AlienShoe character={character} />;
  }
}

/** An arm hanging from its shoulder pivot: -1 is the left arm, 1 the throwing arm. */
function Arm({ character, side }: { character: Character; side: -1 | 1 }) {
  return (
    <>
      {/* A rounded shoulder, so the arm does not show a cut end as it swings. */}
      <mesh>
        <sphereGeometry args={[ARM.radius * 1.15, segments(character, 12, 6), segments(character, 8, 4)]} />
        <Surface character={character} color={character.colors.body} />
      </mesh>
      <mesh position-y={-ARM.length / 2}>
        <cylinderGeometry args={[ARM.radius, ARM.radius * 0.85, ARM.length, segments(character, 10, 6)]} />
        <Surface character={character} color={character.colors.body} />
      </mesh>
      <mesh position-y={-ARM.length}>
        <sphereGeometry args={[ARM.hand, segments(character, 12, 6), segments(character, 10, 4)]} />
        <Surface character={character} color={character.colors.skin} />
      </mesh>
      <ArmGear character={character} side={side} />
    </>
  );
}

/** A thrower's head with its face, hair and headwear, centred on the head: the model's own, also drawn alone as an icon. */
export function ThrowerHead({ character }: { character: Character }) {
  const { skin } = character.colors;
  const r = HEAD.radius;
  const model = modelOf(character.id);
  if (model) return <Part model={model} name="head" />;
  return (
    <>
      {character.id === 'robot' ? (
        <RobotHead character={character} />
      ) : (
        <mesh>
          <sphereGeometry args={[r, segments(character, 22, 12), segments(character, 16, 9)]} />
          <Surface character={character} color={skin} />
        </mesh>
      )}
      <Hair character={character} />
      <Face character={character} />
      <Headwear character={character} />
    </>
  );
}
