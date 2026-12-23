// The opening movie's scene (runs in the browser that render.mjs opens). Everything on screen is a pure function of
// the time `t`, so frames can be drawn in any order and by several browsers at once.
//
// It is one unbroken shot of one set of kubbs: KUBBS below is the only place kubbs come from, each is one mesh made
// once, and only those with a `fall` ever turn. Nothing is added, removed or hidden while the movie runs.

import {
  AmbientLight,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { makeGroundTexture } from '../../src/components/groundTexture.ts';
import { legsOf, mirror, reach } from '../../src/components/thrower/jointed.ts';
import { parseModel } from '../../src/components/thrower/model.ts';
import { DURATION, HEIGHT, TIMES, WIDTH } from './timeline.mjs';

const { clamp, lerp } = MathUtils;
const smooth = (t) => t * t * (3 - 2 * t);
const ramp = (t, from, to) => smooth(clamp((t - from) / (to - from), 0, 1));

/** The value at `t` of [time, value] keyframes, eased between each two. */
function keyed(t, keys) {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1][0] <= t) i++;
  if (i === keys.length - 1 || t <= keys[0][0]) return keys[i][1];
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  return lerp(a, b, smooth((t - t0) / (t1 - t0)));
}

// ---------------------------------------------------------------- the kubbs and the baton

/** Taller and slimmer than the game's own kubb, in metres on the characters' scale (they are about 1.5 m tall). */
const KUBB = { w: 0.14, h: 0.6 };
const ROW_GAP = 0.56;
/**
 * The row stands across the throw (which flies along +X), the first nearest the camera. `fall`: when the baton
 * strikes it, and which way it then topples (rad from +X).
 */
const KUBBS = [
  { z: 2 * ROW_GAP },
  { z: ROW_GAP },
  { z: 0 },
  { z: -ROW_GAP, fall: { at: TIMES.hits[1], turn: -0.3 } },
  { z: -2 * ROW_GAP, fall: { at: TIMES.hits[0], turn: 0.35 } },
];
const BATON = { radius: 0.042, length: 0.68 };
/** The baton strikes the pair between their middles. */
const STRIKE = new Vector3(-0.2, 0.47, -1.5 * ROW_GAP);

/** How far a struck kubb has toppled `s` seconds after the blow: 0 upright, 1 flat, with one small bounce. */
function toppled(s) {
  if (s <= 0) return 0;
  const down = TIMES.fallS;
  if (s < down) return 0.35 * (s / down) + 0.65 * (s / down) ** 2.6;
  const b = (s - down) / 0.2;
  return b < 1 ? 1 - 0.07 * 4 * b * (1 - b) : 1;
}

function woodTexture(light, dark, seed) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 256 });
  const c = canvas.getContext('2d');
  c.fillStyle = light;
  c.fillRect(0, 0, 64, 256);
  c.strokeStyle = dark;
  for (let i = 0; i < 9; i++) {
    const x = ((i + 0.5) / 9) * 64;
    c.globalAlpha = 0.16 + 0.12 * Math.sin(seed + i * 2.3);
    c.lineWidth = 1 + (i % 3) * 0.7;
    c.beginPath();
    for (let y = 0; y <= 256; y += 8) c.lineTo(x + Math.sin(y / 38 + i + seed) * 2.5, y);
    c.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeKubbs(scene) {
  const geometry = new RoundedBoxGeometry(KUBB.w, KUBB.h, KUBB.w, 3, 0.012);
  return KUBBS.map(({ z, fall }, i) => {
    const map = woodTexture('#f3c078', '#a9682a', i * 1.7);
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ map, roughness: 0.75 }));
    mesh.castShadow = mesh.receiveShadow = true;
    // It topples over its far bottom edge, so the edge is the pivot.
    const pivot = new Group();
    const turn = fall?.turn ?? 0;
    pivot.position.set((KUBB.w / 2) * Math.cos(turn), 0, z - (KUBB.w / 2) * Math.sin(turn));
    pivot.rotation.order = 'YXZ';
    mesh.position.set(-KUBB.w / 2, KUBB.h / 2, 0);
    pivot.rotation.y = turn;
    // A kubb that falls stands turned the way it will fall, from the first frame.
    pivot.add(mesh);
    scene.add(pivot);
    return { pivot, mesh, fall };
  });
}

const tiltOf = (kubb, t) => (kubb.fall ? toppled(t - kubb.fall.at) * (Math.PI / 2) : 0);

const Y = new Vector3(0, 1, 0);
/** The plane the baton spins end over end in: mostly across the row, so that it meets both kubbs. */
const SPIN = { across: new Vector3(-0.5, 0, Math.sqrt(0.75)), up: Y };
const TURNS = 1.5;

/** Where the baton is once let go: `from` is where the hand let go of it, `along` the way it then pointed. */
function flyingBaton(t, from, along, position, quaternion) {
  const [hit] = TIMES.hits;
  const axis = new Vector3();
  if (t < hit) {
    const k = (t - TIMES.release) / (hit - TIMES.release);
    position.lerpVectors(from, STRIKE, k);
    position.y += 4 * 0.42 * k * (1 - k);
    const spin = (1 - k) * TURNS * Math.PI * 2;
    axis.copy(SPIN.across).multiplyScalar(Math.cos(spin)).addScaledVector(SPIN.up, -Math.sin(spin));
    axis.lerp(along, (1 - ramp(k, 0, 0.18)) * 0.9).normalize();
  } else {
    // It pushes on into the second kubb, then drops back onto the grass on the thrower's side and rolls to a stop.
    const [, second] = TIMES.hits;
    const push = Math.min(1, (t - hit) / (second - hit));
    const s = Math.max(0, t - second);
    const down = TIMES.batonLands - second;
    const f = Math.min(1, s / down);
    const hop = clamp((s - down) / 0.26, 0, 1);
    const roll = 1 - (1 - clamp((s - down) / 0.8, 0, 1)) ** 2;
    position.set(
      STRIKE.x + 0.03 * push - 0.42 * f - 0.2 * roll,
      lerp(STRIKE.y, BATON.radius, f * f) + 0.22 * 4 * f * (1 - f) * 0.5 + 0.09 * 4 * hop * (1 - hop),
      STRIKE.z - 0.95 * f - 0.4 * roll,
    );
    axis.copy(SPIN.across).applyAxisAngle(Y, 0.25 * push - 0.1 * f);
    axis.y = 0.5 * Math.sin(Math.PI * f) * (f < 1 ? 1 : 0);
    axis.normalize();
  }
  quaternion.setFromUnitVectors(Y, axis);
}

/** A white-and-yellow burst where the baton strikes, and dust where a kubb lands: neither is the colour of wood. */
function makeEffects(scene) {
  const struck = KUBBS.filter(({ fall }) => fall);
  const rays = struck.map(({ z, fall }, i) => {
    const group = new Group();
    for (let k = 0; k < 9; k++) {
      const ray = new Mesh(new ConeGeometry(0.03, 0.2, 4), new MeshBasicMaterial({ color: k % 2 ? '#ffffff' : '#ffef5a', fog: false }));
      const angle = (k / 9) * Math.PI * 2 + i;
      ray.position.set(Math.cos(angle), Math.sin(angle), 0);
      ray.rotation.z = angle - Math.PI / 2;
      group.add(ray);
    }
    group.position.set(-0.1, KUBB.h + 0.12, z);
    scene.add(group);
    return { at: fall.at, group };
  });
  const dust = struck.map(({ z, fall }) => {
    const group = new Group();
    const material = new MeshStandardMaterial({ color: '#ffffff', transparent: true, depthWrite: false });
    for (let k = 0; k < 6; k++) group.add(new Mesh(new SphereGeometry(1, 12, 8), material));
    group.position.set((KUBB.h + 0.32) * Math.cos(fall.turn), 0.02, z - (KUBB.h + 0.32) * Math.sin(fall.turn));
    scene.add(group);
    return { at: fall.at + TIMES.fallS, group, material };
  });
  return (t, camera) => {
    for (const { at, group } of rays) {
      const k = (t - at) / 0.26;
      group.visible = k >= 0 && k < 1;
      if (!group.visible) continue;
      group.quaternion.copy(camera.quaternion);
      const out = 0.14 + 0.24 * (1 - (1 - k) ** 2);
      for (const ray of group.children) {
        ray.position.setLength(out);
        ray.scale.setScalar(1 - k * k);
      }
    }
    for (const { at, group, material } of dust) {
      const k = (t - at) / 0.6;
      group.visible = k >= 0 && k < 1;
      material.opacity = 0.55 * (1 - k);
      group.children.forEach((puff, i) => {
        const angle = (i / 6) * Math.PI - Math.PI / 2;
        puff.position.set(0.02 + Math.cos(angle) * 0.24 * k, 0.05 * k, -Math.sin(angle) * (0.1 + 0.2 * k));
        puff.scale.setScalar(0.05 + 0.08 * k);
      });
    }
  };
}

// ---------------------------------------------------------------- the characters

/**
 * A character from its own model (assets/models), jointed as the game's `JointedThrower` is and bent with the game's
 * own arithmetic. Feet at the origin, facing -Z.
 */
class Actor {
  constructor({ parts, joints, skeleton }) {
    this.skeleton = skeleton;
    this.root = new Group();
    this.upper = new Group();
    this.head = new Group();
    this.head.position.y = skeleton.head - skeleton.hips;
    this.head.add(parts.head);
    this.upper.add(parts.torso, this.head);
    this.root.add(this.upper);
    this.legs = [];
    this.arms = [];
    for (const [side, sign] of [['r', 1], ['l', -1]]) {
      const leg = new Group();
      leg.position.x = joints[`foot_${side}`][0];
      const shin = new Group().add(parts[`shin_${side}`]);
      const thigh = new Group().add(parts[`thigh_${side}`]);
      leg.add(shin, thigh, parts[`foot_${side}`]);
      this.root.add(leg);
      this.legs.push({ shin, thigh });

      const shoulder = new Group();
      const [sx, sy, sz] = skeleton.shoulder;
      shoulder.position.set(sign * sx, sy - skeleton.hips, sz);
      const elbow = new Group().add(parts[`forearm_${side}`]);
      elbow.position.y = -skeleton.upperArm;
      const grip = new Group();
      grip.position.y = -skeleton.forearm;
      elbow.add(grip);
      shoulder.add(parts[`upperarm_${side}`], elbow);
      this.upper.add(shoulder);
      this.arms.push({ shoulder, elbow, grip, pose: { shoulder: new Quaternion(), elbow: 0 } });
    }
    this.root.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
  }

  /**
   * `sink` drops the hips (m), `lean` tips the body forward and `twist` turns it (rad), `lift` is a jump's height.
   * Each arm is `angle` rad forward from hanging, `out` of its length to the side and stretched to `stretch` of it.
   */
  pose({ sink = 0, lean = 0, twist = 0, lift = 0, squash = 1, nod = 0, tilt = 0, right, left }) {
    this.root.position.y = lift;
    this.root.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    this.upper.position.y = this.skeleton.hips - sink;
    this.upper.rotation.set(-lean, twist, 0, 'YXZ');
    this.head.rotation.set(-nod, 0, tilt);
    const { ankle, knee, thigh } = legsOf(this.skeleton, sink);
    for (const leg of this.legs) {
      leg.shin.rotation.x = -ankle;
      leg.thigh.position.set(0, knee.y, knee.z);
      leg.thigh.rotation.x = thigh;
    }
    const length = this.skeleton.upperArm + this.skeleton.forearm;
    [right, left].forEach(({ angle, out, stretch }, i) => {
      const spot = new Vector3(out, -Math.cos(angle), -Math.sin(angle)).normalize().multiplyScalar(stretch * length);
      const { shoulder, elbow, pose } = this.arms[i];
      reach(this.skeleton, spot, new Vector3(0.6, -0.6, 0.5), pose);
      if (i === 1) mirror(pose);
      shoulder.quaternion.copy(pose.shoulder);
      elbow.rotation.x = pose.elbow;
    });
  }
}

/** Hops of `height` m every `every` s from `from` on, dying down to nothing at `until`. */
function hops(t, from, every, height, until) {
  if (t < from) return { lift: 0, sink: 0, squash: 1 };
  const k = ((t - from) / every) % 1;
  const size = 1 - ramp(t, until - 1.5, until);
  const air = clamp((k - 0.22) / 0.66, 0, 1);
  const crouch = k < 0.22 ? Math.sin((k / 0.22) * Math.PI) : k > 0.88 ? 0.5 * Math.sin(((k - 0.88) / 0.12) * Math.PI) : 0;
  return { lift: size * height * 4 * air * (1 - air), sink: size * 0.09 * crouch, squash: 1 + size * (0.05 * Math.sin(Math.PI * air) - 0.05 * crouch) };
}

const YAW_THROW = -Math.PI / 2;
/** Facing the camera from where each stands is about yaw π; these turn them a little toward the kubbs. */
const CAST = {
  viking: { x: -2.75, cheerYaw: -2.55 },
  lumberjack: { x: -2.3, z: -2.7, yaw: -2.1, cheerYaw: -2.5 },
  rabbit: { x: 0.0, z: -3.3, yaw: -3.3, cheerYaw: -2.75 },
};

function poseViking(actor, t) {
  const { windUp, release, cheer } = TIMES;
  const hop = hops(t, cheer + 0.1, 0.72, 0.24, DURATION - 0.6);
  const joy = ramp(t, cheer, cheer + 0.35);
  const breath = Math.sin(t * 5) * 0.008;
  const wave = Math.sin((t - cheer) * 9) * 0.12 * joy;
  // Swung back past the hip, then through underarm: the hand passes below the hips and lets go rising in front.
  // Afterwards it is held out to the side, clear of the face.
  const aside = ramp(t, release, release + 0.2) * (1 - joy);
  const swing = keyed(t, [
    [0, 0.75], [windUp, 0.75], [release - 0.3, -1.15], [release - 0.2, -1.15], [release, 0.75], [release + 0.17, 1.95],
    [release + 0.5, 1.8], [cheer, 1.5], [cheer + 0.35, 2.85],
  ]);
  const crouch = keyed(t, [[0, 0.015], [windUp, 0.02], [release - 0.25, 0.1], [release + 0.1, 0.1], [cheer - 0.1, 0.02]]);
  actor.root.rotation.y = lerp(YAW_THROW, CAST.viking.cheerYaw, joy);
  actor.pose({
    sink: crouch + breath + hop.sink,
    lift: hop.lift,
    squash: hop.squash,
    lean: keyed(t, [[0, 0.04], [windUp, 0.05], [release - 0.25, 0.4], [release, 0.22], [release + 0.25, 0.02], [cheer, 0]]),
    twist: keyed(t, [[0, -0.1], [windUp, -0.1], [release - 0.25, -0.4], [release + 0.15, 0.3], [cheer, 0]]),
    nod: keyed(t, [[0, 0], [release - 0.25, -0.25], [release + 0.2, 0], [cheer, 0], [cheer + 0.4, -0.12]]),
    tilt: wave * 0.5,
    right: { angle: swing + wave, out: lerp(0.12, 0.45, joy) + 0.45 * aside, stretch: lerp(0.95, 0.99, joy) },
    left: {
      angle: keyed(t, [[0, 0.35], [windUp, 0.4], [release - 0.25, 1.15], [release + 0.2, -0.5], [cheer, 0.4], [cheer + 0.35, 2.85]]) - wave,
      out: lerp(0.5, 0.45, joy),
      stretch: 0.95,
    },
  });
}

function poseWatcher(actor, t, { start, every, height, sway }, { yaw, cheerYaw }) {
  const joy = ramp(t, start, start + 0.3);
  const hop = hops(t, start + 0.05, every, height, DURATION - 0.5);
  const wave = Math.sin((t - start) * 10) * 0.16 * joy;
  const idle = Math.sin(t * 3 + sway);
  // Hands held up at the chest while they wait, tighter as the baton flies.
  const tense = ramp(t, TIMES.windUp, TIMES.release) * (1 - joy);
  actor.root.rotation.y = lerp(yaw, cheerYaw, joy);
  actor.pose({
    sink: 0.012 + 0.008 * idle + 0.03 * tense + hop.sink,
    lift: hop.lift,
    squash: hop.squash,
    lean: 0.1 * tense,
    tilt: 0.05 * idle * (1 - joy) + wave * 0.6,
    nod: -0.1 * joy,
    right: { angle: lerp(lerp(0.5, 1.45, tense), 2.75, joy) + wave, out: lerp(0.35, 0.55, joy), stretch: lerp(lerp(0.9, 0.65, tense), 0.98, joy) },
    left: { angle: lerp(lerp(0.5, 1.45, tense), 2.75, joy) - wave, out: lerp(0.35, 0.55, joy), stretch: lerp(lerp(0.9, 0.65, tense), 0.98, joy) },
  });
}

// ---------------------------------------------------------------- the meadow

function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const matte = (color, more) => new MeshStandardMaterial({ color, roughness: 1, ...more });

/** Many of one shape in one draw call, each at [position, scale, turn, colour]. */
function scatter(scene, geometry, material, items, shadow = false) {
  const mesh = new InstancedMesh(geometry, material, items.length);
  const m = new Matrix4();
  items.forEach(([p, s, turn, color], i) => {
    m.compose(new Vector3(...p), new Quaternion().setFromAxisAngle(Y, turn), new Vector3(...s));
    mesh.setMatrixAt(i, m);
    if (color) mesh.setColorAt(i, new Color(color));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  mesh.frustumCulled = false;
  scene.add(mesh);
}

/** A point `depth` m beyond the row's middle and `side` m to the right, as the camera looks. */
const beyond = (depth, side, y = 0) => [
  side * Math.cos(VIEW.yaw) - depth * Math.sin(VIEW.yaw),
  y,
  -side * Math.sin(VIEW.yaw) - depth * Math.cos(VIEW.yaw),
];

function makeMeadow(scene) {
  const rnd = random(7);
  const grass = makeGroundTexture('grass', '#7cc142', 60, 60);
  grass.wrapS = grass.wrapT = RepeatWrapping;
  grass.anisotropy = 8;
  const ground = new Mesh(new CircleGeometry(70, 48), matte('#ffffff', { map: grass }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Hills, far to near.
  const hills = [];
  for (const [depth, count, r, color] of [[62, 7, 15, '#8ccfb4'], [44, 8, 9, '#7cc77a'], [31, 9, 4.6, '#68b84c']]) {
    for (let i = 0; i < count; i++) {
      const side = ((i + 0.5) / count - 0.5) * depth * 2.6 + (rnd() - 0.5) * 4;
      hills.push([beyond(depth, side, -r * 0.45), [r * 1.7, r * (0.75 + rnd() * 0.5), r], 0, color]);
    }
  }
  scatter(scene, new SphereGeometry(1, 28, 16), matte('#ffffff'), hills);

  // Fir trees and round trees along the meadow's far side, kept clear of the players.
  const firs = [];
  const trunks = [];
  const bushes = [];
  for (let i = 0; i < 26; i++) {
    const side = -30 + i * 2.4 + (rnd() - 0.5);
    const depth = 21 + rnd() * 9;
    const s = 0.9 + rnd() * 0.6;
    const at = beyond(depth, side);
    trunks.push([[at[0], 0.4 * s, at[2]], [s, s, s], 0]);
    if (i % 3 === 0) {
      for (const [dx, y, r] of [[0, 1.9, 1.15], [0.75, 1.5, 0.8], [-0.7, 1.55, 0.85]]) {
        bushes.push([[at[0] + dx * s, y * s, at[2]], [r * s, r * s * 0.95, r * s], rnd() * 6, i % 2 ? '#5cb346' : '#4aa53f']);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        firs.push([[at[0], (1.25 + k * 0.72) * s, at[2]], [(1.05 - k * 0.24) * s, 1.25 * s, (1.05 - k * 0.24) * s], rnd() * 6, k ? '#3f9a56' : '#358a4c']);
      }
    }
  }
  for (let i = 0; i < 30; i++) {
    const at = beyond(17 + rnd() * 3, -24 + i * 1.65, 0.15);
    const s = 0.45 + rnd() * 0.4;
    bushes.push([at, [s * 1.4, s, s], rnd() * 6, rnd() > 0.5 ? '#63bb4a' : '#52ab42']);
  }
  scatter(scene, new CylinderGeometry(0.13, 0.17, 0.9, 8), matte('#8a5a34'), trunks);
  scatter(scene, new ConeGeometry(1, 1, 9), matte('#ffffff', { flatShading: true }), firs);
  scatter(scene, new IcosahedronGeometry(1, 2), matte('#ffffff', { flatShading: true }), bushes);

  // Tufts and flowers. None within a step of the kubbs, so nothing in the grass could be taken for one or hide one.
  const tufts = [];
  const petals = [];
  const hearts = [];
  while (tufts.length < 900) {
    const x = -9 + rnd() * 16;
    const z = -11 + rnd() * 14;
    if (Math.abs(x) < 1.3 && Math.abs(z) < 1.8) continue;
    const s = 0.5 + rnd() * 0.7;
    for (let k = 0; k < 3; k++) {
      tufts.push([[x + (rnd() - 0.5) * 0.09, 0.035 * s, z + (rnd() - 0.5) * 0.09], [s, s, s], rnd() * 6, rnd() > 0.5 ? '#8fd14f' : '#5fae38']);
    }
    if (tufts.length % 7 === 0) {
      const color = ['#ffffff', '#ffffff', '#ffe37a', '#ffb7cf'][Math.floor(rnd() * 4)];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        petals.push([[x + 0.032 * Math.cos(a), 0.075, z + 0.032 * Math.sin(a)], [0.024, 0.01, 0.024], 0, color]);
      }
      hearts.push([[x, 0.082, z], [0.017, 0.013, 0.017], 0]);
    }
  }
  scatter(scene, new ConeGeometry(0.014, 0.09, 4), matte('#ffffff'), tufts);
  scatter(scene, new SphereGeometry(1, 8, 6), matte('#ffffff'), petals);
  scatter(scene, new SphereGeometry(1, 8, 6), matte('#ffc21a'), hearts);

  const puffs = [];
  for (const [side, y, s] of [[-30, 15, 1.1], [-9, 20, 0.8], [13, 17, 1], [33, 14.5, 1.2], [50, 21, 1], [-50, 21, 1]]) {
    for (const [px, py, r] of [[0, 0, 3], [-3.2, -0.5, 2.2], [3.4, -0.4, 2.4], [1.2, 1.4, 2.1], [-5.4, -0.9, 1.4], [5.6, -0.9, 1.5]]) {
      puffs.push([beyond(66, side + px * s * 1.3, y + py * s), [r * s * 1.3, r * s * 0.85, r * s], 0]);
    }
  }
  const cloud = matte('#ffffff', { emissive: '#dff0ff', emissiveIntensity: 0.55, fog: false });
  scatter(scene, new SphereGeometry(1, 20, 14), cloud, puffs);
}

// ---------------------------------------------------------------- camera, title and drawing

/** The camera looks from in front of the thrower and to the side: down by `pitch`, `yaw` round from facing -Z. */
const VIEW = { yaw: 0.72, pitch: 0.2, fov: 33 };

function aimCamera(camera, t) {
  // Drifts in for the throw, then backs up and tips up to leave the sky free for the title. Every kubb stays in view.
  const back = ramp(t, TIMES.cheer + 0.5, TIMES.title + 0.3);
  const distance = lerp(lerp(6.6, 6.1, ramp(t, 0, TIMES.hits[0])), 7.2, back);
  const pitch = lerp(VIEW.pitch, 0.115, back);
  const target = new Vector3(lerp(-0.9, -0.8, back), lerp(0.68, 1.22, back), -0.75);
  const flat = Math.cos(pitch) * distance;
  camera.position.set(target.x + Math.sin(VIEW.yaw) * flat, target.y + Math.sin(pitch) * distance, target.z + Math.cos(VIEW.yaw) * flat);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

function drawTitle(c, t) {
  const s = t - TIMES.title;
  if (s <= 0) return;
  c.save();
  c.font = '190px "Yusei Magic"';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  const text = 'Kubb 3D';
  const letters = [...text];
  const width = c.measureText(text).width;
  const at = letters.map((_, i) => WIDTH / 2 - width / 2 + c.measureText(text.slice(0, i)).width);
  // Each letter drops in just after the one before it, and settles with a bounce.
  const shown = letters.map((letter, i) => {
    const k = clamp((s - i * 0.06) / 0.5, 0, 1);
    const pop = k === 0 ? 0 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
    return { letter, pop, x: at[i] + c.measureText(letter).width / 2, half: c.measureText(letter).width / 2 };
  });
  const fill = c.createLinearGradient(0, -150, 0, 10);
  fill.addColorStop(0, '#fff3a8');
  fill.addColorStop(1, '#ffb52e');
  // All the outlines first, so that no letter's outline covers its neighbour.
  for (const [stroke, lineWidth, dy] of [['rgba(40,60,20,0.28)', 40, 12], ['#ffffff', 40, 0], ['#6b3d1c', 22, 0], [null, 0, 0]]) {
    for (const { letter, pop, x, half } of shown) {
      if (pop <= 0) continue;
      c.save();
      c.translate(x, 203 + dy);
      c.scale(pop, pop);
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = lineWidth;
        c.strokeText(letter, -half, 0);
      } else {
        c.fillStyle = fill;
        c.fillText(letter, -half, 0);
      }
      c.restore();
    }
  }
  c.restore();
}

async function start() {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color('#7fcbf7');
  scene.fog = new Fog('#bfe6fb', 26, 110);
  scene.add(new AmbientLight('#ffffff', 1.0), new HemisphereLight('#d9f0ff', '#8fc65a', 1.1));
  const sun = new DirectionalLight('#fff3d6', 2.5);
  sun.position.set(3.5, 9, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  sun.target.position.set(-0.8, 0, -1);
  scene.add(sun, sun.target);
  makeMeadow(scene);

  const kubbs = makeKubbs(scene);
  const baton = new Mesh(
    new CylinderGeometry(BATON.radius, BATON.radius, BATON.length, 20),
    new MeshStandardMaterial({ map: woodTexture('#a8703a', '#5c3414', 4), roughness: 0.8 }),
  );
  baton.castShadow = baton.receiveShadow = true;
  scene.add(baton);

  const showEffects = makeEffects(scene);

  const actors = {};
  for (const id of Object.keys(CAST)) {
    const file = await fetch(`/assets/models/${id}.glb`);
    const actor = new Actor(await parseModel(await file.arrayBuffer()));
    scene.add(actor.root);
    actors[id] = actor;
  }
  const { viking, lumberjack, rabbit } = actors;
  // Stood so that the throwing hand swings along the line to the pair.
  viking.root.position.set(CAST.viking.x, 0, STRIKE.z - viking.skeleton.shoulder[0]);
  lumberjack.root.position.set(CAST.lumberjack.x, 0, CAST.lumberjack.z);
  rabbit.root.position.set(CAST.rabbit.x, 0, CAST.rabbit.z);

  const font = new FontFace('Yusei Magic', 'url(/assets/fonts/YuseiMagic-Regular.ttf)');
  document.fonts.add(await font.load());

  /** Holds the baton in the thrower's fist by one end, as the forearm points. */
  const holdBaton = () => {
    viking.root.updateWorldMatrix(true, true);
    const { grip } = viking.arms[0];
    const along = new Vector3(0, -0.5, -0.87).applyQuaternion(grip.getWorldQuaternion(new Quaternion())).normalize();
    const position = grip.getWorldPosition(new Vector3()).addScaledVector(along, BATON.length * 0.36);
    return { position, along };
  };
  poseViking(viking, TIMES.release);
  const letGo = holdBaton();

  const camera = new PerspectiveCamera(VIEW.fov, WIDTH / HEIGHT, 0.1, 200);
  const pose = (t) => {
    aimCamera(camera, t);
    showEffects(t, camera);
    poseViking(viking, t);
    poseWatcher(lumberjack, t, { start: TIMES.cheer + 0.08, every: 0.78, height: 0.2, sway: 0 }, CAST.lumberjack);
    poseWatcher(rabbit, t, { start: TIMES.cheer - 0.06, every: 0.6, height: 0.34, sway: 2 }, CAST.rabbit);
    for (const kubb of kubbs) kubb.pivot.rotation.z = -tiltOf(kubb, t);
    if (t < TIMES.release) {
      const { position, along } = holdBaton();
      baton.position.copy(position);
      baton.quaternion.setFromUnitVectors(Y, along);
    } else {
      flyingBaton(t, letGo.position, letGo.along, baton.position, baton.quaternion);
    }
    scene.updateMatrixWorld();
  };

  const frame = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  document.body.append(frame);
  const c = frame.getContext('2d', { willReadFrequently: true });

  /** Draws the movie at `t` seconds and returns it as a PNG data URL. */
  const draw = (t) => {
    pose(t);
    renderer.render(scene, camera);
    c.drawImage(canvas, 0, 0);
    drawTitle(c, t);
    return frame.toDataURL('image/png');
  };

  // For the check: each kubb drawn flat in its own colour, everything else in black.
  const target = new WebGLRenderTarget(WIDTH, HEIGHT);
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  const black = new MeshBasicMaterial({ color: 0, fog: false });
  const flat = kubbs.map((_, i) => new MeshBasicMaterial({ color: new Color().setRGB((i + 1) / 10, 0, 0), fog: false }));
  const meshes = [];
  scene.traverse((o) => o.isMesh && meshes.push(o));
  const others = meshes.filter((mesh) => !kubbs.some((kubb) => kubb.mesh === mesh));

  /** Per kubb, the box and the number of its pixels in the target as last drawn. */
  const readKubbs = () => {
    renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
    const seen = kubbs.map(() => ({ count: 0, box: [WIDTH, HEIGHT, -1, -1] }));
    for (let p = 0; p < WIDTH * HEIGHT; p++) {
      const i = Math.round((pixels[p * 4] / 255) * 10) - 1;
      if (i < 0) continue;
      const x = p % WIDTH;
      const y = HEIGHT - 1 - Math.floor(p / WIDTH);
      const { box } = seen[i];
      seen[i].count++;
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
    return seen;
  };

  /**
   * What the scene holds at `t`: for each kubb its tilt (degrees), where it stands, its box on screen, and how much
   * of it is in view: its pixels in the shot over its pixels were it alone.
   */
  const inspect = (t) => {
    pose(t);
    const own = new Map(meshes.map((mesh) => [mesh, mesh.material]));
    const { background } = scene;
    scene.background = null;
    renderer.setClearColor(0, 1);
    renderer.setRenderTarget(target);
    kubbs.forEach(({ mesh }, i) => (mesh.material = flat[i]));
    for (const mesh of others) mesh.material = black;
    renderer.render(scene, camera);
    const seen = readKubbs();
    for (const mesh of others) mesh.visible = false;
    const alone = kubbs.map((kubb, i) => {
      kubbs.forEach(({ mesh }) => (mesh.visible = mesh === kubb.mesh));
      renderer.render(scene, camera);
      return readKubbs()[i].count;
    });
    for (const mesh of meshes) {
      mesh.visible = true;
      mesh.material = own.get(mesh);
    }
    renderer.setRenderTarget(null);
    scene.background = background;
    return kubbs.map(({ mesh, pivot }, i) => ({
      tilt: MathUtils.radToDeg(mesh.getWorldQuaternion(new Quaternion()).angleTo(new Quaternion().setFromAxisAngle(Y, pivot.rotation.y))),
      foot: pivot.position.toArray(),
      box: seen[i].box,
      inView: seen[i].count / alone[i],
    }));
  };
  return { draw, inspect };
}

window.movie = start();
