import * as THREE from 'three';

/** Opacity of the thrower while the player is pulling back to aim. */
export const AIM_OPACITY = 0.22;

/**
 * Scale every material under `group` to `opacity` of its authored value.
 * Original opacity / transparency / depth-write / shadow flags are kept
 * in userData so restoring opacity 1 returns the model exactly as
 * authored (some parts, e.g. the slip mark, start out translucent).
 */
export function setThrowerOpacity(group: THREE.Group, opacity: number): void {
  const faded = opacity < 0.999;
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.aimBaseCastShadow === undefined) {
      mesh.userData.aimBaseCastShadow = mesh.castShadow;
    }
    mesh.castShadow = faded ? false : mesh.userData.aimBaseCastShadow;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      const mat = material as THREE.MeshStandardMaterial;
      if (mat.userData.aimBaseOpacity === undefined) {
        mat.userData.aimBaseOpacity = mat.opacity;
        mat.userData.aimBaseTransparent = mat.transparent;
        mat.userData.aimBaseDepthWrite = mat.depthWrite;
      }
      mat.transparent = faded ? true : mat.userData.aimBaseTransparent;
      mat.depthWrite = faded ? false : mat.userData.aimBaseDepthWrite;
      mat.opacity = mat.userData.aimBaseOpacity * opacity;
    }
  });
}
