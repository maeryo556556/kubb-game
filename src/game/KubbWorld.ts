import * as CANNON from 'cannon-es';

import {
  Aim,
  BATON,
  GRAVITY,
  KING_SIZE,
  KUBB_SIZE,
  PIECES,
  PieceSpec,
  THROW,
  launchVelocity,
  throwOrigin,
} from './court';

const FIXED_STEP = 1 / 240; // Small step so a 12 m/s baton cannot tunnel through a 7 cm kubb.
const MAX_SUBSTEPS = 10;
const SETTLE_SPEED = 0.15;
const SETTLE_SPIN = 0.6;
const SETTLE_HOLD = 0.4;
const FLIGHT_TIMEOUT = 6;
/** A piece counts as knocked down once its up axis tilts past ~60°. */
const KNOCKED_UP_Y = 0.5;

export interface Piece {
  spec: PieceSpec;
  body: CANNON.Body;
}

export type ThrowState = 'holding' | 'flying' | 'settled';

/**
 * The physics side of the prototype. React components read body transforms each frame
 * and call the throw/reset methods; nothing here knows about rendering.
 */
export class KubbWorld {
  readonly world: CANNON.World;
  readonly pieces: Piece[];
  readonly baton: CANNON.Body;

  private throwState: ThrowState = 'holding';
  private flightTime = 0;
  private stillTime = 0;
  private standX = 0;

  constructor() {
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0), allowSleep: true });

    const grass = new CANNON.Material('grass');
    const wood = new CANNON.Material('wood');
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(grass, wood, { friction: 0.35, restitution: 0.3 }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(wood, wood, { friction: 0.3, restitution: 0.2 }),
    );

    const ground = new CANNON.Body({ type: CANNON.Body.STATIC, material: grass });
    ground.addShape(new CANNON.Plane());
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(ground);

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

    // cannon-es cylinders are aligned with the Y axis, like three's CylinderGeometry.
    this.baton = new CANNON.Body({
      mass: 0.9,
      material: wood,
      shape: new CANNON.Cylinder(BATON.radius, BATON.radius, BATON.length, 12),
      angularDamping: 0.25, // Stands in for grass rolling resistance; cannon has none.
      allowSleep: false,
    });
    this.world.addBody(this.baton);

    this.resetAll();
  }

  get state(): ThrowState {
    return this.throwState;
  }

  /** Where the thrower stands along the baseline. */
  get standingAt(): number {
    return this.standX;
  }

  /** Puts every piece back on its starting spot and the baton back in hand. */
  resetAll(): void {
    for (const { spec, body } of this.pieces) {
      const size = spec.kind === 'king' ? KING_SIZE : KUBB_SIZE;
      placeAt(body, spec.x, size.h / 2, spec.z);
      body.wakeUp();
    }
    this.returnBaton();
  }

  /** Brings the baton back to the thrower's hand, ready for the next throw. */
  returnBaton(): void {
    this.baton.type = CANNON.Body.KINEMATIC;
    this.throwState = 'holding';
    this.placeInHand();
  }

  /** Moves the thrower along the baseline; the held baton follows. */
  standAt(x: number): void {
    this.standX = x;
    if (this.throwState === 'holding') this.placeInHand();
  }

  private placeInHand(): void {
    const o = throwOrigin(this.standX);
    placeAt(this.baton, o.x, o.y, o.z);
  }

  throwBaton(aim: Aim): void {
    if (this.throwState !== 'holding') return;
    this.standAt(aim.x);
    const v = launchVelocity(aim);
    const baton = this.baton;
    baton.type = CANNON.Body.DYNAMIC;
    baton.velocity.set(v.x, v.y, v.z);
    // Spin end over end around the horizontal axis perpendicular to the throw, top tipping forward.
    const { yaw } = aim;
    baton.angularVelocity.set(-Math.cos(yaw) * THROW.spin, 0, -Math.sin(yaw) * THROW.spin);
    baton.wakeUp();
    this.throwState = 'flying';
    this.flightTime = 0;
    this.stillTime = 0;
  }

  /** Advances the simulation. Returns true on the frame the thrown baton comes to rest. */
  step(dt: number): boolean {
    this.world.step(FIXED_STEP, dt, MAX_SUBSTEPS);
    if (this.throwState !== 'flying') return false;

    this.flightTime += dt;
    const still =
      this.baton.velocity.length() < SETTLE_SPEED &&
      this.baton.angularVelocity.length() < SETTLE_SPIN;
    this.stillTime = still ? this.stillTime + dt : 0;
    if (this.stillTime >= SETTLE_HOLD || this.flightTime >= FLIGHT_TIMEOUT) {
      this.throwState = 'settled';
      return true;
    }
    return false;
  }

  isKnocked(piece: Piece): boolean {
    const up = piece.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
    return up.y < KNOCKED_UP_Y;
  }

  knockedTargets(): { kubbs: number; king: boolean } {
    let kubbs = 0;
    let king = false;
    for (const piece of this.pieces) {
      if (!this.isKnocked(piece)) continue;
      if (piece.spec.kind === 'king') king = true;
      else if (piece.spec.side === 'target') kubbs += 1;
    }
    return { kubbs, king };
  }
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
