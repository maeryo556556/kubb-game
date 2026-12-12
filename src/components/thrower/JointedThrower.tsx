import { Ref, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { Group, Object3D, Quaternion } from 'three';

import { Character } from '../../game/characters';
import { MOVES, bake } from '../bake';
import type { ThrowerRig } from '../ThrowerModel';
import { ArmPose, bodyCrouch, crouchOf, legsOf, mirror, restingArm, throwingArm, watchingArm } from './jointed';
import { ModelParts, PartName } from './model';
import { shownCrouch } from './motion';

interface Props {
  character: Character;
  model: ModelParts;
  rig?: Ref<ThrowerRig>;
}

/**
 * A thrower made in Blender with elbows and knees (issue #206), feet at the origin, facing -Z: each part hangs from
 * its joint, where the model puts it. Stands holding a throw until posed. Only the joints move, so the rest is baked.
 */
export function JointedThrower({ character, model, rig }: Props) {
  const { skeleton, joints } = model;
  const upper = useRef<Group>(null);
  /** Each arm's shoulder and elbow, the right (throwing) arm first. */
  const shoulders = useRef<(Group | null)[]>([]);
  const elbows = useRef<(Group | null)[]>([]);
  const shins = useRef<(Group | null)[]>([]);
  const thighs = useRef<(Group | null)[]>([]);
  const arms = useMemo<ArmPose[]>(
    () => [
      { shoulder: new Quaternion(), elbow: 0 },
      { shoulder: new Quaternion(), elbow: 0 },
    ],
    [],
  );
  const poser = useMemo<ThrowerRig>(() => {
    const stand = (crouch: number) => {
      const { sink, lean } = crouchOf(skeleton, crouch);
      upper.current?.position.setY(skeleton.hips - sink);
      upper.current?.rotation.set(-lean, 0, 0);
      const legs = legsOf(skeleton, sink);
      for (const shin of shins.current) shin?.rotation.set(-legs.ankle, 0, 0);
      for (const thigh of thighs.current) {
        thigh?.position.set(0, legs.knee.y, legs.knee.z);
        thigh?.rotation.set(legs.thigh, 0, 0);
      }
    };
    const show = () =>
      arms.forEach((pose, i) => {
        shoulders.current[i]?.quaternion.copy(pose.shoulder);
        elbows.current[i]?.rotation.set(pose.elbow, 0, 0);
      });
    return {
      pose(crouch, sinceThrow, stance) {
        stand(bodyCrouch(shownCrouch(crouch, sinceThrow), stance));
        throwingArm(skeleton, crouch, sinceThrow, stance, arms[0]);
        mirror(restingArm(skeleton, stance, arms[1]));
        show();
      },
      watch(applause) {
        stand(0);
        watchingArm(skeleton, 'right', applause, arms[0]);
        mirror(watchingArm(skeleton, 'left', applause, arms[1]));
        show();
      },
    };
  }, [skeleton, arms]);
  useImperativeHandle(rig, () => poser, [poser]);
  const root = useRef<Group>(null);
  useLayoutEffect(() => {
    // Holding a throw until posed.
    poser.pose(0, null, 0);
    return bake(root.current!);
  }, [character, model, poser]);
  const [sx, sy, sz] = skeleton.shoulder;
  return (
    <group ref={root}>
      {(['r', 'l'] as const).map((side, i) => (
        <group key={side} position-x={joints[`foot_${side}`][0]}>
          <group ref={(g) => void (shins.current[i] = g)} userData={MOVES}>
            <Part model={model} name={`shin_${side}`} />
          </group>
          <group ref={(g) => void (thighs.current[i] = g)} position-y={skeleton.knee} userData={MOVES}>
            <Part model={model} name={`thigh_${side}`} />
          </group>
          <Part model={model} name={`foot_${side}`} />
        </group>
      ))}
      {/* Everything above the hips, which drop and lean forward from them as the thrower crouches. */}
      <group ref={upper} position-y={skeleton.hips} userData={MOVES}>
        <Part model={model} name="torso" />
        <group position-y={skeleton.head - skeleton.hips}>
          <Part model={model} name="head" />
        </group>
        {([1, -1] as const).map((side, i) => (
          <group
            key={side}
            ref={(g) => void (shoulders.current[i] = g)}
            position={[side * sx, sy - skeleton.hips, sz]}
            userData={MOVES}
          >
            <Part model={model} name={side > 0 ? 'upperarm_r' : 'upperarm_l'} />
            <group ref={(g) => void (elbows.current[i] = g)} position-y={-skeleton.upperArm} userData={MOVES}>
              <Part model={model} name={side > 0 ? 'forearm_r' : 'forearm_l'} />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

/** One part of a Blender-made model. Each model drawn has its own copy; meshes are shared. */
export function Part({ model, name }: { model: ModelParts; name: PartName }) {
  const object = useMemo<Object3D>(() => model.parts[name].clone(), [model, name]);
  return <primitive object={object} />;
}
