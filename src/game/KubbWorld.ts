import * as CANNON from 'cannon-es';

import {
  Aim,
  BATON,
  GRAVITY,
  KING_SIZE,
  KUBB_SIZE,
  PIECES,
  PLAYER_BASELINE_Z,
  PieceKind,
  PieceSpec,
  Projectile,
  THROW,
  crouchFor,
  launchVelocity,
  throwOrigin,
} from './court';
import { KnockSounds } from './knockSound';
import { LandSounds } from './landSound';
import { RollSounds } from './rollSound';
import { PEBBLE, Pebble } from './pebbles';
import type { Obstacle } from './rules';
import { DEFAULT_STAGE, GROUNDS, Ground, RollModel, STAGES } from './stages';
import { STANDARD_STATS, Stats, deflectionFactor, hitFactor, inkastBite, inkastRollFactor } from './stats';

const FIXED_STEP = 1 / 450; // Small step so a 22 m/s baton (THROW.maxSpeed) cannot tunnel through a 7 cm kubb.
/**
 * The most substeps one frame runs; time beyond them is dropped. `step` counts its substeps itself (issue #282):
 * cannon-es's own catch-up also gives up once a frame's substeps take longer than one substep lasts, 2.2 ms of wall
 * time, which a phone spends on one or two of them, so the physics ran at a fraction of real time there.
 */
const MAX_SUBSTEPS = 20;
/** Below these speeds (m/s, rad/s) a body counts as at rest. */
const SETTLE_SPEED = 0.15;
const SETTLE_SPIN = 0.6;
/** Seconds of simulated time the baton and every piece must stay at rest before the throw is judged. */
const SETTLE_HOLD = 0.4;
/** Simulated seconds after landing (at once for a baton) after which a throw is judged even if something still moves. */
const FLIGHT_TIMEOUT = 6;
/**
 * Frame seconds after which a throw is judged however little of it has been simulated (issue #279). On a device too
 * slow to keep up, MAX_SUBSTEPS drops substeps and simulated time falls behind, so `FLIGHT_TIMEOUT` alone could keep the
 * match waiting much longer than 6 s. Twice that, it only ever cuts in where the physics runs at under half speed.
 */
const FRAME_TIMEOUT = FLIGHT_TIMEOUT * 2;
/**
 * A baton standing on its end (issue #279): its up axis within ~30° of vertical. Its end grips the ground, which
 * cannon-es leaves out, so the baton would twist in place about its own axis for seconds and hold up the judging.
 */
const STANDING_UP_Y = Math.cos((30 * Math.PI) / 180);
/** Twist the ground takes out of a baton standing on its end, as a share of friction × g ÷ radius: a flat disc's 4/3. */
const END_GRIP = 4 / 3;
/** A piece counts as knocked down once its up axis tilts past ~60°. */
const KNOCKED_UP_Y = 0.5;
/** A kubb at rest that tilts past ~20° without going down is leaning: luck may tip it over (issue #87). */
const LEANING_UP_Y = Math.cos((20 * Math.PI) / 180);

/** Where pieces out of play wait: under the grass, out of sight and out of the simulation's way. */
const PARK_Y = -5;
/** Half a turn about the vertical axis: maps one team's frame onto the other's. */
const HALF_TURN = new CANNON.Quaternion(0, 1, 0, 0);
/** End-over-end spin of a kubb thrown in, rad/s: slower than a baton's, as a kubb is tossed rather than whipped. */
const INKAST_SPIN = THROW.spin * 0.5;

/**
 * Collision groups. A kubb thrown in collides with the ground and the pebbles only: it passes through the other
 * pieces, so it never fells, pushes or is stopped by a kubb standing on the field. Everything else collides with all.
 */
const GROUP = { piece: 1, ground: 2, inkast: 4, pebble: 8 } as const;
const ALL = -1;
/** cannon-es's default, which the pieces keep on the field. */
const PIECE_ANGULAR_DAMPING = 0.01;
/**
 * How a kubb thrown in behaves on the ground, tuned so it tumbles and rolls on a little after landing as a
 * real one does instead of a rigid block's bounding off its corners. It keeps `INKAST_BOUNCE` of the
 * ground's restitution; while it touches the ground its spin is capped at `INKAST_SPIN_FLOOR` plus its
 * speed over `INKAST_SPIN_RADIUS`; its spin dies away by `INKAST_ANGULAR_DAMPING`.
 */
const INKAST_BOUNCE = 0.3;
const INKAST_SPIN_FLOOR = 2;
const INKAST_SPIN_RADIUS = 0.15;
const INKAST_ANGULAR_DAMPING = 0.3;
/** How fast, per second at full bite, backspin takes the tumble out of an inkast kubb once it has landed (issue #168). */
const INKAST_BITE_RATE = 30;

/** Wood striking stone: a little livelier than wood on wood, and it slips. */
const STONE_CONTACT = { friction: 0.25, restitution: 0.35 } as const;

export interface Piece {
  spec: PieceSpec;
  body: CANNON.Body;
}

interface BodyPair {
  bodyA: CANNON.Body;
  bodyB: CANNON.Body;
}

export type ThrowState = 'holding' | 'flying' | 'settled';

/**
 * Something the physics did that makes a sound (issue #99): what was thrown leaving the hand, wood striking
 * wood, a piece toppling onto the grass, what was thrown landing, an inkast kubb rolling on after landing.
 * `strength` 0 to 1 says how hard.
 */
export type WorldSound = 'swish' | 'knock' | 'fall' | 'land' | 'roll';
export interface SoundEvent {
  sound: WorldSound;
  strength: number;
}

/** A point in the world, m. */
export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/**
 * A moment of a baton throw the player should feel (issue #233), reported as it happens. `strike`: the baton touching a
 * kubb or the king it had not touched yet this throw, at `at`, `strength` 0 to 1 saying how hard, and `struck` the
 * pieces touched so far this throw, this one included. `down`: more of the field going down, `kubbs` being how many
 * kubbs have gone down so far this throw and `kingFell` whether the king went down just now. Only reported: nothing
 * here changes how the throw plays out.
 */
export type Impact =
  | { kind: 'strike'; piece: PieceKind; at: Point3; strength: number; struck: number }
  | { kind: 'down'; kubbs: number; kingFell: boolean };

/** Speeds, m/s: slower than the first, a contact is silent; at `loudest` or faster it sounds at full strength. */
const SOUND_SPEED = { knock: 0.6, land: 1.5, loudest: { knock: 8, land: 10 } } as const;
/** Ground speed, m/s, an inkast kubb needs on its first landing to be heard rolling on, and its loudest.
 *  Issue #371: only a kubb still travelling properly is heard, and never at full strength. */
const ROLL_SPEED = { least: 2.4, loudest: 9 } as const;
/** A piece toppling is heard as it comes down: its up axis this close to lying flat. */
const THUD_UP_Y = 0.25;

export interface Spot {
  x: number;
  z: number;
}

/** A pebble where it lies on the court, `y` being the height of the stone's centre (below the ground). */
export type LaidPebble = Pebble & { y: number };

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Where a body is and how it is turned. */
export interface Pose {
  p: Point3;
  q: Quat;
}

/**
 * A piece as `snapshot` records it. field: on the court as it lies. felled: a field kubb taken off the field as it
 * went down (issue #244), which still counts as down. parked: off the field, waiting to be thrown in.
 */
export interface PieceState extends Pose {
  id: string;
  place: 'field' | 'felled' | 'parked';
}

/**
 * The field at rest between throws (online play, issue #283): every piece, the baton (`loose` while it lies on the
 * court after a throw, else out of play or in hand), the throwing line and the pebbles, in the frame of the team to
 * throw. `restore` sets a world up exactly so.
 */
export interface WorldSnapshot {
  pieces: PieceState[];
  baton: Pose & { loose: boolean };
  throwLine: number;
  /** Where the thrower stands along the line. */
  standX: number;
  pebbles: Pebble[];
}

/**
 * The physics side of the game. React components read body transforms each frame and call the
 * throw/reset methods; nothing here knows about rendering or the rules.
 *
 * Positions are always in the frame of the team to throw: it stands behind +Z and throws toward -Z.
 * `flip` turns the whole field round when the turn passes.
 */
export class KubbWorld {
  readonly world: CANNON.World;
  readonly pieces: Piece[];
  readonly baton: CANNON.Body;
  /** Pebbles on the court, each fixed in place, as `setPebbles` laid them; positions turn with `flip`. */
  private stones: { pebble: Pebble; body: CANNON.Body }[] = [];
  private readonly stone: CANNON.Material;

  private readonly byId: Map<string, Piece>;
  private readonly kubbBodies: Set<CANNON.Body>;
  /** Kubbs off the field: felled at the end of a turn and waiting to be thrown in. */
  private readonly parked = new Set<string>();
  /** The field kubbs, which leave the field the moment a baton fells them (issue #244); set by Match. */
  private fieldKubbs: ReadonlySet<string> = new Set();
  /**
   * Field kubbs taken off the field as they went down (issue #244). They still count as down, as they would lying
   * on the grass, until stood up again or put away to be thrown in.
   */
  private readonly felledOff = new Set<string>();
  /** Felled field kubbs still visible: they sink away once at rest (issue #249). */
  private readonly clearing = new Map<string, { rest: number; age: number; sinking: boolean }>();
  /** The baton, or the kubb being thrown in. */
  private held: CANNON.Body;
  private throwState: ThrowState = 'holding';
  /**
   * Simulated seconds, not frame seconds: on a device too slow for MAX_SUBSTEPS to keep up, the physics
   * runs slower than the frames. Timing the throw in frames would judge it before the pieces stop.
   */
  private simTime = 0;
  /** Frame seconds handed to `step` not simulated yet: less than one substep, unless MAX_SUBSTEPS cut a frame short. */
  private unsimulated = 0;
  private flightTime = 0;
  /** Frame seconds since the throw left the hand, as `step` was given them. */
  private frameTime = 0;
  private stillTime = 0;
  private standX = 0;
  /** How far the thrower crouches: as the pull calls for while holding, and as they let go after a throw. */
  private crouchLevel = 0;
  private lineZ = PLAYER_BASELINE_Z;
  private readonly groundBody: CANNON.Body;
  private readonly groundContact: CANNON.ContactMaterial;
  /** Ground against a kubb being thrown in: deader than against a baton, see `setGround`. */
  private readonly inkastContact: CANNON.ContactMaterial;
  private readonly wood: CANNON.Material;
  private readonly inkastWood: CANNON.Material;
  private groundKind: Ground = GROUNDS[STAGES[DEFAULT_STAGE].ground];
  /** Whether the thrown baton or kubb touched the ground on the last physics step. */
  private heldOnGround = false;
  /** Kubbs down so far during the baton in flight, and the order they went down in. */
  private readonly downDuringThrow = new Set<string>();
  private readonly falls: string[][] = [];
  /** How near, along the ground, the baton in flight has come to the king while low enough to fell it, m. */
  private kingPass = Infinity;
  /** Who throws next, set by Match: their ratings shape the baton and the inkast kubb. */
  private thrower: Stats = STANDARD_STATS;
  /** Which way the baton in flight was thrown, along the ground. */
  private heading = { x: 0, z: -1 };
  /** Each kubb's velocity and spin at the end of the last physics step, to tell what a strike changed. */
  private readonly lastMotion = new Map<CANNON.Body, { v: CANNON.Vec3; w: CANNON.Vec3 }>();
  /** Whether the baton just came off a kubb. */
  private struck = false;
  /** Whether the kubb thrown in has touched the ground yet. */
  private inkastTouched = false;
  private readonly soundListeners = new Set<(e: SoundEvent) => void>();
  private readonly impactListeners = new Set<(e: Impact) => void>();
  /** Pieces the baton in flight has touched this throw, so each is reported struck once. */
  private readonly touched = new Set<CANNON.Body>();
  /** What was last reported down this throw: kubbs gone down and whether the king is. */
  private reportedDown = { kubbs: 0, king: false };
  /** Pieces already heard lying on the ground during this throw, so each thuds once. */
  private readonly thudded = new Set<CANNON.Body>();
  /** Which landings of what was thrown, a baton (issue #297) or a kubb thrown in (issue #308), are heard this throw. */
  private readonly thrownLands = new LandSounds();
  private readonly knocks = new KnockSounds();
  /** Rolling heard once a throw, not at every ground contact of the tumble. */
  private readonly rolls = new RollSounds();
  /** Sounds and impacts are not told while true: see `quietly`. */
  private quiet = false;

  constructor() {
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0), allowSleep: true });

    const earth = new CANNON.Material('ground');
    const wood = new CANNON.Material('wood');
    this.wood = wood;
    this.inkastWood = new CANNON.Material('inkast');
    this.groundContact = new CANNON.ContactMaterial(earth, wood, {});
    this.world.addContactMaterial(this.groundContact);
    this.inkastContact = new CANNON.ContactMaterial(earth, this.inkastWood, {});
    this.world.addContactMaterial(this.inkastContact);
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(wood, wood, { friction: 0.3, restitution: 0.2 }),
    );
    this.stone = new CANNON.Material('stone');
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.stone, wood, STONE_CONTACT));
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.stone, this.inkastWood, STONE_CONTACT));

    this.groundBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: earth,
      collisionFilterGroup: GROUP.ground,
    });
    this.groundBody.addShape(new CANNON.Plane());
    this.groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(this.groundBody);

    this.pieces = PIECES.map((spec) => {
      const size = spec.kind === 'king' ? KING_SIZE : KUBB_SIZE;
      const body = new CANNON.Body({
        mass: spec.kind === 'king' ? 1.2 : 0.4,
        material: wood,
        shape: new CANNON.Box(new CANNON.Vec3(size.w / 2, size.h / 2, size.d / 2)),
        sleepSpeedLimit: 0.05,
        sleepTimeLimit: 0.3,
      });
      this.world.addBody(body);
      return { spec, body };
    });
    this.byId = new Map(this.pieces.map((p) => [p.spec.id, p]));
    this.kubbBodies = new Set(this.pieces.filter((p) => p.spec.kind === 'kubb').map((p) => p.body));

    // cannon-es cylinders are aligned with the Y axis, like three's CylinderGeometry.
    this.baton = new CANNON.Body({
      mass: 0.9,
      material: wood,
      shape: new CANNON.Cylinder(BATON.radius, BATON.radius, BATON.length, 12),
      angularDamping: 0.25,
      allowSleep: false,
    });
    this.world.addBody(this.baton);
    this.held = this.baton;
    this.setGround(this.groundKind);
    // After the contacts are solved and before the bodies move.
    this.world.addEventListener('endContact', (e: BodyPair) => {
      if (this.struckKubb(e)) this.struck = true;
    });
    // Fired before the contacts are solved, so the bodies still move as they met.
    this.world.addEventListener('beginContact', (e: BodyPair) => {
      this.soundContact(e);
      this.strikeContact(e);
    });
    this.world.addEventListener('preStep', () => {
      this.strike();
      this.deflect();
      this.resistGround();
    });
    this.world.addEventListener('postStep', () => {
      this.noteMotion();
      this.scaleInkastRoll();
      this.simTime += FIXED_STEP;
      this.recordFalls();
      this.clearFelled();
      this.watchKing();
      this.hearThuds();
      this.reportDowns();
    });

    this.resetAll();
  }

  /** Calls `listener` with every sound the physics makes from now on; returns a function that stops it. */
  onSound(listener: (e: SoundEvent) => void): () => void {
    this.soundListeners.add(listener);
    return () => this.soundListeners.delete(listener);
  }

  /**
   * Runs `play` with the world's sounds and impacts kept to itself (issue #330): a throw played to rest in an instant
   * would otherwise knock, thud and shake all at once. Only the telling is held back: the physics runs exactly as it
   * does when heard.
   */
  quietly(play: () => void): void {
    const was = this.quiet;
    this.quiet = true;
    try {
      play();
    } finally {
      this.quiet = was;
    }
  }

  private emit(sound: WorldSound, strength: number): void {
    if (this.quiet) return;
    const e = { sound, strength: Math.min(1, Math.max(0, strength)) };
    for (const l of this.soundListeners) tell(l, e);
  }

  /** Calls `listener` with every impact of a baton throw from now on; returns a function that stops it. */
  onImpact(listener: (e: Impact) => void): () => void {
    this.impactListeners.add(listener);
    return () => this.impactListeners.delete(listener);
  }

  private emitImpact(e: Impact): void {
    if (this.quiet) return;
    for (const l of this.impactListeners) tell(l, e);
  }

  /** The baton in flight touching a piece for the first time this throw, where the two met. */
  private strikeContact({ bodyA, bodyB }: BodyPair): void {
    if (this.impactListeners.size === 0 || this.held !== this.baton || this.throwState !== 'flying') return;
    const other = bodyA === this.baton ? bodyB : bodyB === this.baton ? bodyA : null;
    const piece = other && this.pieces.find((p) => p.body === other);
    if (!other || !piece || this.touched.has(other)) return;
    this.touched.add(other);
    // The contacts are solved after this event, so the world still holds the ones just found.
    const contact = this.world.contacts.find(
      (c) => (c.bi === this.baton && c.bj === other) || (c.bi === other && c.bj === this.baton),
    );
    const at = contact
      ? { x: contact.bi.position.x + contact.ri.x, y: contact.bi.position.y + contact.ri.y, z: contact.bi.position.z + contact.ri.z }
      : { x: other.position.x, y: other.position.y, z: other.position.z };
    const speed = this.baton.velocity.vsub(other.velocity).length();
    this.emitImpact({
      kind: 'strike',
      piece: piece.spec.kind,
      at,
      strength: Math.min(1, speed / SOUND_SPEED.loudest.knock),
      struck: this.touched.size,
    });
  }

  /** After each physics step of a baton throw: reports more kubbs, or the king, going down. */
  private reportDowns(): void {
    if (this.impactListeners.size === 0 || this.throwState !== 'flying' || this.held !== this.baton) return;
    const kubbs = this.falls.reduce((n, group) => n + group.length, 0);
    const king = this.kingKnocked();
    if (kubbs === this.reportedDown.kubbs && king === this.reportedDown.king) return;
    const kingFell = king && !this.reportedDown.king;
    const more = kubbs > this.reportedDown.kubbs;
    this.reportedDown = { kubbs, king };
    if (more || kingFell) this.emitImpact({ kind: 'down', kubbs, kingFell });
  }

  /** Wood on wood knocks; what was thrown thuds as it lands, and an inkast kubb rolls on after its first landing. */
  private soundContact({ bodyA, bodyB }: BodyPair): void {
    if (this.soundListeners.size === 0) return;
    if (bodyA.type !== CANNON.Body.DYNAMIC && bodyB.type !== CANNON.Body.DYNAMIC) return;
    const speed = bodyA.velocity.vsub(bodyB.velocity).length();
    const ground = bodyA === this.groundBody ? bodyB : bodyB === this.groundBody ? bodyA : null;
    if (ground === null) {
      if (speed < SOUND_SPEED.knock) return;
      const strength = speed / SOUND_SPEED.loudest.knock;
      if (this.knocks.hear(bodyA.id, bodyB.id, this.simTime, Math.min(1, strength))) this.emit('knock', strength);
      return;
    }
    // Pieces toppling are heard by `hearThuds`: a kubb tipping over never leaves the ground to land on it.
    if (ground !== this.held || this.throwState !== 'flying' || speed < SOUND_SPEED.land) return;
    const strength = speed / SOUND_SPEED.loudest.land;
    if (this.thrownLands.hear(this.simTime, Math.min(1, strength))) this.emit('land', strength);
    const rolling = Math.hypot(ground.velocity.x, ground.velocity.z);
    if (ground !== this.baton && !this.inkastTouched && rolling >= ROLL_SPEED.least && this.rolls.hear()) {
      this.emit('roll', rolling / ROLL_SPEED.loudest);
    }
  }

  /** After each physics step of a throw: a thud for each piece on the field that has just come down flat. */
  private hearThuds(): void {
    if (this.throwState !== 'flying' || this.soundListeners.size === 0) return;
    for (const { body } of this.onField()) {
      if (this.thudded.has(body) || upY(body) > THUD_UP_Y) continue;
      this.thudded.add(body);
      this.emit('fall', 0.4 + body.angularVelocity.length() / 10);
    }
  }

  /** What the court is laid on. */
  get ground(): Ground {
    return this.groundKind;
  }

  /** The ratings of whoever throws next. */
  setThrower(stats: Stats): void {
    this.thrower = stats;
  }

  /** Lays the court on `ground`: changes how wood bounces, slides and rolls on it. */
  setGround(ground: Ground): void {
    this.groundKind = ground;
    this.groundContact.friction = ground.friction;
    this.groundContact.restitution = ground.restitution;
    this.inkastContact.friction = ground.friction;
    this.inkastContact.restitution = ground.restitution * INKAST_BOUNCE;
  }

  /** How far this thrower's inkast kubb rolls on this ground, as a share of the standard. */
  private get inkastRoll(): number {
    return inkastRollFactor(this.thrower, this.groundKind.id);
  }

  /** The kubb in a contact between the baton in flight and a kubb, or null for any other contact. */
  private struckKubb({ bodyA, bodyB }: BodyPair): CANNON.Body | null {
    if (this.held !== this.baton || this.throwState !== 'flying') return null;
    const other = bodyA === this.baton ? bodyB : bodyB === this.baton ? bodyA : null;
    return other && this.kubbBodies.has(other) ? other : null;
  }

  /** How far off the baton's line `kubb` stands, from 0 (dead centre) to 1 (the baton's edge on the kubb's). */
  private offCentre(kubb: CANNON.Body): number {
    const { heading: d } = this;
    const dx = kubb.position.x - this.baton.position.x;
    const dz = kubb.position.z - this.baton.position.z;
    const off = Math.abs(dx * -d.z + dz * d.x);
    return Math.min(1, off / (KUBB_SIZE.w / 2 + BATON.radius));
  }

  /** After each physics step of a baton throw: how every kubb moves, for `strike` on the next step. */
  private noteMotion(): void {
    if (this.held !== this.baton || this.throwState !== 'flying') return;
    for (const body of this.kubbBodies) {
      const m = this.lastMotion.get(body) ?? { v: new CANNON.Vec3(), w: new CANNON.Vec3() };
      m.v.copy(body.velocity);
      m.w.copy(body.angularVelocity);
      this.lastMotion.set(body, m);
    }
  }

  /**
   * Power and spin (issue #87): on every step the baton touches a kubb, once the physics has solved the
   * contact, what the contact did to the kubb's sliding and turning is scaled by the thrower's hit factor.
   */
  private strike(): void {
    for (const c of this.world.contacts) {
      const kubb = this.struckKubb({ bodyA: c.bi, bodyB: c.bj });
      const before = kubb && this.lastMotion.get(kubb);
      if (!kubb || !before) continue;
      const extra = hitFactor(this.thrower, this.offCentre(kubb)) - 1;
      if (extra === 0) continue;
      const v = kubb.velocity;
      v.x += extra * (v.x - before.v.x);
      v.z += extra * (v.z - before.v.z);
      const w = kubb.angularVelocity;
      w.vadd(w.vsub(before.w).scale(extra), w);
      // A kubb touched by the baton on two contact points this step is scaled once.
      before.v.copy(v);
      before.w.copy(w);
    }
  }

  /**
   * Spin (issue #87): right after the baton strikes a kubb, its sideways deflection from the line it was
   * thrown on, and any rebound back along it, are scaled by the thrower's deflection factor.
   */
  private deflect(): void {
    if (!this.struck) return;
    this.struck = false;
    const k = deflectionFactor(this.thrower);
    if (k === 1) return;
    const v = this.baton.velocity;
    const d = this.heading;
    let along = v.x * d.x + v.z * d.z;
    const perpX = (v.x - along * d.x) * k;
    const perpZ = (v.z - along * d.z) * k;
    if (along < 0) along *= k;
    v.x = along * d.x + perpX;
    v.z = along * d.z + perpZ;
  }

  /**
   * What cannon-es leaves out of wood on soft ground, for the thrown baton or kubb. On each landing the
   * ground soaks up `absorb` of its speed and spin; while it lies on the ground, rolling resistance slows
   * it by `rolling` × g, never pushing it backward.
   */
  private resistGround(): void {
    const { held, groundBody } = this;
    const touching = this.world.contacts.some(
      (c) => (c.bi === held && c.bj === groundBody) || (c.bj === held && c.bi === groundBody),
    );
    const landed = touching && !this.heldOnGround;
    this.heldOnGround = touching;
    if (!touching || held.type !== CANNON.Body.DYNAMIC) return;
    const v = held.velocity;
    if (landed) {
      const keep = 1 - this.groundKind.absorb;
      if (held !== this.baton) this.inkastTouched = true;
      v.scale(keep, v);
      held.angularVelocity.scale(keep, held.angularVelocity);
    }
    if (held === this.baton) this.gripEnd();
    else {
      // A block landing on a corner picks up far more spin than a real kubb keeps on grass or sand.
      const w = held.angularVelocity;
      const most = INKAST_SPIN_FLOOR + v.length() / INKAST_SPIN_RADIUS;
      if (w.length() > most) w.scale(most / w.length(), w);
      // Backspin bites into the ground: the kubb stops turning instead of tumbling on in place.
      const bite = inkastBite(this.thrower);
      if (bite > 0) w.scale(Math.exp(-INKAST_BITE_RATE * bite * this.world.dt), w);
    }
    const speed = Math.hypot(v.x, v.z);
    if (speed === 0) return;
    const keep = Math.max(0, speed - this.groundKind.rolling * GRAVITY * this.world.dt) / speed;
    v.x *= keep;
    v.z *= keep;
  }

  /**
   * The ground gripping the end of a baton that stands on it (issue #279): its twist about its own axis stops as
   * friction on a flat disc stops it, at friction × g × `END_GRIP` ÷ radius. Its tumble is left to the physics.
   */
  private gripEnd(): void {
    const axis = this.baton.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
    if (Math.abs(axis.y) < STANDING_UP_Y) return;
    const w = this.baton.angularVelocity;
    const twist = w.dot(axis);
    const most = ((this.groundKind.friction * GRAVITY * END_GRIP) / BATON.radius) * this.world.dt;
    const cut = Math.sign(twist) * Math.min(Math.abs(twist), most);
    w.x -= axis.x * cut;
    w.y -= axis.y * cut;
    w.z -= axis.z * cut;
  }

  /**
   * Backspin and the favorite ground (issues #87, #129, #168): once the kubb thrown in has touched the ground, how far
   * it travels over the ground on each physics step is stretched by the thrower's inkast roll factor, so it comes
   * to rest exactly `factor` as far from where it landed. Its speed and spin are left alone: scaling them instead
   * changes how a tumbling block lands on its corners, which swamps the factor.
   */
  private scaleInkastRoll(): void {
    const { held } = this;
    if (held === this.baton || !this.inkastTouched || this.throwState !== 'flying') return;
    const extra = this.inkastRoll - 1;
    if (extra === 0) return;
    held.position.x += extra * (held.position.x - held.previousPosition.x);
    held.position.z += extra * (held.position.z - held.previousPosition.z);
  }

  get state(): ThrowState {
    return this.throwState;
  }

  /** Where the thrower stands along the throwing line. */
  get standingAt(): number {
    return this.standX;
  }

  /** Z of the line the thrower stands on: the baseline, or an advantage line in front of it. */
  get throwLine(): number {
    return this.lineZ;
  }

  /** How far what is in hand, the baton or a kubb, is predicted to roll on after landing on this ground. */
  get roll(): RollModel {
    if (this.held === this.baton) return this.groundKind.roll;
    // Rolling distance goes with the square of the speed kept on landing.
    const { keep, decel } = this.groundKind.inkastRoll;
    return { keep: keep * Math.sqrt(this.inkastRoll), decel };
  }

  /** The body in hand or in the air: the baton, or a kubb being thrown in. */
  get projectile(): CANNON.Body {
    return this.held;
  }

  /** What is in hand or in the air: the baton, or a kubb being thrown in. */
  get projectileKind(): Projectile {
    return this.held === this.baton ? 'baton' : 'kubb';
  }

  /**
   * How far the thrower crouches, 0 standing to 1 fully crouched: while holding, as last set by `crouchFor`;
   * once thrown, as they let go.
   */
  get crouch(): number {
    return this.crouchLevel;
  }

  /**
   * Crouches the thrower as a throw at `power` calls for while it is set up, or stands them up for null; what is
   * in hand goes with them.
   */
  crouchFor(power: number | null): void {
    if (this.throwState !== 'holding') return;
    const crouch = power === null ? 0 : crouchFor(power, this.projectileKind);
    if (crouch === this.crouchLevel) return;
    this.crouchLevel = crouch;
    this.placeInHand();
  }

  /** Puts every piece back on its starting spot and the baton back in hand. */
  resetAll(): void {
    this.parked.clear();
    this.felledOff.clear();
    this.clearing.clear();
    for (const { spec, body } of this.pieces) {
      const size = spec.kind === 'king' ? KING_SIZE : KUBB_SIZE;
      this.setSolid(body, CANNON.Body.DYNAMIC);
      placeAt(body, spec.x, size.h / 2, spec.z);
      body.wakeUp();
    }
    this.lineZ = PLAYER_BASELINE_Z;
    this.returnBaton();
  }

  /** Brings the baton back to the thrower's hand, ready for the next throw. */
  returnBaton(): void {
    this.setSolid(this.baton, CANNON.Body.KINEMATIC);
    this.held = this.baton;
    this.throwState = 'holding';
    this.crouchLevel = 0;
    this.placeInHand();
  }

  /** Puts a parked kubb in the thrower's hand to be thrown in; the baton is put away meanwhile. */
  holdKubb(id: string): void {
    setGhost(this.baton);
    placeAt(this.baton, 0, PARK_Y, 0);
    const body = this.piece(id).body;
    setGhost(body);
    this.held = body;
    this.throwState = 'holding';
    this.crouchLevel = 0;
    this.placeInHand();
  }

  /** Moves the thrower along the throwing line; whatever is in hand follows. */
  standAt(x: number): void {
    this.standX = x;
    if (this.throwState === 'holding') this.placeInHand();
  }

  setThrowLine(z: number): void {
    this.lineZ = z;
    if (this.throwState === 'holding') this.placeInHand();
  }

  private placeInHand(): void {
    const o = throwOrigin(this.standX, this.lineZ, this.crouchLevel);
    placeAt(this.held, o.x, o.y, o.z);
  }

  throwBaton(aim: Aim): void {
    if (this.throwState !== 'holding' || this.held !== this.baton) return;
    this.heading = { x: Math.sin(aim.yaw), z: -Math.cos(aim.yaw) };
    this.struck = false;
    this.lastMotion.clear();
    this.launch(aim, THROW.spin);
    this.downDuringThrow.clear();
    for (const id of this.knockedKubbs()) this.downDuringThrow.add(id);
    this.falls.length = 0;
    this.touched.clear();
    this.reportedDown = { kubbs: 0, king: this.kingKnocked() };
    this.kingPass = Infinity;
  }

  /**
   * Throws the kubb in hand with the aim a baton would take: it tumbles end over end through the air,
   * then bounces and rolls on the ground until it stops. It collides with the ground only, so it passes
   * through every other piece and fells none of them.
   */
  throwKubb(aim: Aim): void {
    if (this.throwState !== 'holding' || this.held === this.baton) return;
    const body = this.held;
    body.collisionResponse = true;
    body.material = this.inkastWood;
    body.angularDamping = INKAST_ANGULAR_DAMPING;
    body.collisionFilterGroup = GROUP.inkast;
    body.collisionFilterMask = GROUP.ground | GROUP.pebble;
    this.inkastTouched = false;
    this.launch(aim, INKAST_SPIN);
  }

  /**
   * Lets go of what is in hand with `aim`'s launch velocity, spinning end over end at `spin` rad/s, from as low
   * as `aim`'s power crouches the thrower.
   */
  private launch(aim: Aim, spin: number): void {
    this.crouchFor(aim.power);
    this.standAt(aim.x);
    const v = launchVelocity(aim);
    const body = this.held;
    body.type = CANNON.Body.DYNAMIC;
    body.velocity.set(v.x, v.y, v.z);
    // Around the horizontal axis perpendicular to the throw, top tipping forward.
    body.angularVelocity.set(-Math.cos(aim.yaw) * spin, 0, -Math.sin(aim.yaw) * spin);
    body.wakeUp();
    this.heldOnGround = false;
    this.thrownLands.reset();
    this.knocks.reset();
    this.rolls.reset();
    this.thudded.clear();
    for (const p of this.onField()) if (upY(p.body) <= THUD_UP_Y) this.thudded.add(p.body);
    this.emit('swish', this.held === this.baton ? aim.power : aim.power * 0.6);
    this.throwState = 'flying';
    this.flightTime = 0;
    this.frameTime = 0;
    this.stillTime = 0;
  }

  /**
   * Advances the simulation. Returns true on the frame the thrown baton or kubb comes to rest.
   *
   * Everything that decides how a throw plays out is done substep by substep, never frame by frame (issue #330): the
   * felled field kubbs sinking away and the throw coming to rest. However the frames fall, a fast phone, a slow one,
   * a hit stop or a throw played to rest at once (`playToRest`), the same throw takes the same substeps and comes to
   * rest on the same one, so it is judged the same.
   */
  step(dt: number): boolean {
    if (this.throwState === 'flying') this.frameTime += dt;
    if (this.simulate(dt)) return true;
    // Only a device too slow to keep up gets here: the physics running at under half speed (see FRAME_TIMEOUT).
    return this.throwState === 'flying' && this.settleIf(this.frameTime >= FRAME_TIMEOUT);
  }

  /**
   * Runs as many fixed substeps as `dt` frame seconds hold, up to MAX_SUBSTEPS, carrying the remainder over. Stops on
   * the substep the throw in the air comes to rest, the rest of the frame carried over too; returns whether it did.
   */
  private simulate(dt: number): boolean {
    this.unsimulated += dt;
    let substeps = 0;
    while (this.unsimulated >= FIXED_STEP && substeps < MAX_SUBSTEPS) {
      this.world.step(FIXED_STEP);
      this.unsimulated -= FIXED_STEP;
      substeps += 1;
      // Felled field kubbs sink away whether or not a throw is in the air: judging never waits for them (issue #282).
      this.advanceClearing(FIXED_STEP);
      if (this.throwState === 'flying' && this.cameToRest()) return true;
    }
    // A frame too long to catch up on is let go, so a slow frame never makes the next ones slower still.
    if (substeps === MAX_SUBSTEPS) this.unsimulated %= FIXED_STEP;
    return false;
  }

  /** After a substep of a throw: whether it has now come to rest, or run so long it is judged as it lies. */
  private cameToRest(): boolean {
    this.flightTime += FIXED_STEP;
    // A kubb hit, or left leaning, may still be toppling after the throw stops: wait for it to stand or lie. A felled
    // field kubb already counts as down however it lies, and touches nothing but the ground: it is not waited for.
    const still =
      atRest(this.held) && this.onField().every((p) => this.felledOff.has(p.spec.id) || atRest(p.body));
    this.stillTime = still ? this.stillTime + FIXED_STEP : 0;
    return this.settleIf(this.stillTime >= SETTLE_HOLD || this.flightTime >= FLIGHT_TIMEOUT);
  }

  /**
   * The kubbs that went down during the last baton throw, in the order they went down: one group per
   * physics step, so kubbs in the same group fell at the same moment. A kubb counts as down from the
   * step it first tilts past the knocked-down angle. Kubbs already down when the baton left the hand
   * are not listed.
   */
  fallOrder(): string[][] {
    return this.falls.map((group) => [...group]);
  }

  /** After each physics step of a baton throw: notes the kubbs that just went down. */
  private recordFalls(): void {
    if (this.throwState !== 'flying' || this.held !== this.baton) return;
    const fresh = this.knockedKubbs().filter((id) => !this.downDuringThrow.has(id));
    if (fresh.length === 0) return;
    for (const id of fresh) this.downDuringThrow.add(id);
    this.falls.push(fresh);
  }

  /**
   * The nearest the last baton thrown came to the king, along the ground, while low enough for its spinning ends to
   * reach the king: the distance between the baton's centre and the king's (issue #235). Infinity if it never came
   * down that low.
   * Watched only, for the praise of a near miss; it plays no part in the physics.
   */
  get kingNearMiss(): number {
    return this.kingPass;
  }

  /** After each physics step of a baton throw: how near the baton passed the king. */
  private watchKing(): void {
    if (this.throwState !== 'flying' || this.held !== this.baton) return;
    const b = this.baton.position;
    if (b.y > KING_SIZE.h + BATON.length / 2) return;
    const k = this.piece('king').body.position;
    this.kingPass = Math.min(this.kingPass, Math.hypot(b.x - k.x, b.z - k.z));
  }

  private settleIf(done: boolean): boolean {
    if (done) this.throwState = 'settled';
    return done;
  }

  isKnocked(piece: Piece): boolean {
    const up = piece.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
    return up.y < KNOCKED_UP_Y;
  }

  piece(id: string): Piece {
    const p = this.byId.get(id);
    if (!p) throw new Error(`No piece ${id}`);
    return p;
  }

  private onField(): Piece[] {
    return this.pieces.filter((p) => !this.parked.has(p.spec.id));
  }

  /** Ids of the kubbs that are down: lying on the field, or field kubbs taken off it as they went down. */
  knockedKubbs(): string[] {
    return this.pieces
      .filter((p) => p.spec.kind === 'kubb' && (this.felledOff.has(p.spec.id) || (!this.parked.has(p.spec.id) && this.isKnocked(p))))
      .map((p) => p.spec.id);
  }

  /** Names the field kubbs (issue #244): from now on each leaves the field as soon as a baton fells it. */
  setFieldKubbs(ids: Iterable<string>): void {
    this.fieldKubbs = new Set(ids);
  }

  /**
   * Starts taking field kubb `id` off the field: out of every collision but the ground at once, out of sight only once it has stopped and sunk away (issue #249), while it still
   * counts as down (issue #244). Does nothing to a kubb already off the field.
   */
  clearFelledKubb(id: string): void {
    if (this.felledOff.has(id)) return;
    this.felledOff.add(id);
    const { body } = this.piece(id);
    // Out of every collision except the ground, so it can topple and roll
    // to a stop without anything being thrown onto it, then sink away.
    body.collisionFilterMask = GROUP.ground;
    this.clearing.set(id, { rest: 0, age: 0, sinking: false });
  }

  /**
   * After each physics step of a baton throw: a field kubb that has just gone down stops counting there and then
   * (issue #244), so it neither rolls into another kubb nor blocks a throw; it sinks away once it stops (issue #249). It is heard going down.
   */
  /** Sink felled field kubbs away once they have come to rest. */
  private advanceClearing(dt: number): void {
    for (const [id, state] of this.clearing) {
      const body = this.piece(id).body;
      state.age += dt;
      if (state.sinking) {
        body.position.y -= dt * 0.45;
        if (body.position.y < -0.25) {
          this.clearing.delete(id);
          this.park(id, true);
        }
        continue;
      }
      state.rest = atRest(body) ? state.rest + dt : 0;
      // A short beat lying still, then sink; the age cap keeps the tempo
      // if it keeps rolling.
      if (state.rest >= 0.3 || state.age >= 3) {
        state.sinking = true;
        setGhost(body);
      }
    }
  }

  private clearFelled(): void {
    if (this.throwState !== 'flying' || this.held !== this.baton) return;
    for (const p of this.onField()) {
      if (!this.fieldKubbs.has(p.spec.id) || !this.isKnocked(p)) continue;
      this.emit('fall', 0.4 + p.body.angularVelocity.length() / 10);
      this.clearFelledKubb(p.spec.id);
    }
  }

  /** Ids of the kubbs on the field that lean past ~20° but are not down. */
  leaningKubbs(): string[] {
    return this.onField()
      .filter((p) => p.spec.kind === 'kubb' && !this.isKnocked(p) && upY(p.body) < LEANING_UP_Y)
      .map((p) => p.spec.id);
  }

  /** Lays a kubb flat on the ground, fallen the way it leans. */
  topple(id: string): void {
    const { body } = this.piece(id);
    const up = body.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
    const lean = Math.hypot(up.x, up.z) > 1e-6 ? new CANNON.Vec3(up.x, 0, up.z).unit() : new CANNON.Vec3(0, 0, -1);
    // A quarter turn about the horizontal axis that tips up onto the lean.
    const axis = new CANNON.Vec3(0, 1, 0).cross(lean);
    const { x, z } = body.position;
    placeAt(body, x + (lean.x * KUBB_SIZE.h) / 2, KUBB_SIZE.w / 2, z + (lean.z * KUBB_SIZE.h) / 2);
    body.quaternion.setFromAxisAngle(axis, Math.PI / 2);
    body.previousQuaternion.copy(body.quaternion);
    body.interpolatedQuaternion.copy(body.quaternion);
    body.wakeUp();
    this.emit('fall', 0.6);
  }

  kingKnocked(): boolean {
    return this.isKnocked(this.piece('king'));
  }

  positionOf(id: string): Spot {
    const { x, z } = this.piece(id).body.position;
    return { x, z };
  }

  /**
   * Where every piece on the field is, standing or not, except `except`, and every pebble, each with the room it takes
   * on the ground (issue #331): no kubb is stood on one, nor any further from where it fell than they make it.
   */
  occupiedSpots(except?: string): Obstacle[] {
    return [
      ...this.onField()
        .filter((p) => p.spec.id !== except)
        .map((p) => ({ ...this.positionOf(p.spec.id), r: footprintRadius(p.spec.kind === 'king' ? KING_SIZE : KUBB_SIZE, this.isKnocked(p)) })),
      ...this.stones.map(({ pebble, body: { position: p } }) => ({ x: p.x, z: p.z, r: pebble.radius })),
    ];
  }

  /** The pebbles on the court, where they lie in the frame of the team to throw; `y` is the stone's centre. */
  get pebbles(): LaidPebble[] {
    return this.stones.map(({ pebble, body: { position: p } }) => ({ ...pebble, x: p.x, y: p.y, z: p.z }));
  }

  /**
   * Lays `pebbles` on the court in the frame of the team to throw, in place of any there before. Each is a stone
   * sunk part way into the ground that never moves: a baton or kubb that meets it bounces off or is turned aside.
   */
  setPebbles(pebbles: readonly Pebble[]): void {
    for (const { body } of this.stones) this.world.removeBody(body);
    this.stones = pebbles.map((pebble) => {
      const body = new CANNON.Body({
        type: CANNON.Body.STATIC,
        material: this.stone,
        shape: new CANNON.Sphere(pebble.radius),
        collisionFilterGroup: GROUP.pebble,
        collisionFilterMask: ALL,
      });
      body.position.set(pebble.x, -pebble.radius * PEBBLE.sunk, pebble.z);
      this.world.addBody(body);
      return { pebble, body };
    });
  }

  /** Takes a kubb off the field. */
  park(id: string, keepFelled = false): void {
    if (!keepFelled) this.felledOff.delete(id);
    this.clearing.delete(id);
    this.parked.add(id);
    const { body } = this.piece(id);
    setGhost(body);
    placeAt(body, 0, PARK_Y, 0);
  }

  /** Stands a kubb upright at `at` and puts it (back) on the field. */
  standKubb(id: string, at: Spot): void {
    this.parked.delete(id);
    this.felledOff.delete(id);
    this.clearing.delete(id);
    const { body } = this.piece(id);
    this.setSolid(body, CANNON.Body.DYNAMIC);
    placeAt(body, at.x, KUBB_SIZE.h / 2, at.z);
    body.wakeUp();
  }

  /** The field as it lies now; take it only while nothing is in the air. */
  snapshot(): WorldSnapshot {
    const pose = (body: CANNON.Body): Pose => ({
      p: { x: body.position.x, y: body.position.y, z: body.position.z },
      q: { x: body.quaternion.x, y: body.quaternion.y, z: body.quaternion.z, w: body.quaternion.w },
    });
    return {
      pieces: this.pieces.map(({ spec, body }) => ({
        id: spec.id,
        place: this.felledOff.has(spec.id) ? 'felled' : this.parked.has(spec.id) ? 'parked' : 'field',
        ...pose(body),
      })),
      baton: { ...pose(this.baton), loose: this.baton.type === CANNON.Body.DYNAMIC },
      throwLine: this.lineZ,
      standX: this.standX,
      pebbles: this.stones.map(({ pebble, body }) => ({ ...pebble, x: body.position.x, z: body.position.z })),
    };
  }

  /**
   * Sets the field up as `snap` has it, every piece at rest. Nothing is left in hand: the baton lies where it was or
   * is put away, and the thrown state is over, so `returnBaton` or `holdKubb` puts the next throw in hand.
   */
  restore(snap: WorldSnapshot): void {
    this.clearing.clear();
    this.felledOff.clear();
    this.parked.clear();
    for (const state of snap.pieces) {
      const { body } = this.piece(state.id);
      if (state.place === 'field') {
        this.setSolid(body, CANNON.Body.DYNAMIC);
        setPose(body, state);
        body.wakeUp();
      } else {
        if (state.place === 'felled') this.felledOff.add(state.id);
        this.park(state.id, true);
      }
    }
    if (snap.baton.loose) this.setSolid(this.baton, CANNON.Body.DYNAMIC);
    else setGhost(this.baton);
    setPose(this.baton, snap.baton);
    this.held = this.baton;
    this.throwState = 'settled';
    this.lineZ = snap.throwLine;
    this.standX = snap.standX;
    this.setPebbles(snap.pebbles);
  }

  /** Turns the field half a turn, into the frame of the other team. */
  flip(): void {
    for (const { body } of this.stones) {
      body.position.set(-body.position.x, body.position.y, -body.position.z);
      body.aabbNeedsUpdate = true;
    }
    for (const body of [...this.pieces.map((p) => p.body), this.baton]) {
      const turn = (v: CANNON.Vec3) => v.set(-v.x, v.y, -v.z);
      turn(body.position);
      body.previousPosition.copy(body.position);
      body.interpolatedPosition.copy(body.position);
      turn(body.velocity);
      turn(body.angularVelocity);
      HALF_TURN.mult(body.quaternion, body.quaternion);
      body.previousQuaternion.copy(body.quaternion);
      body.interpolatedQuaternion.copy(body.quaternion);
    }
  }

  /** Takes part in collisions with everything as `type`, as plain wood. */
  private setSolid(body: CANNON.Body, type: typeof CANNON.Body.DYNAMIC | typeof CANNON.Body.KINEMATIC): void {
    body.type = type;
    body.collisionResponse = true;
    body.collisionFilterGroup = GROUP.piece;
    body.collisionFilterMask = ALL;
    if (body !== this.baton) {
      body.material = this.wood;
      body.angularDamping = PIECE_ANGULAR_DAMPING;
    }
  }
}

/**
 * Hands `event` to `listener`. A listener that fails is reported and passed over (issue #282): what only shows or
 * sounds the physics must never stop it. Thrown out of a physics step, the step would stop short every frame, and
 * the throw would never be judged.
 */
function tell<E>(listener: (event: E) => void, event: E): void {
  try {
    listener(event);
  } catch (error) {
    console.error(error);
  }
}

/** Moved by hand and passes through everything. */
function setGhost(body: CANNON.Body): void {
  body.type = CANNON.Body.KINEMATIC;
  body.collisionResponse = false;
}

/**
 * The radius of the circle a piece `size` takes on the ground: its square foot standing, its long side lying down
 * (a lying piece may lie any way round, so the circle is around its whole length).
 */
function footprintRadius(size: { w: number; h: number; d: number }, lying: boolean): number {
  return lying ? Math.hypot(size.h, size.w) / 2 : Math.hypot(size.w, size.d) / 2;
}

function placeAt(body: CANNON.Body, x: number, y: number, z: number): void {
  body.position.set(x, y, z);
  body.previousPosition.set(x, y, z);
  body.interpolatedPosition.set(x, y, z);
  body.quaternion.set(0, 0, 0, 1);
  body.previousQuaternion.set(0, 0, 0, 1);
  body.interpolatedQuaternion.set(0, 0, 0, 1);
  body.velocity.setZero();
  body.angularVelocity.setZero();
  body.force.setZero();
  body.torque.setZero();
}

/** Puts `body` at `pose`, still. */
function setPose(body: CANNON.Body, { p, q }: Pose): void {
  placeAt(body, p.x, p.y, p.z);
  body.quaternion.set(q.x, q.y, q.z, q.w);
  body.previousQuaternion.copy(body.quaternion);
  body.interpolatedQuaternion.copy(body.quaternion);
}

/** The y component of a body's up axis: 1 upright, 0 lying. */
function upY(body: CANNON.Body): number {
  return body.quaternion.vmult(new CANNON.Vec3(0, 1, 0)).y;
}

function atRest(body: CANNON.Body): boolean {
  return body.velocity.length() < SETTLE_SPEED && body.angularVelocity.length() < SETTLE_SPIN;
}
