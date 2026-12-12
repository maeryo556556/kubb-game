import { describe, expect, test } from '@jest/globals';
import * as THREE from 'three';
import { AIM_OPACITY, setThrowerOpacity } from '../aimOpacity';

function makeThrower() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xff0000 }),
  );
  body.castShadow = true;
  const mark = new THREE.Mesh(
    new THREE.CircleGeometry(0.5),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5 }),
  );
  group.add(body, mark);
  return { group, body, mark };
}

describe('setThrowerOpacity', () => {
  test('fades every part while aiming and restores it afterwards', () => {
    const { group, body, mark } = makeThrower();
    setThrowerOpacity(group, AIM_OPACITY);
    const bodyMat = body.material as THREE.MeshStandardMaterial;
    const markMat = mark.material as THREE.MeshBasicMaterial;
    expect(bodyMat.opacity).toBeCloseTo(AIM_OPACITY);
    expect(bodyMat.transparent).toBe(true);
    expect(bodyMat.depthWrite).toBe(false);
    expect(body.castShadow).toBe(false);
    expect(markMat.opacity).toBeCloseTo(0.5 * AIM_OPACITY);
    setThrowerOpacity(group, 1);
    expect(bodyMat.opacity).toBe(1);
    expect(bodyMat.transparent).toBe(false);
    expect(bodyMat.depthWrite).toBe(true);
    expect(body.castShadow).toBe(true);
    expect(markMat.opacity).toBe(0.5);
    expect(markMat.transparent).toBe(true);
  });
});
