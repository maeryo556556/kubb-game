import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { act, createRoot, extend } from '@react-three/fiber';
import { readFileSync } from 'fs';
import { join } from 'path';
import { createRef } from 'react';
import * as THREE from 'three';

import { CHARACTERS } from '../../game/characters';
import { releaseHeight } from '../../game/court';
import { MARKER_NAMES, ModelParts, PART_NAMES, PartName, clearModel, parseModel, partsOf, setModel } from '../thrower/model';
import { ThrowerModel, ThrowerRig, handOffset } from '../ThrowerModel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
extend(THREE as unknown as Parameters<typeof extend>[0]);

/** The viking's model, as tools/blender/chibi/viking.py writes it. */
const VIKING_GLB = join(__dirname, '../../../assets/models/viking.glb');
const readGlb = () => {
  const bytes = readFileSync(VIKING_GLB);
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

/** Lays out a viking with nothing drawn, and hands its scene and rig to `look`. */
async function withViking(look: (scene: THREE.Scene, rig: ThrowerRig) => void) {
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
    root.render(<ThrowerModel character={CHARACTERS.viking} rig={rig} />);
  });
  scene!.updateMatrixWorld(true);
  look(scene!, rig.current!);
  await act(async () => root.unmount());
}

describe('the viking designed afresh in Blender (issue #206)', () => {
  let model: ModelParts;
  beforeAll(async () => {
    model = await parseModel(readGlb());
    setModel('viking', model);
  });
  afterAll(() => clearModel('viking'));

  const box = (name: PartName) => new THREE.Box3().setFromObject(model.parts[name]);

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
    await withViking((scene, rig) => {
      for (const crouch of [0, 0.5, 1]) {
        rig.pose(crouch, null);
        scene.updateMatrixWorld(true);
        // The model stands `handOffset` from the hand position; the hand must be there, at the release height.
        const offset = handOffset(CHARACTERS.viking, crouch);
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
    await withViking((scene, rig) => {
      const head = () => scene.getObjectByName('head')!.getWorldPosition(new THREE.Vector3());
      rig.pose(1, null);
      scene.updateMatrixWorld(true);
      const held = grip(scene, 'r');
      const headHeld = head();
      rig.pose(1, 0.17);
      scene.updateMatrixWorld(true);
      // Swinging through, the hand goes up past where it held the baton and the arm all but straightens.
      expect(grip(scene, 'r').y).toBeGreaterThan(held.y + 0.3);
      expect(bend(scene, 'r')).toBeLessThan(0.6);
      expect(head().y).toBeCloseTo(headHeld.y, 2);
      rig.pose(1, 5);
      scene.updateMatrixWorld(true);
      // Relaxed, he stands up straight, the hand hanging by his side.
      expect(head().y).toBeGreaterThan(headHeld.y + 0.1);
      expect(grip(scene, 'r').y).toBeLessThan(model.skeleton.hips + 0.05);
    });
  });

  it('folds its arms across its belly to watch, and claps with its hands together in front', async () => {
    await withViking((scene, rig) => {
      rig.watch(null);
      scene.updateMatrixWorld(true);
      for (const side of ['l', 'r'] as const) {
        const hand = grip(scene, side);
        const shoulder = scene.getObjectByName(`upperarm_${side}`)!.getWorldPosition(new THREE.Vector3());
        // Near the middle, well in front of the shoulders, below them, the elbow bent.
        expect(Math.abs(hand.x)).toBeLessThan(0.08);
        expect(hand.z).toBeLessThan(shoulder.z - 0.18);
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
    await withViking((scene) => {
      const drawn = new Set<THREE.BufferGeometry>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) drawn.add(o.geometry);
      });
      for (const name of PART_NAMES) {
        model.parts[name].traverse((o) => {
          if (o instanceof THREE.Mesh) expect(drawn.has(o.geometry)).toBe(true);
        });
      }
      // The code-built viking's torso is a cylinder; the model's has no three.js shapes at all.
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) expect(o.geometry.type).toBe('BufferGeometry');
      });
    });
  });
});

it('draws the code-built viking while no model has loaded', async () => {
  await withViking((scene) => {
    const types = new Set<string>();
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) types.add(o.geometry.type);
    });
    expect(types.has('CylinderGeometry')).toBe(true);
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
