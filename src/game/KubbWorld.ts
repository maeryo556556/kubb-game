import * as CANNON from 'cannon-es';

import {
  Aim,
  BATON,
  GRAVITY,
  KING_SIZE,
  KUBB_SIZE,
  PIECES,
  PLAYER_BASELINE_Z,
  PieceSpec,
  THROW,
  Vec3,
  launchVelocity,
  previewTrajectory,
  throwOrigin,
} from './court';
import { DEFAULT_STAGE, GROUNDS, Ground, STAGES } from './stages';

const FIXED_STEP = 1 / 450; // Small step so a 22 m/s baton (THROW.maxSpeed) cannot tunnel through a 7 cm kubb.
const MAX_SUBSTEPS = 20;
/** Below these speeds (m/s, rad/s) a body counts as at rest. */
const SETTLE_SPEED = 0.15;
const SETTLE_SPIN = 0.6;
/** Seconds of simulated time the baton and every piece must stay at rest before the throw is judged. */
const SETTLE_HOLD = 0.4;
/** Simulated seconds after landing (at once for a baton) after which a throw is judged even if something still moves. */
const FLIGHT_TIMEOUT = 6;
/** A piece counts as knocked down once its up axis tilts past ~60°. */
const KNOCKED_UP_Y = 0.5;

/** Where pieces out of play wait: under the grass, out of sight and out of the simulation's way. */
const PARK_Y = -5;
/** Half a turn about the vertical axis: maps one team's frame onto the other's. */
const HALF_TURN = new CANNON.Quaternion(0, 1, 0, 0);
const INKAST_FLIGHT_POINTS = 30;
const INKAST_ROLL_POINTS = 10;

export interface Piece {
  spec: PieceSpec;
  body: CANNON.Body;
}

export type ThrowState = 'holding' | 'flying' | 'settled';

export interface Spot {
  x: number;
  z: number;
}

/** A kubb thrown in: it follows the predicted path instead of the physics, and passes through other pieces. */
interface InkastFlight {
  body: CANNON.Body;
  points: Vec3[];
  /** Seconds from release at which each point is reached. */
  times: number[];
  axis: CANNON.Vec3;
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

  private readonly byId: Map<string, Piece>;
  /** Kubbs off the field: felled at the end of a turn and waiting to be thrown in. */
  private readonly parked = new Set<string>();
  /** The baton, or the kubb being thrown in. */
  private held: CANNON.Body;
  private inkast: InkastFlight | null = null;
  private throwState: ThrowState = 'holding';
  /**
   * Simulated seconds, not frame seconds: on a slow device cannon-es drops substeps, so the physics
   * runs slower than the frames. Timing the throw in frames would judge it before the pieces stop.
   */
  private simTime = 0;
  private flightTime = 0;
  private stillTime = 0;
  private standX = 0;
  private lineZ = PLAYER_BASELINE_Z;
  private readonly groundBody: CANNON.Body;
  private readonly groundContact: CANNON.ContactMaterial;
  private groundKind: Ground = GROUNDS[STAGES[DEFAULT_STAGE].ground];
  /** Whether the baton touched the ground on the last physics step. */
  private batonOnGround = false;
  /** Kubbs down so far during the baton in flight, and the order they went down in. */
  private readonly downDuringThrow = new Set<string>();
  private readonly falls: string[][] = [];

  constructor() {
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0), allowSleep: true });

    const earth = new CANNON.Material('ground');
    const wood = new CANNON.Material('wood');
    this.groundContact = new CANNON.ContactMaterial(earth, wood, {});
    this.world.addContactMaterial(this.groundContact);
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(wood, wood, { friction: 0.3, restitution: 0.2 }),
    );

    this.groundBody = new CANNON.Body({ type: CANNON.Body.STATIC, material: earth });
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
    this.world.addEventListener('preStep', () => this.resistGround());
    this.world.addEventListener('postStep', () => {
      this.simTime += FIXED_STEP;
      this.recordFalls();
    });

    this.resetAll();
  }

  /** What the court is laid on. */
  get ground(): Ground {
    return this.groundKind;
  }

  /** Lays the court on `ground`: changes how wood bounces, slides and rolls on it. */
  setGround(ground: Ground): void {
    this.groundKind = ground;
    this.groundContact.friction = ground.friction;
    this.groundContact.restitution = ground.restitution;
  }

  /**
   * What cannon-es leaves out of wood on soft ground. On each landing the ground soaks up `absorb` of
   * the baton's speed and spin; while it lies on the ground, rolling resistance slows it by `rolling`
   * × g, never pushing it backward.
   */
  private resistGround(): void {
    const { baton, groundBody } = this;
    const touching = this.world.contacts.some(
      (c) => (c.bi === baton && c.bj === groundBody) || (c.bj === baton && c.bi === groundBody),
    );
    const landed = touching && !this.batonOnGround;
    this.batonOnGround = touching;
    if (!touching || baton.type !== CANNON.Body.DYNAMIC) return;
    const v = baton.velocity;
    if (landed) {
      v.scale(1 - this.groundKind.absorb, v);
      baton.angularVelocity.scale(1 - this.groundKind.absorb, baton.angularVelocity);
    }
    const speed = Math.hypot(v.x, v.z);
    if (speed === 0) return;
    const keep = Math.max(0, speed - this.groundKind.rolling * GRAVITY * this.world.dt) / speed;
    v.x *= keep;
    v.z *= keep;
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

  /** The body in hand or in the air: the baton, or a kubb being thrown in. */
  get projectile(): CANNON.Body {
    return this.held;
  }

  /** Puts every piece back on its starting spot and the baton back in hand. */
  resetAll(): void {
    this.parked.clear();
    for (const { spec, body } of this.pieces) {
      const size = spec.kind === 'king' ? KING_SIZE : KUBB_SIZE;
      setSolid(body, CANNON.Body.DYNAMIC);
      placeAt(body, spec.x, size.h / 2, spec.z);
      body.wakeUp();
    }
    this.lineZ = PLAYER_BASELINE_Z;
    this.returnBaton();
  }

  /** Brings the baton back to the thrower's hand, ready for the next throw. */
  returnBaton(): void {
    setSolid(this.baton, CANNON.Body.KINEMATIC);
    this.held = this.baton;
    this.inkast = null;
    this.throwState = 'holding';
    this.placeInHand();
  }

  /** Puts a parked kubb in the thrower's hand to be thrown in; the baton is put away meanwhile. */
  holdKubb(id: string): void {
    setGhost(this.baton);
    placeAt(this.baton, 0, PARK_Y, 0);
    const body = this.piece(id).body;
    setGhost(body);
    this.held = body;
    this.inkast = null;
    this.throwState = 'holding';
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
    const o = throwOrigin(this.standX, this.lineZ);
    placeAt(this.held, o.x, o.y, o.z);
  }

  throwBaton(aim: Aim): void {
    if (this.throwState !== 'holding' || this.held !== this.baton) return;
    this.standAt(aim.x);
    const v = launchVelocity(aim);
    const baton = this.baton;
    baton.type = CANNON.Body.DYNAMIC;
    baton.velocity.set(v.x, v.y, v.z);
    // Spin end over end around the horizontal axis perpendicular to the throw, top tipping forward.
    const { yaw } = aim;
    baton.angularVelocity.set(-Math.cos(yaw) * THROW.spin, 0, -Math.sin(yaw) * THROW.spin);
    baton.wakeUp();
    this.downDuringThrow.clear();
    for (const id of this.knockedKubbs()) this.downDuringThrow.add(id);
    this.falls.length = 0;
    this.startFlight();
  }

  /** Throws the kubb in hand along the same predicted path a baton with this aim would take. */
  throwKubb(aim: Aim): void {
    if (this.throwState !== 'holding' || this.held === this.baton) return;
    this.standAt(aim.x);
    const path = previewTrajectory(aim, this.lineZ, this.groundKind.roll, INKAST_FLIGHT_POINTS, INKAST_ROLL_POINTS);
    const points = [throwOrigin(aim.x, this.lineZ), ...path.flight, ...path.roll.slice(1)];
    const times = points.map((_, i) =>
      i <= INKAST_FLIGHT_POINTS
        ? (path.flightTime * i) / INKAST_FLIGHT_POINTS
        : path.flightTime + (path.rollTime * (i - INKAST_FLIGHT_POINTS)) / INKAST_ROLL_POINTS,
    );
    const axis = new CANNON.Vec3(-Math.cos(aim.yaw), 0, -Math.sin(aim.yaw));
    this.inkast = { body: this.held, points, times, axis };
    this.startFlight();
  }

  private startFlight(): void {
    this.throwState = 'flying';
    this.flightTime = 0;
    this.stillTime = 0;
  }

  /** Advances the simulation. Returns true on the frame the thrown baton or kubb comes to rest. */
  step(dt: number): boolean {
    const before = this.simTime;
    this.world.step(FIXED_STEP, dt, MAX_SUBSTEPS);
    if (this.throwState !== 'flying') return false;

    const simulated = this.simTime - before;
    this.flightTime += simulated;
    // When the thrown thing stops moving by itself; a kubb thrown in stops at the end of its path.
    let landedAt = 0;
    let thrownStill: boolean;
    if (this.inkast) {
      const { times } = this.inkast;
      this.moveInkast(this.flightTime);
      landedAt = times[times.length - 1];
      thrownStill = this.flightTime >= landedAt;
    } else {
      thrownStill = atRest(this.baton);
    }
    // A kubb hit, or left leaning, may still be toppling after the throw stops: wait for it to stand or lie.
    const still = thrownStill && this.onField().every((p) => atRest(p.body));
    this.stillTime = still ? this.stillTime + simulated : 0;
    return this.settleIf(this.stillTime >= SETTLE_HOLD || this.flightTime >= landedAt + FLIGHT_TIMEOUT);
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

  private settleIf(done: boolean): boolean {
    if (done) this.throwState = 'settled';
    return done;
  }

  private moveInkast(t: number): void {
    const { body, points, times, axis } = this.inkast!;
    const last = times.length - 1;
    const i = Math.max(1, times.findIndex((time) => time >= t));
    const j = t >= times[last] ? last : i;
    const span = times[j] - times[j - 1];
    const f = span > 0 ? Math.min(1, (t - times[j - 1]) / span) : 1;
    const a = points[j - 1];
    const b = points[j];
    const y = Math.max(KUBB_SIZE.w / 2, a.y + (b.y - a.y) * f);
    body.position.set(a.x + (b.x - a.x) * f, y, a.z + (b.z - a.z) * f);
    // Tumbles end over end in the air, then slides on its side.
    const angle = t < times[INKAST_FLIGHT_POINTS] ? t * THROW.spin * 0.5 : Math.PI / 2;
    body.quaternion.setFromAxisAngle(axis, angle);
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

  /** Ids of the kubbs on the field that are down. */
  knockedKubbs(): string[] {
    return this.onField()
      .filter((p) => p.spec.kind === 'kubb' && this.isKnocked(p))
      .map((p) => p.spec.id);
  }

  kingKnocked(): boolean {
    return this.isKnocked(this.piece('king'));
  }

  positionOf(id: string): Spot {
    const { x, z } = this.piece(id).body.position;
    return { x, z };
  }

  /** Where every piece on the field is, standing or not, except `except`. */
  occupiedSpots(except?: string): Spot[] {
    return this.onField()
      .filter((p) => p.spec.id !== except)
      .map((p) => this.positionOf(p.spec.id));
  }

  /** Takes a kubb off the field. */
  park(id: string): void {
    this.parked.add(id);
    const { body } = this.piece(id);
    setGhost(body);
    placeAt(body, 0, PARK_Y, 0);
  }

  /** Stands a kubb upright at `at` and puts it (back) on the field. */
  standKubb(id: string, at: Spot): void {
    this.parked.delete(id);
    const { body } = this.piece(id);
    setSolid(body, CANNON.Body.DYNAMIC);
    placeAt(body, at.x, KUBB_SIZE.h / 2, at.z);
    body.wakeUp();
  }

  /** Turns the field half a turn, into the frame of the other team. */
  flip(): void {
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
}

/** Takes part in collisions as `type`. */
function setSolid(body: CANNON.Body, type: typeof CANNON.Body.DYNAMIC | typeof CANNON.Body.KINEMATIC): void {
  body.type = type;
  body.collisionResponse = true;
}

/** Moved by hand and passes through everything. */
function setGhost(body: CANNON.Body): void {
  body.type = CANNON.Body.KINEMATIC;
  body.collisionResponse = false;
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

function atRest(body: CANNON.Body): boolean {
  return body.velocity.length() < SETTLE_SPEED && body.angularVelocity.length() < SETTLE_SPIN;
}
