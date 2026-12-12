import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { act, createRoot, extend } from '@react-three/fiber';
import { readFileSync } from 'fs';
import { join } from 'path';
import { createRef } from 'react';
import * as THREE from 'three';

import { CHARACTERS, CharacterId } from '../../game/characters';
import { releaseHeight } from '../../game/court';
import {
  MARKER_NAMES,
  MODELLED,
  ModelParts,
  PART_NAMES,
  PartName,
  clearModel,
  parseModel,
  partsOf,
  setModel,
} from '../thrower/model';
import { ThrowerModel, ThrowerRig, handOffset } from '../ThrowerModel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
extend(THREE as unknown as Parameters<typeof extend>[0]);

/** A character's model, as tools/blender/chibi/<id>.py writes it. */
const readGlb = (id: CharacterId) => {
  const bytes = readFileSync(join(__dirname, `../../../assets/models/${id}.glb`));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

const noRenderer = () => ({
  render() {},
  setPixelRatio() {},
  setSize() {},
  getPixelRatio: () => 1,
  xr: { enabled: false, isPresenting: false, addEventListener() {}, removeEventListener() {}, setAnimationLoop() {} },
  domElement: { style: {}, addEventListener() {}, removeEventListener() {} },
  shadowMap: {},
  dispose() {},
});

/** Lays out the character `id` with nothing drawn, and hands its scene and rig to `look`. */
async function withThrower(id: CharacterId, look: (scene: THREE.Scene, rig: ThrowerRig) => void) {
  const canvas = { style: {}, width: 1, height: 1, addEventListener() {}, removeEventListener() {} };
  const root = createRoot(canvas as unknown as HTMLCanvasElement);
  const rig = createRef<ThrowerRig>();
  let scene: THREE.Scene | null = null;
  await act(async () => {
    await root.configure({
      gl: noRenderer as never,
      frameloop: 'never',
      size: { width: 1, height: 1, top: 0, left: 0 },
      onCreated: (state) => void (scene = state.scene),
    });
    root.render(<ThrowerModel character={CHARACTERS[id]} rig={rig} />);
  });
  scene!.updateMatrixWorld(true);
  look(scene!, rig.current!);
  await act(async () => root.unmount());
}

describe.each(MODELLED)('the %s designed afresh in Blender (issues #201, #206)', (id) => {
  let model: ModelParts;
  beforeAll(async () => {
    model = await parseModel(readGlb(id));
    setModel(id, model);
  });
  afterAll(() => clearModel(id));

  const box = (name: PartName) => new THREE.Box3().setFromObject(model.parts[name]);
  /** The arm's length, shoulder to grip. */
  const arm = () => model.skeleton.upperArm + model.skeleton.forearm;

  it('has every part that moves, an elbow in each arm and a knee in each leg', () => {
    for (const name of PART_NAMES) expect(model.parts[name].children.length).toBeGreaterThan(0);
    const { skeleton } = model;
    expect(skeleton.upperArm).toBeGreaterThan(0.1);
    expect(skeleton.forearm).toBeGreaterThan(0.1);
    expect(skeleton.knee).toBeGreaterThan(0.1);
    expect(skeleton.hips - skeleton.knee).toBeGreaterThan(0.1);
    // Left and right mirror each other.
    for (const [l, r] of [
      ['upperarm_l', 'upperarm_r'],
      ['forearm_l', 'forearm_r'],
      ['grip_l', 'grip_r'],
      ['thigh_l', 'thigh_r'],
      ['shin_l', 'shin_r'],
    ] as const) {
      expect(model.joints[l][0]).toBeCloseTo(-model.joints[r][0], 4);
      expect(model.joints[l][1]).toBeCloseTo(model.joints[r][1], 4);
    }
  });

  it('models each limb at rest from its joint: arms hanging down, legs standing up', () => {
    for (const side of ['l', 'r'] as const) {
      expect(box(`upperarm_${side}`).max.y).toBeLessThan(0.1);
      // Down to the elbow, which swells a little past its joint.
      expect(box(`upperarm_${side}`).min.y).toBeLessThan(-model.skeleton.upperArm);
      expect(box(`upperarm_${side}`).min.y).toBeGreaterThan(-model.skeleton.upperArm - 0.08);
      // The fist hangs at the forearm's end, round the grip.
      expect(box(`forearm_${side}`).min.y).toBeLessThan(-model.skeleton.forearm);
      expect(box(`shin_${side}`).min.y).toBeGreaterThan(-0.01);
      expect(box(`shin_${side}`).max.y).toBeCloseTo(model.skeleton.knee, 1);
      expect(box(`thigh_${side}`).max.y).toBeCloseTo(model.skeleton.hips - model.skeleton.knee, 1);
    }
  });

  it('is drawn in plain colors, with no textures', () => {
    for (const name of PART_NAMES) {
      model.parts[name].traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const material = o.material as THREE.MeshStandardMaterial;
        expect(material.map).toBeNull();
        expect(material.userData.painted).toBe(true);
      });
    }
  });

  /** Where each fist grips, in the world. */
  const grip = (scene: THREE.Scene, side: 'l' | 'r') =>
    scene.getObjectByName(`forearm_${side}`)!.localToWorld(new THREE.Vector3(0, -model.skeleton.forearm, 0));
  /** How far the elbow bends: the angle between upper arm and forearm. */
  const bend = (scene: THREE.Scene, side: 'l' | 'r') => {
    const shoulder = scene.getObjectByName(`upperarm_${side}`)!.getWorldPosition(new THREE.Vector3());
    const elbow = scene.getObjectByName(`forearm_${side}`)!.getWorldPosition(new THREE.Vector3());
    const hand = grip(scene, side);
    return elbow.clone().sub(shoulder).angleTo(hand.clone().sub(elbow));
  };

  it('holds the baton in its fist, wherever the crouch puts the hand, with the elbow bent', async () => {
    await withThrower(id, (scene, rig) => {
      for (const crouch of [0, 0.5, 1]) {
        rig.pose(crouch, null, 0);
        scene.updateMatrixWorld(true);
        // The model stands `handOffset` from the hand position; the hand must be there, at the release height.
        const offset = handOffset(CHARACTERS[id], crouch);
        const hand = grip(scene, 'r');
        expect(hand.x).toBeCloseTo(-offset.x, 2);
        expect(hand.y).toBeCloseTo(releaseHeight(crouch), 2);
        expect(hand.z).toBeCloseTo(-offset.z, 2);
        expect(bend(scene, 'r')).toBeGreaterThan(0.2);
        expect(bend(scene, 'r')).toBeLessThan(1.2);
      }
    });
  });

  it('swings the throwing arm up through and relaxes it back down, crouched and then standing', async () => {
    await withThrower(id, (scene, rig) => {
      const head = () => scene.getObjectByName('head')!.getWorldPosition(new THREE.Vector3());
      rig.pose(1, null, 0);
      scene.updateMatrixWorld(true);
      const held = grip(scene, 'r');
      const headHeld = head();
      rig.pose(1, 0.17, 0);
      scene.updateMatrixWorld(true);
      // Swinging through, the hand goes up past where it held the baton, half an arm above the shoulder, and the arm
      // all but straightens.
      const shoulder = scene.getObjectByName('upperarm_r')!.getWorldPosition(new THREE.Vector3());
      expect(grip(scene, 'r').y).toBeGreaterThan(held.y + 0.15);
      expect(grip(scene, 'r').y).toBeGreaterThan(shoulder.y + 0.5 * arm());
      expect(bend(scene, 'r')).toBeLessThan(0.6);
      expect(head().y).toBeCloseTo(headHeld.y, 2);
      rig.pose(1, 5, 0);
      scene.updateMatrixWorld(true);
      // Relaxed, the thrower stands up straight, the hand hanging by the side.
      expect(head().y).toBeGreaterThan(headHeld.y + 0.1);
      expect(grip(scene, 'r').y).toBeLessThan(model.skeleton.hips + 0.05);
    });
  });

  it('takes its stance as a pull starts: dips, swings the other arm out, the baton still in the fist (issue #234)', async () => {
    await withThrower(id, (scene, rig) => {
      const shoulder = scene.getObjectByName('upperarm_l')!;
      const elbow = () => scene.getObjectByName('forearm_r')!.getWorldPosition(new THREE.Vector3());
      const head = () => scene.getObjectByName('head')!.getWorldPosition(new THREE.Vector3());
      // In the stance, and popping past it on the first frame of a pull.
      for (const [crouch, stance] of [
        [0, 1],
        [1, 1],
        [0, 1.3],
        [1, 1.3],
      ]) {
        rig.pose(crouch, null, 0);
        scene.updateMatrixWorld(true);
        const hanging = grip(scene, 'l');
        const held = grip(scene, 'r');
        const elbowHeld = elbow();
        const headHeld = head();
        rig.pose(crouch, null, stance);
        scene.updateMatrixWorld(true);
        // The head, which fills the view from behind, dips down and forward.
        expect(head().y).toBeLessThan(headHeld.y - 0.04);
        expect(head().z).toBeLessThan(headHeld.z - 0.02);
        const out = grip(scene, 'l');
        const shoulderAt = shoulder.getWorldPosition(new THREE.Vector3());
        // Out to the left side and up in front: a change seen at a glance from behind.
        expect(out.distanceTo(hanging)).toBeGreaterThan(0.5 * arm());
        expect(out.x).toBeLessThan(shoulderAt.x - 0.4 * arm());
        expect(out.z).toBeLessThan(shoulderAt.z - 0.3 * arm());
        // The fist holds the baton where it did; only the elbow cocks out.
        expect(grip(scene, 'r').distanceTo(held)).toBeLessThan(0.01);
        expect(elbow().distanceTo(elbowHeld)).toBeGreaterThan(0.03);
      }
    });
  });

  it('folds its arms across its belly to watch, and claps with its hands together in front', async () => {
    await withThrower(id, (scene, rig) => {
      rig.watch(null);
      scene.updateMatrixWorld(true);
      for (const side of ['l', 'r'] as const) {
        const hand = grip(scene, side);
        const shoulder = scene.getObjectByName(`upperarm_${side}`)!.getWorldPosition(new THREE.Vector3());
        // Near the middle, well in front of the shoulders, below them, the elbow bent.
        expect(Math.abs(hand.x)).toBeLessThan(0.08);
        expect(hand.z).toBeLessThan(shoulder.z - 0.4 * arm());
        expect(hand.y).toBeLessThan(shoulder.y - 0.1);
        expect(bend(scene, side)).toBeGreaterThan(1);
      }
      // The right forearm lies over the left.
      expect(grip(scene, 'r').z).toBeLessThan(grip(scene, 'l').z);
      rig.watch({ lift: 1, closed: 1 });
      scene.updateMatrixWorld(true);
      expect(grip(scene, 'r').distanceTo(grip(scene, 'l'))).toBeLessThan(0.1);
      rig.watch({ lift: 1, closed: 0 });
      scene.updateMatrixWorld(true);
      expect(grip(scene, 'r').distanceTo(grip(scene, 'l'))).toBeGreaterThan(0.25);
    });
  });

  it('draws the model, not the code-built parts', async () => {
    await withThrower(id, (scene) => {
      const drawn = new Set<THREE.BufferGeometry>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) drawn.add(o.geometry);
      });
      for (const name of PART_NAMES) {
        model.parts[name].traverse((o) => {
          if (o instanceof THREE.Mesh) expect(drawn.has(o.geometry)).toBe(true);
        });
      }
      // The code-built characters are made of three.js shapes; the model has none at all.
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) expect(o.geometry.type).toBe('BufferGeometry');
      });
    });
  });
});

it.each(MODELLED)('draws the code-built %s while no model has loaded', async (id) => {
  await withThrower(id, (scene) => {
    const types = new Set<string>();
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) types.add(o.geometry.type);
    });
    expect([...types].some((type) => type !== 'BufferGeometry')).toBe(true);
  });
});

/** A model's scene with every part and marker at `at`'s position for it (else the origin), but those `without`. */
function sceneOf(without: string[], at: Record<string, [number, number, number]> = {}) {
  const scene = new THREE.Group();
  for (const name of [...PART_NAMES, ...MARKER_NAMES].filter((n) => !without.includes(n))) {
    const node = MARKER_NAMES.includes(name as never)
      ? new THREE.Object3D()
      : new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
    node.name = name;
    node.position.set(...(at[name] ?? [0, 0, 0]));
    scene.add(node);
  }
  return scene;
}

it('refuses a model missing a part or a grip', () => {
  expect(() => partsOf(sceneOf(['forearm_r']))).toThrow('forearm_r');
  expect(() => partsOf(sceneOf(['grip_l']))).toThrow('grip_l');
});

it('refuses a model whose arms do not hang straight down at rest', () => {
  expect(() => partsOf(sceneOf([], { forearm_r: [0.1, -0.2, 0] }))).toThrow('r arm');
});
