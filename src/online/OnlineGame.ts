// Plays one device's side of an online match (issue #283, stage 3) on a Match: its own throws go out as moves as they
// leave the hand and as boards once they settle; the other side's are thrown again here from their moves, then
// overwritten by their boards. Input is taken only while it is this device's turn and it has caught up. Neither React
// nor Firebase: the screen calls in, and a Channel carries the writes (firebase.ts, or an in-memory one in tests).
//
// Coming back (stage 4): a device that enters a match under way starts from the room's board, and undoes its own throw
// if it was in the air when the page went (play.ts' `void`). A write that fails is tried again a few times; if it
// still does not go through, the device drops what it did not get written and stands again on the room as last read,
// which is where the other device stands too.

import { Aim } from '../game/court';
import { Match, MatchSnapshot } from '../game/Match';
import { Spot, Team } from '../game/rules';
import { Move, ThrowParams } from './board';
import { Follow, actingTeam, followed, myTeam, nextFollow, startFollow } from './play';
import { Room, Seat } from './room';

/** Where this device's moves go. Each resolves once written, and rejects if the write was refused or lost. */
export interface Channel {
  release(seq: number, params: ThrowParams): Promise<void>;
  settle(seq: number, board: MatchSnapshot): Promise<void>;
  place(seq: number, params: ThrowParams, board: MatchSnapshot): Promise<void>;
}

/** How many times a write is tried before what it carried is dropped, and the wait before each retry after the first. */
export const WRITE_TRIES = 3;
export const RETRY_MS = 1_500;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class OnlineGame {
  room: Room;
  moves: readonly Move[] = [];
  follow: Follow;
  /** A write did not go through and is being tried again, or was dropped: this device is getting back in step. */
  failed = false;
  /** Bumped on every change, for useSyncExternalStore. */
  version = 0;
  /** The seq of this device's own throw while it is in the air. */
  private mine: number | null = null;
  /** Writes go out one after another, in the order they were made. */
  private writes: Promise<void> = Promise.resolve();
  /** Writes still to go out or being tried. */
  private pending = 0;
  /** Bumped when what was not written is dropped (or the game is stopped): writes queued before it are not sent. */
  private generation = 0;
  private stopped = false;
  /**
   * The last move written when this device came in (or got back in step): only a throw of its own up to here can be one
   * it lost. A later one without a result is being thrown elsewhere (another tab of the same user) and is waited on.
   */
  private lostBefore: number;
  /** The last move this device sent. */
  private sent = 0;
  /** The board the match opened on, to stand on again if no move has settled. */
  private readonly opening: MatchSnapshot | null;
  private readonly listeners = new Set<() => void>();

  /**
   * Takes `match` over for `seat` in `room`: from the room's board if it has one (a reload), else from the opening
   * position, which the caller has set up alike on both devices (play.ts' openingOf).
   */
  constructor(
    readonly match: Match,
    readonly seat: Seat,
    room: Room,
    private readonly channel: Channel,
    private readonly wait: (ms: number) => Promise<void> = sleep,
  ) {
    this.room = room;
    this.opening = match.snapshot();
    this.follow = startFollow(room);
    this.lostBefore = room.lastMoveSeq;
    if (room.board) match.restore(room.board.match);
  }

  /** The team this device plays. */
  get team(): Team {
    return myTeam(this.room, this.seat);
  }

  /** The team the match waits on, from this device's own match. */
  get acting(): Team | null {
    return actingTeam(this.match.phase, this.match.rules);
  }

  /** Whether this device may throw, place or pick the baton up now: its turn, and nothing of the other side's pending. */
  get myTurn(): boolean {
    const { room, follow } = this;
    return (
      room.status === 'playing' &&
      room.turn === this.seat &&
      follow.replaying === null &&
      follow.applied === room.lastMoveSeq &&
      this.mine === null &&
      this.acting === this.team
    );
  }

  /** Something of the other side's is being shown: a throw in the air, or one waiting for its board. */
  get replaying(): boolean {
    return this.follow.replaying !== null;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  setRoom(room: Room): void {
    this.room = room;
    this.catchUp();
    this.changed();
  }

  setMoves(moves: readonly Move[]): void {
    this.moves = moves;
    this.catchUp();
    this.changed();
  }

  /** Throws with `aim` on this device's turn, and sends how it left the hand. */
  throw(aim: Aim): void {
    if (!this.myTurn || this.match.phase !== 'aiming') return;
    const kind = this.match.throwing;
    this.match.throw(aim);
    const released = this.match.released;
    if (!released) return;
    const seq = this.follow.applied + 1;
    this.mine = seq;
    this.sent = seq;
    this.write(() => this.channel.release(seq, { kind, released }));
    this.changed();
  }

  /** Stands the penalty kubb on this device's turn as defenders, and sends it with the board it leaves. */
  place(at: Spot): void {
    if (!this.myTurn || this.match.phase !== 'placing') return;
    const spot = this.match.penaltySpot(at).at;
    this.match.place(spot);
    const board = this.match.snapshot();
    if (!board) return;
    const seq = this.follow.applied + 1;
    this.follow = { applied: seq, replaying: null };
    this.sent = seq;
    this.write(() => this.channel.place(seq, { kind: 'place', at: spot }, board));
    this.changed();
  }

  /** The throw in the air here came to rest: this device's own is judged and sent; the other side's waits for its board. */
  settled(): void {
    if (this.mine !== null) {
      const seq = this.mine;
      this.mine = null;
      this.match.settle();
      const board = this.match.snapshot();
      if (!board) return;
      this.follow = { applied: seq, replaying: null };
      this.write(() => this.channel.settle(seq, board));
    } else if (this.follow.replaying) {
      this.follow = { ...this.follow, replaying: { ...this.follow.replaying, resting: true } };
      this.catchUp();
    }
    this.changed();
  }

  /** Carries out what the moves call for, as far as they go. */
  private catchUp(): void {
    if (this.stopped) return;
    for (;;) {
      const step = nextFollow(this.follow, this.moves, this.seat, this.mine);
      if (step.kind === 'wait') return;
      if (step.kind === 'void') {
        // This device's own throw from before a reload or a lost write: its result is the board from before it.
        const board = this.match.snapshot();
        if (step.seq > this.lostBefore || this.room.status !== 'playing' || !board) return;
        this.follow = followed(this.follow, step);
        this.write(() => this.channel.settle(step.seq, board));
        continue;
      }
      if (step.kind === 'apply') {
        this.match.restore(step.board);
      } else {
        this.readyForNext();
        if (this.match.phase === 'aiming') this.match.replay(step.params.released);
      }
      this.follow = followed(this.follow, step);
      if (step.kind === 'replay') {
        if (this.match.phase === 'flying') return;
        // A throw this match cannot make from where it stands is not shown: its board goes over as soon as it is in.
        this.follow = { ...this.follow, replaying: { seq: step.seq, resting: true } };
      }
    }
  }

  /** Picks the next baton up, or moves on to the next turn, as the thrower's device did before it threw. */
  private readyForNext(): void {
    if (this.match.phase === 'settled') this.match.nextThrow();
    else if (this.match.phase === 'turnOver') this.match.nextTurn();
  }

  /**
   * Sends `send` after the writes before it, trying it up to WRITE_TRIES times. If it never goes through, it and every
   * write queued behind it are dropped, and the match goes back to the room as last read (`resync`).
   */
  private write(send: () => Promise<void>): void {
    const generation = this.generation;
    this.pending += 1;
    this.writes = this.writes.then(async () => {
      try {
        for (let attempt = 1; generation === this.generation; attempt++) {
          try {
            await send();
            if (this.failed) {
              this.failed = false;
              this.changed();
            }
            return;
          } catch {
            this.failed = true;
            this.changed();
            if (attempt >= WRITE_TRIES) break;
            await this.wait(RETRY_MS * attempt);
          }
        }
        if (generation === this.generation) this.resync();
      } finally {
        this.pending -= 1;
      }
    });
  }

  /**
   * Drops whatever this device has not got written and stands on the room as last read: its board (or the opening),
   * then the moves after it as any device entering would. A throw of its own that went out without its result is
   * voided from there.
   */
  resync(): void {
    if (this.stopped) return;
    this.generation += 1;
    this.mine = null;
    this.follow = startFollow(this.room);
    // A throw of this device's own that went out though it heard otherwise is lost too.
    this.lostBefore = Math.max(this.room.lastMoveSeq, this.sent);
    const board = this.room.board?.match ?? this.opening;
    if (board) this.match.restore(board);
    const queued = this.pending;
    this.catchUp();
    // Nothing new to write from here: this device stands where the room does.
    if (this.pending === queued) this.failed = false;
    this.changed();
  }

  /** The match is off the screen: nothing more is followed or written. */
  stop(): void {
    this.stopped = true;
    this.generation += 1;
  }

  /** Resolves once every write made so far has gone out (or failed). */
  flushed(): Promise<void> {
    return this.writes;
  }

  private changed(): void {
    this.version += 1;
    for (const l of this.listeners) l();
  }
}
