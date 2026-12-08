// Characters modelled in Blender and loaded from a GLB file (issue #197), in place of the parts built in code.
//
// The file keeps apart, as one node each, the parts that `JointedThrower` moves, named as in `PART_NAMES`. Each node's
// origin is the joint it turns about and its mesh is modelled at rest (legs straight, arms hanging straight down), so
// the joints' positions give the model's own proportions. tools/blender/chibi/<character>.py makes the file
// (issue #206).

import { Group, Material, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { CharacterId } from '../../game/characters';
import { PAINTED } from '../bake';

/**
 * The parts a model is made of, each hung from its joint: the head (also drawn alone as an icon), everything above the
 * hips but the arms and head, each upper arm from its shoulder, each forearm with its fist from its elbow, each thigh
 * from its knee, each shin from its ankle, and each foot, which holds still. `_l` is the character's left (-X), `_r`
 * its right, throwing arm.
 */
export const PART_NAMES = [
  'head',
  'torso',
  'upperarm_l',
  'upperarm_r',
  'forearm_l',
  'forearm_r',
  'thigh_l',
  'thigh_r',
  'shin_l',
  'shin_r',
  'foot_l',
  'foot_r',
] as const;
export type PartName = (typeof PART_NAMES)[number];

/** Empty nodes the model marks a place with: where each fist grips the baton. */
export const MARKER_NAMES = ['grip_l', 'grip_r'] as const;
export type MarkerName = (typeof MARKER_NAMES)[number];

type Point = readonly [number, number, number];

/**
 * A model's proportions, read off its joints at rest (metres, feet at the origin): the hips, which the upper body
 * drops and leans from; the knee's height; each leg's distance from the middle; the right shoulder (the left mirrors
 * it); the head's middle; and the lengths of the upper arm (shoulder to elbow) and forearm (elbow to grip).
 */
export interface Skeleton {
  hips: number;
  knee: number;
  spread: number;
  shoulder: Point;
  head: number;
  upperArm: number;
  forearm: number;
}

/** A model's parts, each in its joint's frame, where each joint and marker is at rest, and its proportions. */
export interface ModelParts {
  parts: Record<PartName, Object3D>;
  joints: Record<PartName | MarkerName, Point>;
  skeleton: Skeleton;
}

/**
 * The parts of a loaded model's scene. Each part's materials are remade as the game's own, painted once baked
 * (issue #173): parts on one joint that differ only in color are then one draw call. Throws if a part is missing.
 */
export function partsOf(scene: Object3D): ModelParts {
  const remade = new Map<Material, MeshStandardMaterial>();
  const remake = (material: Material) => {
    const from = material as MeshStandardMaterial;
    const made =
      remade.get(material) ??
      new MeshStandardMaterial({
        color: from.color,
        metalness: from.metalness,
        roughness: from.roughness,
        userData: PAINTED,
      });
    remade.set(material, made);
    return made;
  };
  const parts = {} as Record<PartName, Object3D>;
  const joints = {} as Record<PartName | MarkerName, Point>;
  scene.updateMatrixWorld(true);
  for (const name of [...PART_NAMES, ...MARKER_NAMES]) {
    const node = scene.getObjectByName(name);
    if (!node) throw new Error(`The model has no part "${name}".`);
    const { x, y, z } = node.getWorldPosition(node.position.clone());
    joints[name] = [x, y, z];
  }
  for (const name of PART_NAMES) {
    const node = scene.getObjectByName(name)!;
    const part = new Group();
    part.name = name;
    for (const child of [node, ...node.children]) {
      if (!(child instanceof Mesh)) continue;
      const mesh = new Mesh(child.geometry, remake(child.material as Material));
      // A child mesh is where its node is; the node itself is the joint.
      if (child !== node) mesh.applyMatrix4(child.matrix);
      part.add(mesh);
    }
    parts[name] = part;
  }
  return { parts, joints, skeleton: skeletonOf(joints) };
}

/**
 * The proportions the joints give. Throws unless each arm hangs straight down from its shoulder through its elbow to
 * its grip, as the rig takes it to at rest.
 */
function skeletonOf(joints: Record<PartName | MarkerName, Point>): Skeleton {
  for (const side of ['l', 'r'] as const) {
    const [sx, , sz] = joints[`upperarm_${side}`];
    for (const [x, , z] of [joints[`forearm_${side}`], joints[`grip_${side}`]]) {
      if (Math.hypot(x - sx, z - sz) > 1e-3) throw new Error(`The model's ${side} arm does not hang straight down.`);
    }
  }
  const shoulder = joints.upperarm_r;
  return {
    hips: joints.torso[1],
    knee: joints.thigh_r[1],
    spread: joints.thigh_r[0],
    shoulder,
    head: joints.head[1],
    upperArm: shoulder[1] - joints.forearm_r[1],
    forearm: joints.forearm_r[1] - joints.grip_r[1],
  };
}

/** The parts of the GLB file in `buffer`. */
export async function parseModel(buffer: ArrayBuffer): Promise<ModelParts> {
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  return partsOf(gltf.scene);
}

/** The characters modelled in Blender, each loaded from assets/models/<id>.glb (issues #201, #206). */
export const MODELLED = [
  'papa',
  'mama',
  'kid',
  'viking',
  'lumberjack',
  'robot',
  'witch',
  'chef',
  'rabbit',
  'slugger',
  'ninja',
  'angel',
  'macho',
  'doctor',
  'alien',
] as const satisfies readonly CharacterId[];
export type ModelledId = (typeof MODELLED)[number];

const loaded = new Map<CharacterId, ModelParts>();

/** The model loaded for `id`, or null if it has none or it has not loaded: the code-built parts are drawn then. */
export const modelOf = (id: CharacterId): ModelParts | null => loaded.get(id) ?? null;

/** Keeps `model` as `id`'s, for every model of it drawn from now on. */
export function setModel(id: CharacterId, model: ModelParts): void {
  loaded.set(id, model);
}

/** Forgets `id`'s model, so that its code-built parts are drawn again. */
export function clearModel(id: CharacterId): void {
  loaded.delete(id);
}
