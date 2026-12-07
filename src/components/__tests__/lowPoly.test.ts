import { describe, expect, it } from '@jest/globals';
import { BufferGeometry, Vector3 } from 'three';

import { bend, facets, fringe, loft, roundSection, sweep, tube } from '../thrower/lowPoly';

/** The volume a closed surface holds: positive when its faces point out, negative when they point in. */
function volume(geometry: BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex()!.array;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(position, index[i]);
    b.fromBufferAttribute(position, index[i + 1]);
    c.fromBufferAttribute(position, index[i + 2]);
    sum += a.dot(b.clone().cross(c)) / 6;
  }
  return sum;
}

const line = (to: Vector3, count: number) => bend(new Vector3(), to.clone().multiplyScalar(0.5), to, count);

describe('low-poly shapes', () => {
  it('sweeps a capped tube whose faces point out, whichever way it runs', () => {
    for (const to of [new Vector3(0, 1, 0), new Vector3(1, 0, 0), new Vector3(0, -1, 0.2).normalize(), new Vector3(0, 0, -1)]) {
      const geometry = tube(line(to, 4), [0.2, 0.2, 0.2, 0.2], 6, new Vector3(0, 0.3, 1).normalize());
      // A hexagonal prism, radius 0.2 and 1 long.
      expect(volume(geometry)).toBeCloseTo(((3 * Math.sqrt(3)) / 2) * 0.04, 3);
    }
  });

  it('closes a tube tapering to a point', () => {
    expect(volume(tube(line(new Vector3(0, 1, 0), 5), [0.2, 0.15, 0.1, 0.05, 0], 5))).toBeGreaterThan(0);
  });

  it('sweeps any section anticlockwise into an outward solid', () => {
    const square: [number, number][] = [
      [0.1, -0.1],
      [0.1, 0.1],
      [-0.1, 0.1],
      [-0.1, -0.1],
    ];
    expect(volume(sweep(line(new Vector3(0, 0, -1), 3), () => square))).toBeCloseTo(0.04, 5);
  });

  it('joins rows into a ring', () => {
    const rows = Array.from({ length: 24 }, (_, j) => {
      const angle = (2 * Math.PI * j) / 24;
      return roundSection(0.1, 8).map(
        ([s, u]) => new Vector3((1 - s) * Math.sin(angle), u, (1 - s) * Math.cos(angle)),
      );
    });
    // About a torus of radii 1 and 0.1: 2π² R r².
    expect(volume(loft(rows, { around: true }))).toBeCloseTo(2 * Math.PI ** 2 * 0.01 * 0.9, 1);
  });

  it('hangs a jagged fringe of closed, outward faces, the same every time', () => {
    const shape = { radius: 0.2, thickness: 0.04, teeth: 9, long: 0.08, short: 0.04, flare: 0.03 };
    const geometry = fringe(shape);
    expect(volume(geometry)).toBeGreaterThan(0);
    expect(geometry.getAttribute('position').array).toEqual(fringe(shape).getAttribute('position').array);
    geometry.computeBoundingBox();
    // The long points hang lower than the short ones.
    expect(geometry.boundingBox!.min.y).toBeLessThan(-shape.short);
  });

  it('gives a smooth-shaded shape flat facets, keeping its shape and its index so that bake can merge it', () => {
    const smooth = tube(line(new Vector3(0, 1, 0), 4), [0.2, 0.2, 0.2, 0.2], 6);
    const flat = facets(smooth.clone());
    expect(flat.getIndex()).not.toBeNull();
    expect(volume(flat)).toBeCloseTo(volume(smooth), 6);
    expect(Object.keys(flat.attributes).sort()).toEqual(Object.keys(smooth.attributes).sort());
    // Every face's three corners share its own normal, square to the face.
    const position = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    const index = flat.getIndex()!.array;
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < index.length; i += 3) {
      a.fromBufferAttribute(position, index[i]);
      b.fromBufferAttribute(position, index[i + 1]);
      c.fromBufferAttribute(position, index[i + 2]);
      const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      for (const k of [0, 1, 2]) expect(n.fromBufferAttribute(normal, index[i + k]).dot(face)).toBeCloseTo(1, 5);
    }
  });
});
