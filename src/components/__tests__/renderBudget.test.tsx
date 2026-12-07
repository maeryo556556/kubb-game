import { describe, expect, it } from '@jest/globals';
import { act, createRoot, extend } from '@react-three/fiber';
import { ReactNode, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

import { CHARACTERS } from '../../game/characters';
import { bake } from '../bake';
import { ThrowerHead, ThrowerModel } from '../ThrowerModel';

/**
 * Issue #173: what one character may cost to draw, on a desk estimate for a recent iPhone (A15 or later) at 60 fps.
 * Nothing here was measured on a phone.
 *
 * - A frame may make `FRAME.draws` draw calls. The scene's frame work in the web build was about 25 µs per draw call
 *   with the CPU slowed 4 times (issue #142); taking a phone's JS (Hermes, no JIT) as 1.5 times slower still, and
 *   leaving half of the 16.7 ms frame to the physics, React, the HUD and spare, about 9 ms buys 250 draw calls.
 * - A frame may draw `FRAME.triangles` triangles: 18 million a second, a small share of what an A15's GPU can set up;
 *   its cost at the phone's full resolution is in filling pixels, which the triangle count barely changes.
 * - The match draws the court, scenery, kubbs and baton (`SCENE`, measured in the web build) plus `MATCH_SPARE` for
 *   kubbs thrown in and effects, and at most `BODIES` characters: both teams of six.
 * - The team select draws the same scene behind the icons, and every character's head in one canvas.
 */
const FRAME = { draws: 250, triangles: 300_000 } as const;
const SCENE = { draws: 52, triangles: 11_822 } as const;
const MATCH_SPARE = { draws: 20, triangles: 5_000 } as const;
const BODIES = 12;
const ICONS = Object.keys(CHARACTERS).length;

/** What one character's body may cost in a match, and its head as an icon on the team select. */
const BODY = {
  draws: Math.floor((FRAME.draws - SCENE.draws - MATCH_SPARE.draws) / BODIES),
  triangles: Math.floor((FRAME.triangles - SCENE.triangles - MATCH_SPARE.triangles) / BODIES),
};
const ICON = {
  draws: Math.floor((FRAME.draws - SCENE.draws) / ICONS),
  triangles: Math.floor((FRAME.triangles - SCENE.triangles) / ICONS),
};

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
extend(THREE as unknown as Parameters<typeof extend>[0]);

/** A renderer that draws nothing: enough for the scene to be built, so what it holds can be counted. */
const noRenderer = () => ({
  render() {},
  setPixelRatio() {},
  setSize() {},
  getPixelRatio: () => 1,
  xr: { enabled: false, isPresenting: false, addEventListener() {}, removeEventListener() {}, setAnimationLoop() {} },
  domElement: { style: {}, addEventListener() {}, removeEventListener() {} },
  shadowMap: {},
  dispose() {},
});

/** How many draw calls and triangles `element` costs, once laid out and baked, every mesh in view. */
async function cost(element: ReactNode): Promise<{ draws: number; triangles: number }> {
  const canvas = { style: {}, width: 1, height: 1, addEventListener() {}, removeEventListener() {} };
  const root = createRoot(canvas as unknown as HTMLCanvasElement);
  let scene: THREE.Scene | null = null;
  await act(async () => {
    await root.configure({
      gl: noRenderer as never,
      frameloop: 'never',
      size: { width: 1, height: 1, top: 0, left: 0 },
      onCreated: (state) => void (scene = state.scene),
    });
    root.render(element);
  });
  let draws = 0;
  let triangles = 0;
  scene!.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const { index, attributes } = o.geometry as THREE.BufferGeometry;
    draws++;
    triangles += (index?.count ?? attributes.position.count) / 3;
  });
  await act(async () => root.unmount());
  return { draws, triangles };
}

/** A head baked on its own, as the team select draws it. */
function Icon({ children }: { children: ReactNode }) {
  const head = useRef<THREE.Group>(null);
  useLayoutEffect(() => bake(head.current!), []);
  return <group ref={head}>{children}</group>;
}

describe('the viking keeps to what a phone can draw (issue #173)', () => {
  const viking = CHARACTERS.viking;

  it('leaves room for a dozen bodies in a match', async () => {
    const body = await cost(<ThrowerModel character={viking} />);
    expect(body.draws).toBeLessThanOrEqual(BODY.draws);
    expect(body.triangles).toBeLessThanOrEqual(BODY.triangles);
  });

  it('leaves room for every head on the team select', async () => {
    const icon = await cost(
      <Icon>
        <ThrowerHead character={viking} />
      </Icon>,
    );
    expect(icon.draws).toBeLessThanOrEqual(ICON.draws);
    expect(icon.triangles).toBeLessThanOrEqual(ICON.triangles);
  });
});
