import { describe, expect, it } from '@jest/globals';
import {
  BoxGeometry,
  DoubleSide,
  FrontSide,
  Group,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import {
  AIM_DITHER_COVERAGE,
  bayerThreshold,
  setThrowerDither,
} from '../ditherFade';

describe('bayerThreshold', () => {
  it('4x4で16段階の閾値を返す', () => {
    const values = new Set<number>();
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) values.add(bayerThreshold(x, y));
    }
    expect(values.size).toBe(16);
    expect(Math.min(...values)).toBeGreaterThan(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });

  it('狙い中の間引き率で約3割のピクセルが残る', () => {
    let kept = 0;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        if (bayerThreshold(x, y) < AIM_DITHER_COVERAGE) kept++;
      }
    }
    expect(kept).toBe(5);
  });
});

describe('setThrowerDither', () => {
  it('半透明にせず表面のみ描画し、影にも間引きを入れる', () => {
    const material = new MeshStandardMaterial({ side: DoubleSide });
    const mesh = new Mesh(new BoxGeometry(), material);
    mesh.castShadow = true;
    const group = new Group();
    group.add(mesh);
    setThrowerDither(group, AIM_DITHER_COVERAGE);
    expect(material.transparent).toBe(false);
    expect(material.opacity).toBe(1);
    expect(material.depthWrite).toBe(true);
    expect(material.side).toBe(FrontSide);
    expect(mesh.castShadow).toBe(true);
    expect(mesh.customDepthMaterial).toBeDefined();
    const shader = {
      uniforms: {} as Record<string, { value: number }>,
      fragmentShader:
        'void main() {\n#include <clipping_planes_fragment>\n}',
      vertexShader: '',
    };
    material.onBeforeCompile(shader as never, undefined as never);
    expect(shader.uniforms.uAimDitherCoverage.value).toBe(
      AIM_DITHER_COVERAGE,
    );
    expect(shader.fragmentShader).toContain('discard');
    setThrowerDither(group, 1);
    expect(material.side).toBe(DoubleSide);
    expect(shader.uniforms.uAimDitherCoverage.value).toBe(1);
  });
});
