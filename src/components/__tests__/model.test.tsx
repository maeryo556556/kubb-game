import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { act, createRoot, extend } from '@react-three/fiber';
import { readFileSync } from 'fs';
import { join } from 'path';
import { createRef } from 'react';
import * as THREE from 'three';

import { CHARACTERS } from '../../game/characters';
import { ModelParts, PART_NAMES, PartName, clearModel, parseModel, partsOf, setModel } from '../thrower/model';
import { ARM, HALF_WIDTH, HEAD, LEG, SHOULDER_Y, TORSO } from '../thrower/rig';
import { ThrowerModel, ThrowerRig } from '../ThrowerModel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
extend(THREE as unknown as Parameters<typeof extend>[0]);

const VIKING_GLB = join(__dirname, '../../../assets/models/viking.glb');
const readGlb = () => {
  const bytes = readFileSync(VIKING_GLB);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

const SHIN = 0.3;
const SHOULDER_X = HALF_WIDTH.barrel + ARM.radius;
/** Where `ThrowerModel` puts each joint at rest: the pivots the throwing animation turns. */
const JOINTS: Record<PartName, [number, number, number]> = {
  head: [0, HEAD.y, 0],
  torso: [0, TORSO.bottom, 0],
  arm_l: [-SHOULDER_X, SHOULDER_Y, 0],
  arm_r: [SHOULDER_X, SHOULDER_Y, 0],
  thigh_l: [-LEG.spread, SHIN, 0],
  thigh_r: [LEG.spread, SHIN, 0],
  shin_l: [-LEG.spread, 0, 0],
  shin_r: [LEG.spread, 0, 0],
  foot_l: [-LEG.spread, 0, 0],
  foot_r: [LEG.spread, 0, 0],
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

describe('the viking made in Blender (issue #197)', () => {
  let model: ModelParts;
  beforeAll(async () => {
    model = await parseModel(readGlb());
    setModel('viking', model);
  });
  afterAll(() => clearModel('viking'));

  it('has every part the throwing animation moves, each with its joint where the code-built one is', () => {
    for (const name of PART_NAMES) {
      expect(model.parts[name].children.length).toBeGreaterThan(0);
      model.joints[name].forEach((at, i) => expect(at).toBeCloseTo(JOINTS[name][i], 4));
    }
  });

  it('models each part hanging from its joint', () => {
    const box = (name: PartName) => new THREE.Box3().setFromObject(model.parts[name]);
    // The arms hang straight down from the shoulder to the hand.
    for (const arm of ['arm_l', 'arm_r'] as const) {
      expect(box(arm).min.y).toBeCloseTo(-(ARM.length + ARM.hand), 1);
      expect(box(arm).max.y).toBeLessThan(0.1);
    }
    // The head is centred on its middle, the helmet's horns above it and the beard below.
    expect(box('head').getCenter(new THREE.Vector3()).x).toBeCloseTo(0, 2);
    expect(box('head').min.y).toBeLessThan(-HEAD.radius);
    expect(box('head').max.y).toBeGreaterThan(HEAD.radius);
    // The shin stands up from the ankle to the knee, and the thigh from the knee.
    expect(box('shin_l').min.y).toBeGreaterThan(-0.01);
    expect(box('shin_l').max.y).toBeCloseTo(SHIN + 0.06, 1);
    expect(box('thigh_l').max.y).toBeCloseTo(LEG.length - SHIN, 2);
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

  it('hangs each part from the joint that moves it, and moves it with the throw', async () => {
    await withViking((scene, rig) => {
      const at = (name: PartName) => scene.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
      for (const name of PART_NAMES) {
        expect(at(name).toArray().map((x) => Number(x.toFixed(4)))).toEqual(JOINTS[name].map((x) => Number(x.toFixed(4))));
      }
      // Crouched and swinging through: the throwing arm swings the hand up past where it held the baton, though the
      // shoulder drops with the upper body, and so does the head.
      const hand = () => scene.getObjectByName('arm_r')!.localToWorld(new THREE.Vector3(0, -ARM.length, 0));
      const before = hand();
      const headBefore = at('head');
      rig.pose(1, 0.17);
      scene.updateMatrixWorld(true);
      expect(hand().y).toBeGreaterThan(before.y + 0.1);
      expect(at('head').y).toBeLessThan(headBefore.y - 0.1);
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

it('refuses a model missing a part', () => {
  const scene = new THREE.Group();
  for (const name of PART_NAMES.filter((n) => n !== 'arm_r')) {
    const node = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
    node.name = name;
    scene.add(node);
  }
  expect(() => partsOf(scene)).toThrow('arm_r');
});
