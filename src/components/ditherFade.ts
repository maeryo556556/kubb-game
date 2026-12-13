import {
  FrontSide,
  Material,
  Mesh,
  MeshDepthMaterial,
  Object3D,
  RGBADepthPacking,
  Side,
} from 'three';

// 狙い中は投擲キャラが視界を塞がないよう、スクリーンドア（ディザード）
// フェードで間引く。半透明ブレンドと違い不透明のままピクセルを捨てるので、
// 裏側の顔などが透けて見えない。coverage は描くピクセルの割合。
// 従来の opacity 0.22 より少し濃い 0.3 にして、狙い中でも立ち位置や
// 向きが分かる視認性を確保する。
export const AIM_DITHER_COVERAGE = 0.3;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** 4x4 Bayer 行列の閾値（0..1）。coverage がこれ以上ならそのピクセルを描く。 */
export function bayerThreshold(x: number, y: number): number {
  return (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
}

type Uniform = { value: number };

const uniforms = new WeakMap<Material, Uniform>();
const baseSides = new WeakMap<Material, Side>();

const DITHER_GLSL = `
uniform float uAimDitherCoverage;
float aimBayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
float aimBayer4(vec2 a) {
  return aimBayer2(0.5 * a) * 0.25 + aimBayer2(a);
}
`;

const DITHER_DISCARD = `
  if (aimBayer4(gl_FragCoord.xy) + 0.03125 >= uAimDitherCoverage) discard;
`;

function installDither(material: Material): Uniform {
  const existing = uniforms.get(material);
  if (existing) return existing;
  const uniform: Uniform = { value: 1 };
  uniforms.set(material, uniform);
  baseSides.set(material, material.side);
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uAimDitherCoverage = uniform;
    shader.fragmentShader =
      DITHER_GLSL +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>' + DITHER_DISCARD,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => previousKey() + '|aim-dither';
  material.needsUpdate = true;
  return uniform;
}

function applyToMaterial(material: Material, coverage: number) {
  installDither(material).value = coverage;
  material.side =
    coverage < 0.999 ? FrontSide : baseSides.get(material) ?? FrontSide;
}

/**
 * 投擲キャラ全体のディザードフェード量を設定する。
 * coverage=1で通常表示、0.3で約3割のピクセルだけ描く。
 * 影も同じ間引きになるよう影用深度マテリアルにも入れる。
 */
export function setThrowerDither(group: Object3D, coverage: number) {
  const value = Math.min(1, Math.max(0, coverage));
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const material of materials) applyToMaterial(material, value);
    if (object.userData.aimDitherCast === undefined) {
      object.userData.aimDitherCast = object.castShadow;
    }
    if (!object.userData.aimDitherCast) return;
    object.castShadow = true;
    let depth = object.userData.aimDitherDepth as
      | MeshDepthMaterial
      | undefined;
    if (!depth) {
      depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      object.userData.aimDitherDepth = depth;
    }
    applyToMaterial(depth, value);
    object.customDepthMaterial = depth;
  });
}
