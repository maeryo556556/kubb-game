import { MutableRefObject, useEffect, useLayoutEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Camera, Group, Mesh, MeshBasicMaterial, Object3D, RingGeometry } from 'three';

import type { PieceKind } from '../game/court';
import type { Point3 } from '../game/KubbWorld';
import { markLook } from './hitFeel';

/** Shows a hit mark where the baton struck (issue #233), and moves the marks on every frame. Times are the frame clock's, s. */
export interface HitMarksControl {
  spawn(at: Point3, piece: PieceKind, strength: number, now: number): void;
  update(now: number, camera: Camera): void;
}

/** Marks that can be on screen at once: a baton seldom strikes more pieces than this within a mark's life. */
const POOL = 3;
const SPARKS = 8;
/**
 * White with a dark edge, so a mark stands out on the bright sky as on the dark grass. Drawn over everything
 * else, but hollow and gone within a fifth of a second, so the kubb under it is hardly hidden.
 */
const COLORS = { edge: '#2a1a08', ring: '#ffffff', sparks: '#ffe066' } as const;
const EDGE_OPACITY = 0.6;
const RENDER_ORDER = 20;

interface Mark {
  group: Group;
  ring: Group;
  sparks: Group;
  materials: { mesh: MeshBasicMaterial; opacity: number }[];
  piece: PieceKind;
  strength: number;
  since: number;
}

/** The marks, made once and hidden while unused; `controlRef` is filled with what drives them. */
export function HitMarks({ controlRef }: { controlRef: MutableRefObject<HitMarksControl | null> }) {
  const parts = useMemo(() => makeMarks(), []);
  useEffect(() => () => parts.dispose(), [parts]);
  useLayoutEffect(() => {
    let next = 0;
    // Drawn once, unseen, on the first frame the scene shows them, so the GPU has their shaders ready before the first
    // hit: made then, they cost a frame long enough to see (about 70 ms in the web build) just as the baton strikes.
    let primed = false;
    controlRef.current = {
      spawn(at, piece, strength, now) {
        const mark = parts.marks[next];
        next = (next + 1) % parts.marks.length;
        mark.piece = piece;
        mark.strength = strength;
        mark.since = now;
        mark.group.position.set(at.x, at.y, at.z);
        mark.group.visible = true;
      },
      update(now, camera) {
        if (!primed && shown(parts.root)) {
          primed = true;
          for (const mark of parts.marks) {
            mark.group.visible = true;
            for (const { mesh } of mark.materials) mesh.opacity = 0;
          }
          return;
        }
        for (const mark of parts.marks) {
          if (!mark.group.visible) continue;
          const look = markLook(mark.piece, mark.strength, now - mark.since);
          if (!look) {
            mark.group.visible = false;
            continue;
          }
          mark.group.quaternion.copy(camera.quaternion);
          mark.ring.scale.setScalar(look.ring);
          mark.sparks.scale.setScalar(look.sparks);
          for (const { mesh, opacity } of mark.materials) mesh.opacity = opacity * look.opacity;
        }
      },
    };
    return () => void (controlRef.current = null);
  }, [controlRef, parts]);
  return <primitive object={parts.root} />;
}

function makeMarks() {
  const geometries = [
    new RingGeometry(0.62, 1.12, 32),
    new RingGeometry(0.75, 1, 32),
    sparkGeometry(0.06, 0.12),
    sparkGeometry(0.035, 0),
  ];
  const [edgeRing, ring, edgeSparks, sparks] = geometries;
  const root = new Group();
  const allMaterials: MeshBasicMaterial[] = [];
  const material = (color: string) => {
    const m = new MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false });
    allMaterials.push(m);
    return m;
  };
  const mesh = (geometry: BufferGeometry, m: MeshBasicMaterial, order: number) => {
    const o = new Mesh(geometry, m);
    o.renderOrder = RENDER_ORDER + order;
    o.frustumCulled = false;
    return o;
  };
  const marks: Mark[] = Array.from({ length: POOL }, () => {
    const edge = material(COLORS.edge);
    const edgeOfSparks = material(COLORS.edge);
    const white = material(COLORS.ring);
    const yellow = material(COLORS.sparks);
    const ringGroup = new Group();
    ringGroup.add(mesh(edgeRing, edge, 0), mesh(ring, white, 2));
    const sparkGroup = new Group();
    sparkGroup.add(mesh(edgeSparks, edgeOfSparks, 1), mesh(sparks, yellow, 3));
    const group = new Group();
    group.add(ringGroup, sparkGroup);
    group.visible = false;
    root.add(group);
    return {
      group,
      ring: ringGroup,
      sparks: sparkGroup,
      materials: [
        { mesh: edge, opacity: EDGE_OPACITY },
        { mesh: edgeOfSparks, opacity: EDGE_OPACITY },
        { mesh: white, opacity: 1 },
        { mesh: yellow, opacity: 1 },
      ],
      piece: 'kubb' as PieceKind,
      strength: 0,
      since: -Infinity,
    };
  });
  return {
    root,
    marks,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of allMaterials) m.dispose();
    },
  };
}

/**
 * SPARKS thin spikes pointing out from the centre, of unit radius, `halfWidth` wide at their base and lengthened by
 * `grow` at both ends (for the dark edge drawn behind them). Their angles and lengths are fixed, a little uneven.
 */
function sparkGeometry(halfWidth: number, grow: number): BufferGeometry {
  const positions: number[] = [];
  for (let i = 0; i < SPARKS; i++) {
    const angle = ((i + 0.3 * Math.sin(i * 2.7)) / SPARKS) * 2 * Math.PI;
    const inner = 0.42 - grow;
    const outer = (i % 2 === 0 ? 1.15 : 0.95) + grow;
    const base = inner + 0.3 * (outer - inner);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const at = (r: number, side: number) => [r * c - side * s, r * s + side * c, 0];
    const tipIn = at(inner, 0);
    const left = at(base, halfWidth);
    const right = at(base, -halfWidth);
    const tipOut = at(outer, 0);
    positions.push(...tipIn, ...right, ...left, ...left, ...right, ...tipOut);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  return geometry;
}

/** Whether `o` and everything it is in are visible. */
function shown(o: Object3D): boolean {
  for (let at: Object3D | null = o; at; at = at.parent) if (!at.visible) return false;
  return true;
}
