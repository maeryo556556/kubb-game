import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { act, createRoot, extend } from '@react-three/fiber';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ReactNode, createRef } from 'react';
import * as THREE from 'three';

import { CHARACTERS, CharacterId } from '../../game/characters';
import {
  MADE_IN_BLENDER,
  ModelParts,
  PART_NAMES,
  PartName,
  checkJoints,
  clearModel,
  parseModel,
  partsOf,
  restJoints,
  setModel,
} from '../thrower/model';
import { ARM, HEAD, LEG, SHIN } from '../thrower/rig';
import { ThrowerHead, ThrowerModel, ThrowerRig } from '../ThrowerModel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
extend(THREE as unknown as Parameters<typeof extend>[0]);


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

/** Lays out `element` with nothing drawn, and hands its scene to `look`. */
async function laidOut(element: ReactNode, look: (scene: THREE.Scene) => void) {
  const canvas = { style: {}, width: 1, height: 1, addEventListener() {}, removeEventListener() {} };
  const root = createRoot(canvas as unknown as HTMLCanvasElement);
  let scene: THREE.Scene | null = null;
  await act(async () => {
    await root.configure({
      gl: noRenderer as never,
      frameloop: 'never',
      size: { width: 1, height: 1, top: 0, left: 0 },
      onCreated: (state) => void (scene = state.scene),
    });
    root.render(element);
  });
  scene!.updateMatrixWorld(true);
  look(scene!);
  await act(async () => root.unmount());
}

/** The geometries of the meshes in `scene`. */
function drawnGeometries(scene: THREE.Object3D): Set<THREE.BufferGeometry> {
  const drawn = new Set<THREE.BufferGeometry>();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) drawn.add(o.geometry);
  });
  return drawn;
}

describe.each(MADE_IN_BLENDER)('the %s made in Blender (issues #197, #201)', (id) => {
  const character = CHARACTERS[id];
  const JOINTS = restJoints(character.body);
  let model: ModelParts;
  beforeAll(async () => {
    model = await parseModel(readGlb(id));
    setModel(id, model);
  });
  afterAll(() => clearModel(id));

  it('has every part the throwing animation moves, each with its joint where the code-built one is', () => {
    for (const name of PART_NAMES) {
      expect(model.parts[name].children.length).toBeGreaterThan(0);
      model.joints[name].forEach((at, i) => expect(at).toBeCloseTo(JOINTS[name][i], 4));
    }
    expect(() => checkJoints(model, character.body)).not.toThrow();
  });

  it('models each part hanging from its joint', () => {
    const box = (name: PartName) => new THREE.Box3().setFromObject(model.parts[name]);
    // The arms hang straight down from the shoulder to the hand.
    for (const arm of ['arm_l', 'arm_r'] as const) {
      expect(box(arm).min.y).toBeCloseTo(-(ARM.length + ARM.hand), 1);
      expect(box(arm).max.y).toBeLessThan(0.1);
    }
    // The head is centred on its middle, with hair or headwear over it.
    expect(box('head').getCenter(new THREE.Vector3()).x).toBeCloseTo(0, 1);
    expect(box('head').min.y).toBeLessThan(-HEAD.radius * 0.9);
    expect(box('head').max.y).toBeGreaterThan(HEAD.radius);
    // The shin stands up from the ankle to the knee, and the thigh from the knee.
    expect(box('shin_l').min.y).toBeGreaterThan(-0.01);
    expect(box('shin_l').max.y).toBeCloseTo(SHIN + 0.06, 1);
    // The feet stand on the ground, toe forward.
    expect(box('foot_l').min.y).toBeCloseTo(0, 2);
    expect(box('foot_l').min.z).toBeLessThan(-0.1);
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
    const rig = createRef<ThrowerRig>();
    await laidOut(<ThrowerModel character={character} rig={rig} />, (scene) => {
      const at = (name: PartName) => scene.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
      for (const name of PART_NAMES) {
        expect(at(name).toArray().map((x) => Number(x.toFixed(4)))).toEqual(JOINTS[name].map((x) => Number(x.toFixed(4))));
      }
      // Crouched and swinging through: the throwing arm swings the hand up past where it held the baton, though the
      // shoulder drops with the upper body, and so does the head.
      const hand = () => scene.getObjectByName('arm_r')!.localToWorld(new THREE.Vector3(0, -ARM.length, 0));
      const before = hand();
      const headBefore = at('head');
      rig.current!.pose(1, 0.17);
      scene.updateMatrixWorld(true);
      expect(hand().y).toBeGreaterThan(before.y + 0.1);
      expect(at('head').y).toBeLessThan(headBefore.y - 0.1);
    });
  });

  it('draws the model, not the code-built parts', async () => {
    await laidOut(<ThrowerModel character={character} />, (scene) => {
      const drawn = drawnGeometries(scene);
      for (const name of PART_NAMES) {
        model.parts[name].traverse((o) => {
          if (o instanceof THREE.Mesh) expect(drawn.has(o.geometry)).toBe(true);
        });
      }
      // The code-built parts are three.js shapes; the model's are plain geometries.
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) expect(o.geometry.type).toBe('BufferGeometry');
      });
    });
  });

  it("draws the model's head as the icon on the team select and the status card", async () => {
    await laidOut(<ThrowerHead character={character} />, (scene) => {
      const drawn = drawnGeometries(scene);
      model.parts.head.traverse((o) => {
        if (o instanceof THREE.Mesh) expect(drawn.has(o.geometry)).toBe(true);
      });
      expect(drawn.size).toBe(model.parts.head.children.length);
    });
  });
});

it('refuses a model made for a torso of another width, whose arms would hang off the shoulders', async () => {
  // The dad is a barrel, the mum slim: her shoulders are closer together.
  const papa = await parseModel(readGlb('papa'));
  expect(() => checkJoints(papa, 'barrel')).not.toThrow();
  expect(() => checkJoints(papa, 'slim')).toThrow('arm_l');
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
