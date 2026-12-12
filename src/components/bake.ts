import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Material,
  Matrix4,
  Mesh,
  Object3D,
} from 'three';

/**
 * `userData` for an object moved after it is laid out, such as a joint or a fish: `bake` keeps its transform
 * worked out every frame, and merges what hangs from it only with what else hangs from it.
 */
export const MOVES = { moves: true } as const;

/**
 * `userData` for a material whose color may be painted on its mesh's vertices once baked (issue #173): meshes whose
 * materials differ only in color are then drawn as one, so a part in a new color costs no draw call.
 */
export const PAINTED = { painted: true } as const;

/** The roots `bake` has readied and not yet undone. */
const baked = new WeakSet<Object3D>();

/**
 * Readies a part of the scene that holds still once laid out, so drawing it costs less each frame (issue #142):
 *
 * - Every object's transform is worked out now, once, instead of every frame. Objects marked `MOVES` still get theirs
 *   worked out every frame.
 * - Meshes that hang from the same moving object (or from none) and look the same are drawn as one mesh: one draw
 *   call and one visibility test in place of many. Each part is merged where it is, so the scene looks the same.
 *   The meshes merged are hidden, not removed. Meshes whose materials are `PAINTED` need only look the same but for
 *   their color, which is then painted on each one's vertices.
 *
 * A mesh is merged only if merging cannot change how it is drawn: opaque, untextured, one material, mirrored by
 * nothing. Run it again after anything under `root` changes. A part baked on its own under `root` is left to its own
 * bake. Returns the function that undoes it.
 *
 * The scene's own transform must hold still too (`matrixAutoUpdate` off): an object whose transform is worked out
 * has the world transforms of everything under it worked out again as well.
 */
export function bake(root: Object3D): () => void {
  const frozen: Object3D[] = [];
  /** Meshes to merge, by what they hang from and then by how they look. */
  const parts = new Map<Object3D, Map<string, { mesh: Mesh; at: Matrix4 }[]>>();

  const visit = (object: Object3D, body: Object3D, at: Matrix4, shown: boolean) => {
    if (object !== root && baked.has(object)) return;
    if (object !== root && object.userData.moves) {
      body = object;
      at = new Matrix4();
    } else {
      object.updateMatrix();
      object.matrixAutoUpdate = false;
      frozen.push(object);
      if (object !== root) at = at.clone().multiply(object.matrix);
    }
    shown = shown && object.visible;
    const key = object instanceof Mesh && shown && body !== object ? lookOf(object, at) : null;
    if (key !== null) {
      const looks = parts.get(body) ?? new Map<string, { mesh: Mesh; at: Matrix4 }[]>();
      parts.set(body, looks);
      looks.set(key, [...(looks.get(key) ?? []), { mesh: object as Mesh, at }]);
    }
    for (const child of object.children) visit(child, body, at, shown);
  };
  visit(root, root, new Matrix4(), true);
  baked.add(root);

  const hidden: Mesh[] = [];
  const made: Mesh[] = [];
  for (const [body, looks] of parts) {
    for (const meshes of looks.values()) {
      if (meshes.length < 2) continue;
      const first = meshes[0].mesh;
      const material = (first.material as Material).clone();
      const painted = isPainted(material);
      if (painted) {
        material.color.set(0xffffff);
        material.vertexColors = true;
      }
      const merged = new Mesh(
        mergeGeometries(
          meshes.map(({ mesh, at }) => {
            const geometry = mesh.geometry.clone().applyMatrix4(at);
            if (painted) paint(geometry, (mesh.material as Material & { color: Color }).color);
            return geometry;
          }),
        ),
        material,
      );
      merged.renderOrder = first.renderOrder;
      merged.matrixAutoUpdate = false;
      body.add(merged);
      made.push(merged);
      for (const { mesh } of meshes) {
        mesh.visible = false;
        hidden.push(mesh);
      }
    }
  }

  return () => {
    baked.delete(root);
    for (const mesh of made) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as Material).dispose();
    }
    for (const mesh of hidden) mesh.visible = true;
    for (const object of frozen) object.matrixAutoUpdate = true;
  };
}

/**
 * Holds every object marked `MOVES` under `root` where it is now (`held`), or has its transform worked out every frame
 * again. A moving object has its world transform, and those of everything hanging from it, worked out every frame,
 * whether it moved or not: held, a part standing still costs nothing to keep in place (issue #243). What is done to a
 * held object shows only once it is let go.
 */
export function holdMoving(root: Object3D, held: boolean): void {
  root.traverse((object) => {
    if (!object.userData.moves) return;
    if (held) object.updateMatrix();
    object.matrixAutoUpdate = !held;
  });
}

/**
 * What a mesh, placed by `at` in what it hangs from, must share with others to be merged with them; null if it
 * cannot be merged.
 */
function lookOf(mesh: Mesh, at: Matrix4): string | null {
  const { geometry, material } = mesh;
  if (mesh.type !== 'Mesh' || !mesh.frustumCulled || Array.isArray(material)) return null;
  if (material.transparent || Object.values(material).some((v) => (v as { isTexture?: boolean } | null)?.isTexture)) {
    return null;
  }
  // A mirrored mesh is drawn with its faces turned the other way, which merging would not do.
  if (at.determinant() <= 0) return null;
  if (geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity) return null;
  if (Object.keys(geometry.morphAttributes).length > 0) return null;
  const attributes = Object.entries(geometry.attributes).sort(([a], [b]) => (a < b ? -1 : 1));
  if (attributes.some(([, a]) => !(a instanceof BufferAttribute))) return null;
  const { uuid: _uuid, ...look } = material.toJSON();
  // A painted material's color goes on the vertices, so it need not match.
  if (isPainted(material)) delete look.color;
  return JSON.stringify([
    look,
    mesh.renderOrder,
    geometry.index !== null,
    attributes.map(([name, a]) => [name, a.itemSize, a.normalized, a.array.constructor.name]),
  ]);
}

const isPainted = (material: Material): material is Material & { color: Color } =>
  material.userData.painted === true && (material as { color?: unknown }).color instanceof Color;

/** Gives every vertex of `geometry` the color `color`. */
function paint(geometry: BufferGeometry, color: Color) {
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([color.r, color.g, color.b], i * 3);
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
}

/** One geometry holding all of `geometries`, which share their attributes and are all indexed or all not. */
function mergeGeometries(geometries: BufferGeometry[]): BufferGeometry {
  const merged = new BufferGeometry();
  const first = geometries[0];
  for (const name of Object.keys(first.attributes)) {
    const parts = geometries.map((g) => g.getAttribute(name) as BufferAttribute);
    const array = new (parts[0].array.constructor as Float32ArrayConstructor)(
      parts.reduce((n, p) => n + p.array.length, 0),
    );
    let offset = 0;
    for (const p of parts) {
      array.set(p.array, offset);
      offset += p.array.length;
    }
    merged.setAttribute(name, new BufferAttribute(array, parts[0].itemSize, parts[0].normalized));
  }
  if (first.index !== null) {
    const index: number[] = [];
    let base = 0;
    for (const g of geometries) {
      for (const i of g.index!.array) index.push(base + i);
      base += g.getAttribute('position').count;
    }
    merged.setIndex(index);
  }
  for (const g of geometries) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}
