import { memo, useLayoutEffect, useRef } from 'react';
import { Group } from 'three';

import { GROUNDS, STAGES, StageId } from '../game/stages';
import { Garden } from './scenery/Garden';
import { Gotland } from './scenery/Gotland';
import { Park } from './scenery/Park';
import { Snowfield } from './scenery/Snowfield';
import { bake } from './bake';

/**
 * What surrounds the court at each place. Pure decoration: none of it takes part in the physics.
 * The camera always looks from the thrower toward -Z, so the far side is where most of the detail is.
 * It holds still, so it is baked once laid out (issue #142).
 */
export const Scenery = memo(function Scenery({ stage }: { stage: StageId }) {
  const { sky, ground } = STAGES[stage];
  const Place = PLACES[stage];
  const root = useRef<Group>(null);
  useLayoutEffect(() => bake(root.current!), [stage]);
  return (
    <>
      {/* Haze in the sky's colour, so the distance fades into it; it starts well beyond the court. */}
      <fog attach="fog" args={[sky, FOG.near, FOG.far]} />
      <group ref={root}>
        {/* Ground beyond the court's outfield, out to where the haze swallows it, so it has no edge. */}
        <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
          <circleGeometry args={[FOG.far, 24]} />
          <meshStandardMaterial color={GROUNDS[ground].colors.outfield} />
        </mesh>
        <Clouds />
        <Place />
      </group>
    </>
  );
});

const FOG = { near: 24, far: 92 } as const;

/** [x, y, z, scale] of the clouds, low over the far horizon where the aiming view sees them. */
const CLOUDS: readonly [number, number, number, number][] = [
  [-52, 17, -72, 1.3],
  [-24, 21, -82, 1],
  [6, 15, -76, 1.2],
  [34, 19, -70, 0.9],
  [58, 14, -60, 1.1],
  [-70, 13, -45, 0.8],
];
/** [x, y, z, radius] of the puffs that make one cloud. */
const PUFFS: readonly [number, number, number, number][] = [
  [0, 0, 0, 3],
  [-3.2, -0.6, 0.4, 2.2],
  [3.4, -0.5, -0.3, 2.4],
  [1.2, 1.5, -0.2, 2],
  [-5.6, -1, 0, 1.4],
];

function Clouds() {
  return (
    <>
      {CLOUDS.map(([x, y, z, s]) => (
        <group key={`${x},${z}`} position={[x, y, z]} scale={[s * 1.4, s * 0.7, s]}>
          {PUFFS.map(([px, py, pz, r]) => (
            <mesh key={`${px},${py}`} position={[px, py, pz]}>
              <sphereGeometry args={[r, 10, 7]} />
              {/* Out of the haze, so they stay white against the sky. */}
              <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.45} fog={false} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

const PLACES: Record<StageId, () => React.JSX.Element> = {
  tachikawa: Park,
  gotland: Gotland,
  snowfield: Snowfield,
  garden: Garden,
};
