import type { RootState } from '@react-three/fiber/native';
import { Platform } from 'react-native';
import { Vector2 } from 'three';

/**
 * The most device pixels a 3D canvas draws per CSS pixel on the web (issue #218). An iPhone's browser reports 3,
 * which has the GPU fill 2.25 times the pixels of 2 every frame for a sharpness hardly seen on a phone's screen; the
 * match stuttered all the way through on one.
 */
export const MAX_PIXEL_RATIO = 2;

/** The parts of three's renderer `capPixelRatio` uses. */
type Renderer = Pick<
  RootState['gl'],
  'getContext' | 'getPixelRatio' | 'setPixelRatio' | 'getDrawingBufferSize' | 'render'
>;

/**
 * On the web, has a canvas draw at no more than MAX_PIXEL_RATIO device pixels per CSS pixel, from now on. Call it from
 * the canvas' `onCreated`. Elsewhere it does nothing: expo-gl draws at the screen's own pixel ratio.
 *
 * The native canvas of @react-three/fiber, which the web build uses too, takes its pixel ratio from the screen and
 * passes it to the renderer, and expo-gl sizes the page's canvas by it as well. The renderer's pixel ratio is held
 * down here, and the page's canvas is sized to what the renderer then draws, before each frame: whoever resized it
 * last, the two still agree. Its CSS size is left as it is, so the browser stretches the picture to fill it.
 */
export function capPixelRatio(gl: Renderer): void {
  if (Platform.OS !== 'web') return;
  const canvas = gl.getContext().canvas;
  const setPixelRatio = gl.setPixelRatio.bind(gl);
  gl.setPixelRatio = (ratio) => setPixelRatio(Math.min(ratio, MAX_PIXEL_RATIO));
  gl.setPixelRatio(gl.getPixelRatio());
  const render = gl.render.bind(gl);
  const drawn = new Vector2();
  gl.render = (scene, camera) => {
    gl.getDrawingBufferSize(drawn);
    if (canvas.width !== drawn.x) canvas.width = drawn.x;
    if (canvas.height !== drawn.y) canvas.height = drawn.y;
    render(scene, camera);
  };
}
