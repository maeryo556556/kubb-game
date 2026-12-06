import { useEffect, useMemo } from 'react';
import { BufferGeometry, IcosahedronGeometry } from 'three';

import { KubbWorld, LaidPebble } from '../game/KubbWorld';

/** Shades of weathered stone a pebble takes one of, whatever the ground: greys, brownish and bluish. */
const STONE_COLORS = ['#b3aea5', '#a39a8c', '#c2bcb1', '#9a9ea6', '#b8a891'] as const;
/** How far the outline of a pebble wanders from round, as a share of its radius. */
const LUMPINESS = 0.15;

/**
 * The pebbles on the court (issue #103), drawn as small lumpy stones part sunk into the ground where the physics
 * holds them. The world turns them with the field when the turn passes, which re-renders the scene.
 */
export function Pebbles({ world }: { world: KubbWorld }) {
  return (
    <>
      {world.pebbles.map((pebble) => (
        <PebbleMesh key={pebble.seed} pebble={pebble} />
      ))}
    </>
  );
}

function PebbleMesh({ pebble }: { pebble: LaidPebble }) {
  const { radius, seed } = pebble;
  const geometry = useMemo(() => pebbleGeometry(radius, seed), [radius, seed]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const color = STONE_COLORS[Math.floor(seed * STONE_COLORS.length) % STONE_COLORS.length];
  return (
    <mesh geometry={geometry} position={[pebble.x, pebble.y, pebble.z]} rotation-y={seed * Math.PI * 2}>
      <meshStandardMaterial color={color} roughness={0.95} flatShading />
    </mesh>
  );
}

/**
 * A rough stone of about `radius`: an icosphere whose points are pushed in and out by a smooth function of their
 * direction, so points shared by neighbouring faces move together and the surface stays closed.
 */
function pebbleGeometry(radius: number, seed: number): BufferGeometry {
  const geometry = new IcosahedronGeometry(radius, 1);
  const position = geometry.getAttribute('position');
  const s = seed * 20;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const r = Math.hypot(x, y, z);
    const bump = (Math.sin((x / r) * 3.1 + s) * Math.cos((z / r) * 2.7 - s) + Math.sin((y / r) * 4.3 + s)) / 2;
    const scale = 1 + LUMPINESS * bump;
    position.setXYZ(i, x * scale, y * scale, z * scale);
  }
  geometry.computeVertexNormals();
  return geometry;
}
