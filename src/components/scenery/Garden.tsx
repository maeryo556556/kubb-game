import { useFrame } from '@react-three/fiber/native';
import { useEffect, useMemo, useRef } from 'react';
import { DataTexture, Group, Quaternion, RepeatWrapping, RGBAFormat, SRGBColorSpace, Vector3 } from 'three';

import { COURT } from '../../game/court';
import { MOVES } from '../bake';

/** [x, z, scale, colour] of the maples, turned red and gold. */
const MAPLES: readonly [number, number, number, string][] = [
  [-9, -14, 1.2, '#c8321e'],
  [-3, -17, 1, '#e0782a'],
  [9, -13.5, 1.3, '#d24124'],
  [12, -4, 1.1, '#e9a43a'],
  [-12, -5, 1.2, '#b82a1f'],
  [-11, 7, 1, '#e0782a'],
  [12, 8, 1.2, '#c8321e'],
];
/** [x, z, scale] of the garden stones. */
const STONES: readonly [number, number, number][] = [
  [-4.6, -6, 0.7],
  [-5.2, -5.2, 0.4],
  [5, 2, 0.6],
  [5.6, 2.7, 0.35],
  [-4.8, 5, 0.5],
  [2, -12, 0.9],
  [3, -11.4, 0.5],
];
const POND = { x: 7.5, z: -11, rx: 2.2, rz: 3 } as const;
/** An arched bridge (taikobashi) across the pond's narrow width, side on to the camera so its arch shows. */
const BRIDGE = { span: 5, rise: 0.7, width: 0.9, segments: 8, turn: 0.2 } as const;
/** [path size as a share of the pond, speed in rad/s, start angle, body colour, patch colour or null]. */
const KOI: readonly [number, number, number, string, string | null][] = [
  [0.7, 0.35, 0, '#f26b1d', null],
  [0.55, -0.45, 2, '#f8f4ec', '#d8321e'],
  [0.4, 0.3, 4, '#f6a21a', null],
  [0.78, -0.28, 1, '#f8f4ec', '#1f1f1f'],
  [0.5, 0.4, 5.2, '#e2441c', '#f8f4ec'],
];
/** The dry garden (karesansui): raked gravel at the back left, with [x, z, scale] of its stones. */
const DRY = { x: -6.2, z: -10.5, w: 5.2, d: 4.2, rake: 0.3 } as const;
const DRY_STONES: readonly [number, number, number][] = [
  [-1.4, -0.4, 1],
  [1.6, 0.6, 0.65],
];
/** [x, z, length, turn] of the bamboo fences (kenninji-gaki). */
const FENCES: readonly [number, number, number, number][] = [
  [14, -16.2, 6, 0],
  [-13.5, -12.5, 7, Math.PI / 2],
];
/** [x, z, radius] of the wooded hills beyond the garden wall. */
const HILLS: readonly [number, number, number][] = [
  [-34, -42, 11],
  [-14, -46, 13],
  [8, -44, 12],
  [28, -46, 14],
  [46, -40, 10],
];
const STONE = '#8f8c86';
const GRAVEL = '#e4dfd3';
/** [x, z, scale] of the clipped azalea shrubs along the wall, dark mounds dotted with blossom. */
const AZALEAS: readonly [number, number, number][] = [
  [-7, -16.8, 1],
  [-0.5, -17.2, 1.2],
  [4.5, -16.6, 0.9],
  [-14.5, -7, 1.1],
  [14.5, -10, 1],
];
/** [x, z, radius, colour] of the fallen maple leaves carpeting the ground under the trees. */
const LEAF_CARPETS: readonly [number, number, number, string][] = [
  [-8.6, -13.2, 1.5, '#b84a30'],
  [9.4, -12.6, 1.6, '#c25a34'],
  [-11.6, -4.2, 1.3, '#a83e2a'],
  [11.6, -3.2, 1.2, '#c98a3e'],
  [-3.4, -16.2, 1.1, '#c4703a'],
];
/** [x, z, turn] of the stepping stones curving from the court's left side toward the dry garden. */
const STEPPING: readonly [number, number, number][] = [
  [-4.3, 3.4, 0.2],
  [-4.9, 1.9, -0.3],
  [-5.3, 0.3, 0.5],
  [-5.5, -1.4, -0.2],
  [-5.9, -3, 0.4],
  [-6.2, -4.7, -0.4],
];

export function Garden() {
  return (
    <>
      {HILLS.map(([x, z, r]) => (
        <mesh key={`${x},${z}`} position={[x, 0, z]} scale={[1.6, 0.6, 1]}>
          <sphereGeometry args={[r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#5f6e45" />
        </mesh>
      ))}
      <Pagoda x={12} z={-28} />
      {/* The garden's clay wall with its tiled coping. */}
      <mesh position={[0, 0.9, -19]}>
        <boxGeometry args={[40, 1.8, 0.4]} />
        <meshStandardMaterial color="#d9c7a3" />
      </mesh>
      <mesh position={[0, 1.88, -19]}>
        <boxGeometry args={[40.4, 0.18, 0.8]} />
        <meshStandardMaterial color="#4b4f57" />
      </mesh>
      {FENCES.map(([x, z, length, turn]) => (
        <BambooFence key={`${x},${z}`} x={x} z={z} length={length} turn={turn} />
      ))}
      {MAPLES.map(([x, z, s, leaves]) => (
        <group key={`${x},${z}`} position={[x, 0, z]} scale={s}>
          <mesh position-y={0.8} rotation-z={0.12}>
            <cylinderGeometry args={[0.12, 0.2, 1.6, 8]} />
            <meshStandardMaterial color="#4a3324" />
          </mesh>
          {[
            [0, 2.1, 0, 1.2],
            [0.8, 1.8, 0.3, 0.8],
            [-0.7, 1.9, -0.2, 0.85],
            [0.1, 2.7, 0.2, 0.75],
          ].map(([lx, ly, lz, r]) => (
            <mesh key={`${lx},${ly}`} position={[lx, ly, lz]} scale={[1, 0.7, 1]}>
              <sphereGeometry args={[r, 12, 10]} />
              <meshStandardMaterial color={leaves} />
            </mesh>
          ))}
        </group>
      ))}
      {STONES.map(([x, z, s]) => (
        <GardenStone key={`${x},${z}`} x={x} z={z} scale={s} />
      ))}
      <DryGarden />
      <mesh rotation-x={-Math.PI / 2} position={[POND.x, 0.004, POND.z]} scale={[POND.rx + 0.25, POND.rz + 0.25, 1]}>
        <circleGeometry args={[1, 32]} />
        <meshStandardMaterial color="#6f6a60" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[POND.x, 0.006, POND.z]} scale={[POND.rx, POND.rz, 1]}>
        <circleGeometry args={[1, 32]} />
        <meshStandardMaterial color="#3c6f78" />
      </mesh>
      <Koi />
      <Bridge />
      <Lantern x={-COURT.width / 2 - 2.4} z={-3} />
      <Lantern x={COURT.width / 2 + 2.6} z={-8} />
      <Lantern x={POND.x - POND.rx - 0.8} z={POND.z + 0.6} />
      <Tsukubai x={COURT.width / 2 + 3.6} z={-4.4} />
      <YukitsuriPine x={-8.6} z={-1.8} />
      <KotojiLantern x={4.7} z={-14.4} />
      {AZALEAS.map(([x, z, s]) => (
        <Azalea key={`${x},${z}`} x={x} z={z} scale={s} />
      ))}
      {LEAF_CARPETS.map(([x, z, r, color]) => (
        <mesh
          key={`${x},${z}`}
          rotation-x={-Math.PI / 2}
          position={[x, 0.002, z]}
          scale={[r, r * 0.75, 1]}
        >
          <circleGeometry args={[1, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
      {STEPPING.map(([x, z, turn]) => (
        <mesh key={`${x},${z}`} position={[x, 0.035, z]} rotation-y={turn} scale={[1.15, 1, 0.85]}>
          <cylinderGeometry args={[0.34, 0.38, 0.07, 8]} />
          <meshStandardMaterial color="#9a978f" flatShading />
        </mesh>
      ))}
    </>
  );
}

function GardenStone({ x, z, scale }: { x: number; z: number; scale: number }) {
  return (
    <mesh position={[x, scale * 0.25, z]} scale={[scale * 1.3, scale * 0.7, scale]} rotation-y={x}>
      <dodecahedronGeometry args={[0.6, 0]} />
      <meshStandardMaterial color={STONE} flatShading />
    </mesh>
  );
}

/** Raked gravel: straight furrows across the bed, and rings raked around each stone. */
function DryGarden() {
  const furrows: number[] = [];
  for (let z = -DRY.d / 2 + DRY.rake; z < DRY.d / 2; z += DRY.rake) furrows.push(z);
  return (
    <group position={[DRY.x, 0, DRY.z]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.003}>
        <planeGeometry args={[DRY.w, DRY.d]} />
        <meshStandardMaterial color={GRAVEL} />
      </mesh>
      {furrows.map((z) => (
        <mesh key={z} rotation-x={-Math.PI / 2} position={[0, 0.005, z]}>
          <planeGeometry args={[DRY.w - 0.1, 0.05]} />
          <meshStandardMaterial color="#c9c2b2" />
        </mesh>
      ))}
      {/* A dark stone kerb around the bed. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[0, 0.04, (side * DRY.d) / 2]}>
            <boxGeometry args={[DRY.w + 0.16, 0.08, 0.08]} />
            <meshStandardMaterial color="#5c5a55" />
          </mesh>
          <mesh position={[(side * DRY.w) / 2, 0.04, 0]}>
            <boxGeometry args={[0.08, 0.08, DRY.d]} />
            <meshStandardMaterial color="#5c5a55" />
          </mesh>
        </group>
      ))}
      {DRY_STONES.map(([x, z, s]) => (
        <group key={x} position={[x, 0, z]}>
          {/* Clean gravel under the rings hides the straight furrows. */}
          <mesh rotation-x={-Math.PI / 2} position-y={0.007}>
            <circleGeometry args={[s * 1.25, 24]} />
            <meshStandardMaterial color={GRAVEL} />
          </mesh>
          {[0.65, 0.9, 1.15].map((r) => (
            <mesh key={r} rotation-x={-Math.PI / 2} position-y={0.009}>
              <ringGeometry args={[s * r - 0.025, s * r + 0.025, 24]} />
              <meshStandardMaterial color="#c9c2b2" />
            </mesh>
          ))}
          <mesh position-y={s * 0.25} scale={[s * 1.1, s * 0.8, s * 0.9]} rotation-y={x}>
            <dodecahedronGeometry args={[0.5, 0]} />
            <meshStandardMaterial color="#77736c" flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Koi circling the pond just under the surface, each on its own loop: each fish `MOVES`. */
function Koi() {
  const fish = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    KOI.forEach(([size, speed, start], i) => {
      const body = fish.current[i];
      if (!body) return;
      const t = start + speed * time;
      const a = POND.rx * size;
      const b = POND.rz * size;
      body.position.set(POND.x + a * Math.cos(t), 0.012, POND.z + b * Math.sin(t));
      // Head along the direction of travel: the body's +x is its nose.
      const vx = -a * Math.sin(t) * speed;
      const vz = b * Math.cos(t) * speed;
      body.rotation.y = Math.atan2(-vz, vx);
    });
  });
  return (
    <>
      {KOI.map(([, , start, color, patch], i) => (
        <group key={start} ref={(g) => void (fish.current[i] = g)} userData={MOVES}>
          <mesh scale={[0.24, 0.04, 0.08]}>
            <sphereGeometry args={[1, 10, 6]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <mesh position-x={-0.26} rotation-z={Math.PI / 2} scale={[1, 1, 0.3]}>
            <coneGeometry args={[0.08, 0.12, 4]} />
            <meshStandardMaterial color={color} />
          </mesh>
          {patch && (
            <mesh position={[0.06, 0.02, 0]} scale={[0.09, 0.03, 0.06]}>
              <sphereGeometry args={[1, 8, 5]} />
              <meshStandardMaterial color={patch} />
            </mesh>
          )}
        </group>
      ))}
    </>
  );
}

/** Points along the bridge's arch, [x, y], from one bank to the other. */
const ARCH: readonly [number, number][] = Array.from({ length: BRIDGE.segments + 1 }, (_, i) => {
  const t = i / BRIDGE.segments - 0.5;
  return [t * BRIDGE.span, BRIDGE.rise * (1 - 4 * t * t)];
});
/** The straight pieces between those points that make up the deck and rails. */
const ARCH_SEGMENTS = ARCH.slice(1).map(([x, y], i) => {
  const [px, py] = ARCH[i];
  return { x: (x + px) / 2, y: (y + py) / 2, length: Math.hypot(x - px, y - py), tilt: Math.atan2(y - py, x - px) };
});

/** A vermilion arched bridge: a plank deck following the arch, with a handrail on each side. */
function Bridge() {
  const rail = 0.45;
  return (
    <group position={[POND.x, 0.05, POND.z]} rotation-y={BRIDGE.turn}>
      {ARCH_SEGMENTS.map(({ x, y, length, tilt }) => (
        <mesh key={x} position={[x, y, 0]} rotation-z={tilt}>
          <boxGeometry args={[length + 0.02, 0.08, BRIDGE.width]} />
          <meshStandardMaterial color="#7a5136" />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position-z={(side * BRIDGE.width) / 2}>
          {ARCH_SEGMENTS.map(({ x, y, length, tilt }) => (
            <mesh key={x} position={[x, y + rail, 0]} rotation-z={tilt}>
              <boxGeometry args={[length + 0.04, 0.06, 0.06]} />
              <meshStandardMaterial color="#c8402a" />
            </mesh>
          ))}
          {ARCH
            .filter((_, i) => i % 2 === 0)
            .map(([x, y]) => (
              <mesh key={x} position={[x, y + rail / 2, 0]}>
                <boxGeometry args={[0.07, rail + 0.1, 0.07]} />
                <meshStandardMaterial color="#c8402a" />
              </mesh>
            ))}
        </group>
      ))}
    </group>
  );
}

/** One tile of a split-bamboo fence's face: vertical canes, each lit down one side and shaded down the other. */
function makeCaneTexture(repeat: number): DataTexture {
  const shades = [0.78, 0.92, 1, 1, 0.95, 0.85, 0.7, 0.55];
  const base = [196, 172, 108];
  const data = new Uint8Array(shades.length * 4);
  shades.forEach((shade, i) => {
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(base[c] * shade);
    data[i * 4 + 3] = 255;
  });
  const texture = new DataTexture(data, shades.length, 1, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const FENCE_HEIGHT = 1.5;
/** Width of one split cane in the fence, m. */
const CANE = 0.09;

/** A kenninji-gaki: a solid screen of split bamboo held by three horizontal canes, with a post at each end. */
function BambooFence({ x, z, length, turn }: { x: number; z: number; length: number; turn: number }) {
  const texture = useMemo(() => makeCaneTexture(length / CANE), [length]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={[x, 0, z]} rotation-y={turn}>
      <mesh position-y={FENCE_HEIGHT / 2}>
        <boxGeometry args={[length, FENCE_HEIGHT, 0.06]} />
        <meshStandardMaterial map={texture} />
      </mesh>
      {[0.35, 0.8, 1.25].map((y) => (
        <group key={y}>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0, y, side * 0.05]} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.03, 0.03, length, 6]} />
              <meshStandardMaterial color="#6f7a3a" />
            </mesh>
          ))}
        </group>
      ))}
      {/* A bundle of canes along the top, and the posts. */}
      <mesh position-y={FENCE_HEIGHT + 0.04} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.07, 0.07, length + 0.1, 8]} />
        <meshStandardMaterial color="#8a7a45" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[(side * length) / 2, (FENCE_HEIGHT + 0.1) / 2, 0]}>
          <cylinderGeometry args={[0.07, 0.08, FENCE_HEIGHT + 0.1, 8]} />
          <meshStandardMaterial color="#5a4632" />
        </mesh>
      ))}
    </group>
  );
}

/** A stone lantern (tōrō): base, post, firebox with a light, roof and finial. */
function Lantern({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.1}>
        <cylinderGeometry args={[0.32, 0.36, 0.2, 6]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position-y={0.55}>
        <cylinderGeometry args={[0.11, 0.13, 0.7, 8]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      <mesh position-y={0.95}>
        <cylinderGeometry args={[0.3, 0.22, 0.12, 6]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position-y={1.17}>
        <boxGeometry args={[0.32, 0.32, 0.32]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      <mesh position={[0, 1.17, 0.161]}>
        <planeGeometry args={[0.16, 0.18]} />
        <meshBasicMaterial color="#ffd27a" />
      </mesh>
      <mesh position-y={1.45}>
        <coneGeometry args={[0.42, 0.26, 6]} />
        <meshStandardMaterial color="#7c7a75" flatShading />
      </mesh>
      <mesh position-y={1.64}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
    </group>
  );
}

/** A stone wash basin (tsukubai) fed by a bamboo pipe, with a ladle laid across it. */
function Tsukubai({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={-0.5}>
      <mesh position-y={0.2}>
        <cylinderGeometry args={[0.32, 0.36, 0.4, 10]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.401}>
        <circleGeometry args={[0.2, 14]} />
        <meshStandardMaterial color="#2f5560" />
      </mesh>
      {/* The pipe: a post behind the basin, and a cane reaching out over the water. */}
      <mesh position={[0, 0.35, -0.6]}>
        <cylinderGeometry args={[0.045, 0.045, 0.7, 8]} />
        <meshStandardMaterial color="#7d8a3e" />
      </mesh>
      <mesh position={[0, 0.62, -0.32]} rotation-x={Math.PI / 2 - 0.15}>
        <cylinderGeometry args={[0.03, 0.03, 0.6, 8]} />
        <meshStandardMaterial color="#7d8a3e" />
      </mesh>
      <mesh position={[0.05, 0.43, 0]} rotation-y={0.3} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.012, 0.012, 0.7, 5]} />
        <meshStandardMaterial color="#c9a86a" />
      </mesh>
      <mesh position={[0.36, 0.45, 0.1]}>
        <cylinderGeometry args={[0.05, 0.05, 0.08, 8]} />
        <meshStandardMaterial color="#c9a86a" />
      </mesh>
      {/* The flat stone in front to stand on. */}
      <mesh position={[0, 0.05, 0.7]} scale={[1.2, 0.25, 0.8]}>
        <dodecahedronGeometry args={[0.3, 0]} />
        <meshStandardMaterial color="#7f7c75" flatShading />
      </mesh>
    </group>
  );
}

/** A three-storey pagoda among the hills beyond the wall. */
function Pagoda({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.4}>
        <boxGeometry args={[4.4, 0.8, 4.4]} />
        <meshStandardMaterial color="#b8ab92" />
      </mesh>
      {[0, 1, 2].map((k) => {
        const w = 3 - k * 0.45;
        const y = 0.8 + k * 3;
        return (
          <group key={k} position-y={y}>
            <mesh position-y={1.1}>
              <boxGeometry args={[w, 2.2, w]} />
              <meshStandardMaterial color="#9c3a26" />
            </mesh>
            <mesh position-y={2.45} rotation-y={Math.PI / 4}>
              <coneGeometry args={[w * 1.15, 0.9, 4]} />
              <meshStandardMaterial color="#3e3f44" flatShading />
            </mesh>
          </group>
        );
      })}
      <mesh position-y={11}>
        <cylinderGeometry args={[0.08, 0.12, 3, 6]} />
        <meshStandardMaterial color="#6d5b2f" />
      </mesh>
    </group>
  );
}

/** A thin rod stretched between two points: a branch, a rope, a curved lantern leg. */
function Rod({
  from,
  to,
  radius,
  color,
}: {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  radius: number;
  color: string;
}) {
  const start = new Vector3(...from);
  const end = new Vector3(...to);
  const direction = end.clone().sub(start);
  const length = direction.length();
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize());
  const mid = start.add(end).multiplyScalar(0.5);
  return (
    <mesh position={mid} quaternion={quaternion}>
      <cylinderGeometry args={[radius, radius, length, 5]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

/** [x, y, z, radius] of the pine's flattened pads of needles. */
const PINE_PADS: readonly [number, number, number, number][] = [
  [-1.35, 2.2, 0.2, 0.85],
  [1.3, 2.5, -0.15, 0.9],
  [-0.8, 3.05, -0.3, 0.7],
  [0.85, 3.3, 0.25, 0.65],
  [0.05, 3.8, 0, 0.55],
];

/**
 * A pine rigged with yukitsuri, Kenrokuen's winter ropes: a tall pole beside the trunk, with straw
 * ropes fanning out to hold each branch up under snow.
 */
function YukitsuriPine({ x, z }: { x: number; z: number }) {
  const poleTop: readonly [number, number, number] = [0.1, 4.6, 0];
  return (
    <group position={[x, 0, z]} rotation-y={0.35}>
      {/* The leaning trunk and the branches reaching out to each pad. */}
      <mesh position={[0.12, 1.3, 0]} rotation-z={-0.1}>
        <cylinderGeometry args={[0.1, 0.2, 2.7, 7]} />
        <meshStandardMaterial color="#4a3626" />
      </mesh>
      {PINE_PADS.map(([px, py, pz]) => (
        <Rod key={`${px},${py}`} from={[0.2, 2.3, 0]} to={[px, py - 0.1, pz]} radius={0.045} color="#4a3626" />
      ))}
      {PINE_PADS.map(([px, py, pz, r]) => (
        <mesh key={`pad${px},${py}`} position={[px, py, pz]} scale={[1.15, 0.38, 1]}>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color="#2e5238" flatShading />
        </mesh>
      ))}
      {/* The pole, and its fan of ropes down to the branch tips. */}
      <mesh position={[poleTop[0], poleTop[1] / 2, 0]}>
        <cylinderGeometry args={[0.045, 0.06, poleTop[1], 7]} />
        <meshStandardMaterial color="#8a6f4a" />
      </mesh>
      {PINE_PADS.map(([px, py, pz]) => (
        <Rod key={`rope${px},${py}`} from={poleTop} to={[px, py + 0.08, pz]} radius={0.014} color="#c2a878" />
      ))}
      {/* Straw wrapping where the ropes gather at the top. */}
      <mesh position={[poleTop[0], poleTop[1] - 0.12, 0]}>
        <cylinderGeometry args={[0.09, 0.07, 0.3, 7]} />
        <meshStandardMaterial color="#b89a68" />
      </mesh>
    </group>
  );
}

/**
 * The kotoji lantern by the pond, Kenrokuen's emblem: two legs, one straight and one curved like
 * the bridge of a koto, under a small firebox.
 */
function KotojiLantern({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={0.5}>
      <mesh position={[-0.24, 0.4, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.8, 7]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      {/* The curved leg, in two lengths. */}
      <Rod from={[0.34, 0, 0]} to={[0.2, 0.45, 0]} radius={0.075} color={STONE} />
      <Rod from={[0.2, 0.45, 0]} to={[0.24, 0.82, 0]} radius={0.07} color={STONE} />
      {[-0.24, 0.34].map((lx) => (
        <mesh key={lx} position={[lx, 0.05, 0]}>
          <cylinderGeometry args={[0.16, 0.19, 0.1, 7]} />
          <meshStandardMaterial color={STONE} flatShading />
        </mesh>
      ))}
      <mesh position-y={0.88}>
        <cylinderGeometry args={[0.34, 0.28, 0.12, 6]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position-y={1.12}>
        <boxGeometry args={[0.34, 0.34, 0.34]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      <mesh position={[0, 1.12, 0.171]}>
        <planeGeometry args={[0.17, 0.19]} />
        <meshBasicMaterial color="#ffd27a" />
      </mesh>
      <mesh position-y={1.42}>
        <coneGeometry args={[0.46, 0.28, 6]} />
        <meshStandardMaterial color="#7c7a75" flatShading />
      </mesh>
      <mesh position-y={1.62}>
        <sphereGeometry args={[0.07, 8, 6]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
    </group>
  );
}

/** A clipped azalea shrub: a dark green mound with a scattering of blossom. */
function Azalea({ x, z, scale }: { x: number; z: number; scale: number }) {
  return (
    <group position={[x, 0, z]} scale={scale} rotation-y={x}>
      <mesh position-y={0.32} scale={[1.15, 0.62, 0.95]}>
        <sphereGeometry args={[0.85, 10, 7]} />
        <meshStandardMaterial color="#33543a" />
      </mesh>
      {(
        [
          [-0.55, 0.62, 0.3, '#d97a9a'],
          [0.1, 0.82, 0.35, '#e8a4bc'],
          [0.6, 0.58, 0.2, '#d97a9a'],
          [-0.2, 0.7, -0.45, '#e8a4bc'],
          [0.45, 0.72, -0.35, '#f2d7e0'],
          [-0.7, 0.45, -0.2, '#f2d7e0'],
        ] as const
      ).map(([bx, by, bz, color]) => (
        <mesh key={`${bx},${bz}`} position={[bx, by, bz]}>
          <icosahedronGeometry args={[0.13, 0]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
      ))}
    </group>
  );
}
