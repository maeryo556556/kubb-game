// When things happen in the opening movie, in seconds: shared by the picture (scene.js), the sound (render.mjs) and
// the check (verify.mjs).

export const WIDTH = 1280;
export const HEIGHT = 720;
export const FPS = 30;
export const DURATION = 9;
export const FRAMES = FPS * DURATION;

const FIRST_HIT = 2.7;

export const TIMES = {
  windUp: 0.9,
  release: 1.9,
  /** The baton strikes one kubb of the pair, then the other. */
  hits: [FIRST_HIT, FIRST_HIT + 0.09],
  /** How long a struck kubb takes to reach the ground. */
  fallS: 0.42,
  batonLands: FIRST_HIT + 0.55,
  cheer: 3.4,
  title: 5.2,
};
