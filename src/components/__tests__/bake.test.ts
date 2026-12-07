import { describe, expect, it } from '@jest/globals';
import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from 'three';

import { MOVES, PAINTED, bake } from '../bake';

const box = (color: string, x: number, options: { transparent?: boolean } = {}) => {
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color, ...options }));
  mesh.position.x = x;
  return mesh;
};

/** The corners of every box drawn under `root`, in the world, as they are drawn. */
function drawnCorners(root: Object3D): string[] {
  root.updateMatrixWorld(true);
  const corners: string[] = [];
  root.traverseVisible((o) => {
    if (!(o instanceof Mesh)) return;
    const position = o.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const v = new Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      corners.push(`${(o.material as MeshBasicMaterial).color.getHexString()} ${v.toArray().map((n) => n.toFixed(3))}`);
    }
  });
  return corners.sort();
}

const drawnMeshes = (root: Object3D) => {
  let n = 0;
  root.traverseVisible((o) => void (o instanceof Mesh && n++));
  return n;
};

describe('bake', () => {
  it('draws boxes that look the same as one mesh, where they were', () => {
    const root = new Group();
    const lifted = new Group();
    lifted.position.y = 2;
    lifted.rotation.z = 0.5;
    lifted.add(box('#ff0000', 1), box('#00ff00', 2));
    root.add(box('#ff0000', -1), box('#ff0000', 0), lifted);
    const before = drawnCorners(root);

    bake(root);

    expect(drawnMeshes(root)).toBe(2);
    expect(drawnCorners(root)).toEqual(before);
  });

  it('draws painted meshes of different colors as one, each part keeping its color on its vertices', () => {
    const painted = (color: string, x: number) => {
      const mesh = box(color, x);
      (mesh.material as MeshStandardMaterial).userData = PAINTED;
      return mesh;
    };
    const root = new Group();
    root.add(painted('#ff0000', 0), painted('#0000ff', 2), box('#00ff00', 4), box('#ffff00', 6));
    bake(root);
    expect(drawnMeshes(root)).toBe(3);

    const merged = root.children.find((o) => o.visible && o instanceof Mesh && o.geometry.getAttribute('color'))!;
    const { geometry, material } = merged as Mesh;
    expect((material as MeshStandardMaterial).vertexColors).toBe(true);
    expect((material as MeshStandardMaterial).color.getHexString()).toBe('ffffff');
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    const expected = (x: number) => new Color(x < 1 ? '#ff0000' : '#0000ff');
    for (let i = 0; i < position.count; i++) {
      expect(new Color().fromBufferAttribute(color, i).equals(expected(position.getX(i)))).toBe(true);
    }
  });

  it('leaves see-through meshes as they are', () => {
    const root = new Group();
    root.add(box('#ffffff', 0, { transparent: true }), box('#ffffff', 1, { transparent: true }));
    bake(root);
    expect(drawnMeshes(root)).toBe(2);
  });

  it('keeps what moves moving, with what hangs from it', () => {
    const root = new Group();
    const arm = new Group();
    arm.userData = MOVES;
    arm.add(box('#0000ff', 0), box('#0000ff', 1));
    root.add(box('#0000ff', 5), arm);
    bake(root);
    expect(drawnMeshes(root)).toBe(2);

    arm.rotation.y = Math.PI / 2;
    const turned = new Group();
    turned.rotation.y = Math.PI / 2;
    turned.add(box('#0000ff', 0), box('#0000ff', 1));
    const expected = new Group();
    expected.add(box('#0000ff', 5), turned);
    expect(drawnCorners(root)).toEqual(drawnCorners(expected));
  });

  it('holds still what does not move, until undone', () => {
    const root = new Group();
    const still = box('#ffffff', 0);
    root.add(still);
    const undo = bake(root);
    still.position.x = 3;
    root.updateMatrixWorld(true);
    expect(still.matrixWorld.elements[12]).toBe(0);

    undo();
    root.updateMatrixWorld(true);
    expect(still.matrixWorld.elements[12]).toBe(3);
    expect(drawnMeshes(root)).toBe(1);
    expect(root.children).toEqual([still]);
  });

  it('leaves a part baked on its own to its own bake', () => {
    const root = new Group();
    const part = new Group();
    part.add(box('#00ff00', 0), box('#00ff00', 1));
    root.add(box('#00ff00', 5), part);
    const before = drawnCorners(root);
    const undoPart = bake(part);
    bake(root);
    expect(drawnMeshes(root)).toBe(2);
    expect(drawnCorners(root)).toEqual(before);

    undoPart();
    expect(drawnMeshes(root)).toBe(3);
    expect(drawnCorners(root)).toEqual(before);
  });
});
