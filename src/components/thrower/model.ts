// Characters modelled in Blender and loaded from a GLB file (issues #197, #201), in place of the parts built in code.
//
// The file keeps apart, as one node each, the parts that `ThrowerModel` moves, named as in `PART_NAMES`. Each node's
// origin is the joint it turns about and its mesh hangs from it at rest, so a node goes where the code-built parts
// for that joint went. tools/blender/<character>.py makes the file.

import { Group, Material, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { BodyShape, CharacterId } from '../../game/characters';
import { PAINTED } from '../bake';
import { ARM, HALF_WIDTH, HEAD, LEG, SHIN, SHOULDER_Y, TORSO } from './rig';

/**
 * The parts a model is made of, each hung from its joint in `ThrowerModel`: the head (also drawn alone as an icon),
 * everything above the hips but the arms and head, each arm from its shoulder, each thigh from its knee, each shin
 * from its ankle, and each foot, which holds still. `_l` is the character's left (-X), `_r` its right, throwing arm.
 */
export const PART_NAMES = [
  'head',
  'torso',
  'arm_l',
  'arm_r',
  'thigh_l',
  'thigh_r',
  'shin_l',
  'shin_r',
  'foot_l',
  'foot_r',
] as const;
export type PartName = (typeof PART_NAMES)[number];

/** A model's parts, each in its joint's frame, and where each joint is at rest in the model's frame. */
export interface ModelParts {
  parts: Record<PartName, Object3D>;
  joints: Record<PartName, readonly [number, number, number]>;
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
  const joints = {} as Record<PartName, readonly [number, number, number]>;
  scene.updateMatrixWorld(true);
  for (const name of PART_NAMES) {
    const node = scene.getObjectByName(name);
    if (!node) throw new Error(`The model has no part "${name}".`);
    const { x, y, z } = node.getWorldPosition(node.position.clone());
    joints[name] = [x, y, z];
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
  return { parts, joints };
}

/** The parts of the GLB file in `buffer`. */
export async function parseModel(buffer: ArrayBuffer): Promise<ModelParts> {
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  return partsOf(gltf.scene);
}

/**
 * Where `ThrowerModel` puts each joint at rest for a torso of shape `body`, feet at the origin, facing -Z: the pivots
 * the throwing animation turns. The shoulders are as wide apart as the torso.
 */
export function restJoints(body: BodyShape): Record<PartName, readonly [number, number, number]> {
  const shoulder = HALF_WIDTH[body] + ARM.radius;
  return {
    head: [0, HEAD.y, 0],
    torso: [0, TORSO.bottom, 0],
    arm_l: [-shoulder, SHOULDER_Y, 0],
    arm_r: [shoulder, SHOULDER_Y, 0],
    thigh_l: [-LEG.spread, SHIN, 0],
    thigh_r: [LEG.spread, SHIN, 0],
    shin_l: [-LEG.spread, 0, 0],
    shin_r: [LEG.spread, 0, 0],
    foot_l: [-LEG.spread, 0, 0],
    foot_r: [LEG.spread, 0, 0],
  };
}

/**
 * Throws unless every part of `model` was modelled about the joint `ThrowerModel` hangs it from for a torso of shape
 * `body`: a part modelled about another point would be drawn out of place.
 */
export function checkJoints(model: ModelParts, body: BodyShape): void {
  const rest = restJoints(body);
  for (const name of PART_NAMES) {
    const off = Math.hypot(...model.joints[name].map((at, i) => at - rest[name][i]));
    if (off > 1e-3) throw new Error(`The model's part "${name}" is ${off.toFixed(3)} m off its joint for a ${body} body.`);
  }
}

/** The characters modelled in Blender so far, each with its file in assets/models (loadModels.ts lists them). */
export const MADE_IN_BLENDER = ['papa', 'mama', 'kid', 'viking', 'lumberjack'] as const satisfies readonly CharacterId[];
export type MadeInBlender = (typeof MADE_IN_BLENDER)[number];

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
