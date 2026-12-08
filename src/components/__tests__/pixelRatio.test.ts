import { describe, expect, it } from '@jest/globals';
import { Platform } from 'react-native';
import { Camera, Scene, Vector2 } from 'three';

import { MAX_PIXEL_RATIO, capPixelRatio } from '../pixelRatio';

/**
 * A stand-in for three's renderer on a page's canvas of `width`×`height` CSS pixels, as @react-three/fiber's native
 * canvas leaves it: the renderer and the page's canvas both sized at the screen's pixel ratio, `screen`.
 */
function renderer(width: number, height: number, screen: number) {
  const canvas = { width: width * screen, height: height * screen };
  let ratio = screen;
  /** The page canvas' size each time a frame is drawn. */
  const frames: { width: number; height: number }[] = [];
  const gl = {
    getContext: () => ({ canvas }) as unknown as WebGL2RenderingContext,
    getPixelRatio: () => ratio,
    setPixelRatio: (value: number) => void (ratio = value),
    getDrawingBufferSize: (out: Vector2) => out.set(Math.floor(width * ratio), Math.floor(height * ratio)),
    render: (_scene: Scene, _camera: Camera) => void frames.push({ ...canvas }),
  };
  return { gl, canvas, frames };
}

describe('capPixelRatio (issue #218)', () => {
  it('runs on the web', () => {
    expect(Platform.OS).toBe('web');
  });

  it("draws an iPhone's 3 device pixels per CSS pixel at 2", () => {
    const { gl, canvas, frames } = renderer(390, 844, 3);
    capPixelRatio(gl);
    expect(gl.getPixelRatio()).toBe(MAX_PIXEL_RATIO);
    gl.render(new Scene(), new Camera());
    expect(frames).toEqual([{ width: 780, height: 1688 }]);
    expect(canvas).toEqual({ width: 780, height: 1688 });
  });

  it('keeps the cap when the screen ratio is passed again, and the canvas sized to it when resized at 3', () => {
    const { gl, canvas, frames } = renderer(390, 844, 3);
    capPixelRatio(gl);
    gl.setPixelRatio(3);
    // expo-gl sizing the page's canvas at the screen's ratio after a layout change.
    canvas.width = 1170;
    canvas.height = 2532;
    gl.render(new Scene(), new Camera());
    expect(gl.getPixelRatio()).toBe(MAX_PIXEL_RATIO);
    expect(frames).toEqual([{ width: 780, height: 1688 }]);
  });

  it('leaves a screen of 2 or less as it is', () => {
    for (const screen of [1, 1.5, 2]) {
      const { gl, frames } = renderer(390, 844, screen);
      capPixelRatio(gl);
      gl.render(new Scene(), new Camera());
      expect(gl.getPixelRatio()).toBe(screen);
      expect(frames).toEqual([{ width: Math.floor(390 * screen), height: Math.floor(844 * screen) }]);
    }
  });
});
