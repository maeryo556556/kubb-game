import { Aim, PLAYER_BASELINE_Z, Team, ThrowSpread, slipAim, throwDistance } from './court';
import { KubbWorld, Spot, WorldSnapshot } from './KubbWorld';
import { MatchStats, emptyMatchStats, recordBaton } from './matchStats';
import { Pebble, scatterPebbles } from './pebbles';
import { Praise, inkastPraise, kingDodged } from './praise';
import {
  Falls,
  Hit,
  MatchState,
  batonsForTurn,
  OUT_MARGIN,
  endTurn,
  inTargetHalf,
  judgeInkast,
  landInkast,
  newMatch,
  nextTargets,
  other,
  placePenaltyKubb,
  resolveBaton,
  standingIn,
  throwLine,
  TURN_LIMIT,
} from './rules';
import { STANDARD_STATS, Stats, inkastSpecialist, luckChance, slipChance, throwSpread } from './stats';

/**
 * aiming: something is in hand. flying: it is in the air. placing: an inkast kubb went out twice in a row,
 * a penalty kubb, and the defending team (`placer`) picks where it stands with `place`. settled: a baton came to rest and batons remain.
 * turnOver: the last baton came to rest. over: the king fell.
 */
export type Phase = 'aiming' | 'flying' | 'placing' | 'settled' | 'turnOver' | 'over';

/** The phases a match rests in between throws: anything but a throw in the air. */
export type RestPhase = Exclude<Phase, 'flying'>;

/** How a throw actually left the hand: the aim the physics was given, after the spread and any slip. */
export interface Release {
  aim: Aim;
  slipped: boolean;
}

/**
 * A match at rest between throws, enough to carry it on elsewhere exactly as it stands (online play, issue #283): the
 * rules, where play is, what the last throw achieved, and the field. `Match.restore` sets a match up from it.
 */
export interface MatchSnapshot {
  rules: MatchState;
  phase: RestPhase;
  inkastTry: 1 | 2;
  inkastPlacements: number;
  inkastCount: number;
  inkastMissed: boolean;
  hit: Hit | null;
  notice: string | null;
  praise: Praise | null;
  slipped: boolean;
  /** Each team's record over the match so far, for the result card. */
  stats: MatchStats;
  world: WorldSnapshot;
}

/** A position to start play from instead of the opening one, as the guided practice sets them. */
export interface Position {
  rules: MatchState;
  /** Kubbs off their starting spots, stood upright here; positions in the frame of the team to move. */
  moved: Readonly<Record<string, Spot>>;
  /** Kubbs taken off the field. Every kubb still to be thrown in must be among them. */
  off: readonly string[];
}

/**
 * Runs a two-team match on a KubbWorld: applies the rules to what the physics did after each throw.
 * The UI and headless runs drive it the same way: `throw`, call `settle` when `world.step` reports
 * the throw has come to rest, then `place` (a penalty kubb, by the defenders), `nextThrow` or `nextTurn`.
 */
export class Match {
  readonly world = new KubbWorld();
  rules: MatchState = newMatch();
  phase: Phase = 'aiming';
  /** 2 while re-throwing an inkast kubb that went out. Counts per kubb: the next kubb starts again at 1. */
  inkastTry: 1 | 2 = 1;
  hit: Hit | null = null;
  notice: string | null = null;
  /**
   * The baton last thrown slipped from the thrower's hand (issue #195) and went where it pleased, not where it
   * was aimed. Set as it leaves the hand, and cleared once the next throw is up.
   */
  slipped = false;
  /** Kubbs this turn that went out twice in a row (penalty kubbs), to be or already placed by hand. */
  inkastPlacements = 0;
  /** A small feat of the last throw worth a word of praise (issue #235); cleared as the next throw leaves the hand. */
  praise: Praise | null = null;
  /** Counts the praises given, so each new one is shown afresh even when it is the same as the last. */
  praiseNo = 0;
  /** Each team's record over this match (kubbs felled, batons, hits, best throw), for the result card. */
  stats: MatchStats = emptyMatchStats();
  /** Bumped on every change, for useSyncExternalStore. */
  version = 0;
  /** How the throw in the air, or the last one, left the hand; null before the first. */
  released: Release | null = null;
  /**
   * The practice's rules, where nothing that goes wrong stops play. The batons never run out (issue #298): as the turn's
   * last comes to rest without deciding anything, they are all handed back, so the turn never ends for want of them.
   * An inkast kubb thrown out is simply thrown again, however often (issue #313), with no penalty kubb to place.
   */
  practiceRules = false;


  /** How many kubbs the team to move had to throw in at the start of its turn, and whether any of them went out. */
  private inkastCount = 0;
  private inkastMissed = false;
  private downBefore = new Set<string>();
  private standingBefore = new Map<string, Spot>();
  private readonly listeners = new Set<() => void>();
  /** Each team's members' ratings in throwing order; null plays everyone as standard, as the practice does. */
  private teams: Record<Team, readonly Stats[]> | null = null;

  /**
   * `random` decides whether luck tips a leaning kubb over, and `slipRandom` whether a baton slips from the hand
   * and where it then goes; seed them to replay a match.
   */
  constructor(
    private readonly random: () => number = Math.random,
    private readonly slipRandom: () => number = Math.random,
  ) {
    this.startThrowing();
  }

  /** Gives each team its members' ratings in throwing order, which then shape their throws; null for standard. */
  setTeams(teams: Record<Team, readonly Stats[]> | null): void {
    this.teams = teams;
    this.changed();
  }

  /** The ratings of the member about to throw, or who just threw until the next throw is up. */
  get throwerStats(): Stats {
    return this.teams?.[this.rules.turn][this.thrower] ?? STANDARD_STATS;
  }

  /** How far a baton `aim`ed by the member to throw strays, from `base`, the spread of a standard thrower. */
  throwSpread(aim: Aim, base: ThrowSpread): ThrowSpread {
    return throwSpread(this.throwerStats, base, throwDistance(aim, this.world.throwLine, 'baton'), this.world.ground.id);
  }

  /** The member of the team to move who throws the kubbs in: its best at inkast, the earliest on a tie. */
  get inkaster(): number {
    return this.teams ? inkastSpecialist(this.teams[this.rules.turn]) : 0;
  }

  /** What the next throw is: a kubb into the opponent half, or a baton at it. */
  get throwing(): 'inkast' | 'baton' {
    return this.rules.inkast.length > 0 ? 'inkast' : 'baton';
  }

  /**
   * Which member of the team to move throws (0 up to the turn's batons - 1): the one about to throw, or the
   * one who just did until the next throw is up. Members throw one baton each in order, from the first, so on
   * the short opening turns (2-4-6) only the first few throw; every kubb is thrown in by the team's inkast specialist.
   */
  get thrower(): number {
    if (this.throwing === 'inkast') return this.inkaster;
    const thrown = this.batonsThisTurn - this.rules.batonsLeft;
    return this.phase === 'aiming' || this.phase === 'flying' ? thrown : thrown - 1;
  }

  /** How many batons the team to move throws this turn: 2, then 4, on the opening turns, then 6 (issue #169). */
  get batonsThisTurn(): number {
    return batonsForTurn(this.rules.turnNumber);
  }

  /**
   * The pieces shown as what the team to move must fell next (issue #199), as `nextTargets` has them: only while
   * batons are thrown, none while kubbs are thrown in or placed, between turns, or once the king is down.
   */
  get targets(): readonly string[] {
    const batonPhase = this.phase === 'aiming' || this.phase === 'flying' || this.phase === 'settled';
    return batonPhase && this.throwing === 'baton' ? nextTargets(this.rules) : [];
  }

  /** Who places a penalty kubb: the defending team, never the one that threw it (issue #114). */
  get placer(): Team {
    return other(this.rules.turn);
  }

  /** Where the king stands, in the frame of the team to move. */
  get king(): Spot {
    return this.world.positionOf('king');
  }

  /**
   * Where the penalty kubb waiting to be placed would stand if `spot` were picked: the nearest spot in the
   * opponent half clear of the king and the stakes, off any other piece. `clamped` says `spot` was moved.
   */
  penaltySpot(spot: Spot): { at: Spot; clamped: boolean } {
    return placePenaltyKubb(spot, this.world.occupiedSpots(this.rules.inkast[0]), this.king);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /**
   * Lets go of what is in hand with `aim`, as it is actually thrown. A baton may slip from the hand on the way,
   * by the thrower's stability (issue #195), and then goes toward the king as `slipAim` says instead (issue
   * #209); the practice, whose match has no teams, never slips.
   */
  throw(aim: Aim): void {
    if (this.phase !== 'aiming') return;
    const slipped = this.throwing === 'baton' && this.teams !== null && this.slipRandom() < slipChance(this.throwerStats);
    this.release({ aim: slipped ? slipAim(aim, this.world.throwLine, this.king, this.slipRandom) : aim, slipped });
  }

  /**
   * Throws again a throw made on another device (online play, issue #283) as it `released` there, slip and all, with no
   * chance of its own. The match must stand as it did there before that throw.
   */
  replay(released: Release): void {
    if (this.phase !== 'aiming') return;
    this.release(released);
  }

  private release(released: Release): void {
    const { aim } = released;
    this.hit = null;
    this.notice = null;
    this.praise = null;
    this.slipped = released.slipped;
    this.released = released;
    if (this.throwing === 'inkast') {
      this.world.throwKubb(aim);
    } else {
      this.restandFallen();
      // Field kubbs leave the field as soon as they go down (issue #244), in either half.
      this.world.setFieldKubbs(Object.keys(this.rules.kubbs).filter((id) => this.rules.kubbs[id].role === 'field'));
      this.downBefore = new Set(this.world.knockedKubbs());
      // Every kubb is on the field during the baton throws; remember where the standing ones are.
      this.standingBefore = new Map(
        Object.keys(this.rules.kubbs)
          .filter((id) => !this.downBefore.has(id))
          .map((id) => [id, this.world.positionOf(id)]),
      );
      this.world.throwBaton(aim);
    }
    this.phase = 'flying';
    this.changed();
  }

  settle(): void {
    if (this.phase !== 'flying') return;
    if (this.throwing === 'inkast') this.settleInkast();
    else this.settleBaton();
    this.changed();
  }

  nextThrow(): void {
    if (this.phase !== 'settled') return;
    this.hit = null;
    this.notice = null;
    this.praise = null;
    this.slipped = false;
    this.world.setThrowLine(this.batonLine());
    this.world.returnBaton();
    this.phase = 'aiming';
    this.changed();
  }

  nextTurn(): void {
    if (this.phase !== 'turnOver') return;
    for (const id of this.rules.down) this.world.park(id);
    this.rules = endTurn(this.rules);
    this.inkastPlacements = 0;
    this.world.flip();
    this.hit = null;
    this.notice = null;
    this.praise = null;
    this.slipped = false;
    this.startInkast();
    this.startThrowing();
    // The turn limit decides the match as the last turn ends: nothing is left to throw.
    if (this.rules.winner) this.phase = 'over';
    this.changed();
  }

  /** The match as it rests now; null while a throw is in the air. */
  snapshot(): MatchSnapshot | null {
    if (this.phase === 'flying') return null;
    return {
      rules: this.rules,
      phase: this.phase,
      inkastTry: this.inkastTry,
      inkastPlacements: this.inkastPlacements,
      inkastCount: this.inkastCount,
      inkastMissed: this.inkastMissed,
      hit: this.hit,
      notice: this.notice,
      praise: this.praise,
      slipped: this.slipped,
      stats: this.stats,
      world: this.world.snapshot(),
    };
  }

  /**
   * Sets the match up exactly as `snap` has it, whatever it was doing: a throw in the air is dropped where it is. What
   * the last throw achieved shows again, as it did where the snapshot was taken.
   */
  restore(snap: MatchSnapshot): void {
    this.world.restore(snap.world);
    this.rules = snap.rules;
    this.inkastPlacements = snap.inkastPlacements;
    this.inkastCount = snap.inkastCount;
    this.inkastMissed = snap.inkastMissed;
    this.hit = snap.hit;
    this.notice = snap.notice;
    this.praiseWith(snap.praise);
    this.slipped = snap.slipped;
    // A snapshot from before the record existed restores with an empty one.
    this.stats = snap.stats ?? emptyMatchStats();
    this.phase = snap.phase;
    this.inkastTry = snap.inkastTry;
    if (snap.phase === 'aiming') {
      this.startThrowing();
      this.inkastTry = snap.inkastTry;
    }
    this.changed();
  }

  /**
   * Starts a new match from the opening position, with 0 to 2 pebbles strewn on the court by `random` (issue #103).
   * They stay where they lie for the whole match, for both teams. `turnLimit` is the turns each team gets,
   * chosen before the match starts; null plays without a limit. `first` is the team the coin toss put
   * first: the field is turned round for it, so it throws from the near baseline like any team to move.
   */
  restart(random: () => number = Math.random, turnLimit: number | null = TURN_LIMIT, first: Team = 0): void {
    this.load({ rules: newMatch(turnLimit, first), moved: {}, off: [] }, scatterPebbles(random));
    if (first === 1) {
      this.world.flip();
      this.world.returnBaton();
    }
  }

  /** Sets the field up as `position` says, with `pebbles` on the court, and starts the turn of the team to move from it. */
  load(position: Position, pebbles: readonly Pebble[] = []): void {
    this.world.resetAll();
    this.world.setPebbles(pebbles);
    for (const [id, at] of Object.entries(position.moved)) this.world.standKubb(id, at);
    for (const id of position.off) this.world.park(id);
    this.rules = position.rules;
    this.stats = emptyMatchStats();
    this.inkastPlacements = 0;
    this.hit = null;
    this.notice = null;
    this.praise = null;
    this.slipped = false;
    this.startInkast();
    this.startThrowing();
    this.changed();
  }

  /** Notes the kubbs the team to move starts its turn with to throw in, none of them out yet. */
  private startInkast(): void {
    this.inkastCount = this.rules.inkast.length;
    this.inkastMissed = false;
  }

  private praiseWith(praise: Praise | null): void {
    this.praise = praise;
    if (praise) this.praiseNo += 1;
  }

  private settleBaton(): void {
    this.tryLuck();
    const knocked = this.world
      .knockedKubbs()
      .filter((id) => !this.downBefore.has(id) && !this.rules.down.includes(id));
    // A kubb the baton pushed out of its half, even one still upright, is out of play: it counts as felled.
    const pushedOut = standingIn(this.rules, other(this.rules.turn)).filter(
      (id) => !knocked.includes(id) && !inTargetHalf(this.world.positionOf(id), OUT_MARGIN),
    );
    // Knocked kubbs in the order the physics saw them go down. A kubb pushed out while upright never went
    // down, so it is judged at the end of the throw, after everything that fell.
    const order = this.world.fallOrder().map((group) => group.filter((id) => knocked.includes(id)));
    const timed = new Set(order.flat());
    const felled: Falls = [...order, knocked.filter((id) => !timed.has(id)), pushedOut].filter((g) => g.length > 0);
    const kingAtRisk = standingIn(this.rules, other(this.rules.turn)).length > 0;
    const downBefore = this.rules.down.length;
    const result = resolveBaton(this.rules, felled, this.world.kingKnocked());
    this.stats = recordBaton(this.stats, this.rules.turn, result.state.down.length - downBefore, result.hit);
    if (kingDodged(kingAtRisk, this.world.kingKnocked(), this.world.kingNearMiss)) this.praiseWith({ kind: 'kingDodge' });
    for (const id of result.restand) {
      this.world.standKubb(id, this.standingBefore.get(id) ?? this.world.positionOf(id));
    }
    this.rules = result.state;
    // A field kubb counted without the physics seeing it go down mid-flight (toppled by luck, pushed out of its
    // half) leaves the field now, as the others did when they fell (issue #244).
    for (const id of this.rules.down) if (this.rules.kubbs[id].role === 'field') this.world.clearFelledKubb(id);
    this.hit = result.hit;
    // A restand-only throw already says so in its hit effect; a throw that also counted something needs the note.
    if (result.restand.length > 0 && (result.hit?.kind === 'single' || result.hit?.kind === 'multi')) {
      this.notice = 'ベースクッブは立て直し（フィールドクッブが先）';
    }
    if (this.practiceRules && !this.rules.winner && this.rules.batonsLeft === 0) {
      this.rules = { ...this.rules, batonsLeft: this.batonsThisTurn };
    }
    this.phase = this.rules.winner ? 'over' : this.rules.batonsLeft > 0 ? 'settled' : 'turnOver';
  }

  /**
   * Luck (issue #87): each kubb the baton left leaning, short of going down, tips over with the thrower's
   * luck chance. Each gets its own roll, so a lucky multi-kubb hit can gain more than one.
   */
  private tryLuck(): void {
    const chance = luckChance(this.throwerStats);
    for (const id of this.world.leaningKubbs()) {
      if (this.random() < chance) this.world.topple(id);
    }
  }

  private settleInkast(): void {
    const id = this.rules.inkast[0];
    const verdict = judgeInkast(this.world.positionOf(id), this.inkastTry, this.world.occupiedSpots(id));
    if (verdict.kind === 'in') {
      this.praiseWith(inkastPraise(this.inkastTry, this.rules.inkast.length === 1, this.inkastMissed, this.inkastCount));
      this.landKubb(id, verdict.at);
      return;
    }
    this.inkastMissed = true;
    // In the practice a second miss is thrown again too, rather than placed as a penalty kubb (issue #313).
    if (verdict.kind === 'retry' || this.practiceRules) {
      this.inkastTry = 2;
      this.notice = '場外！ もう一度投げ直し';
      this.world.holdKubb(id);
      this.phase = 'aiming';
      return;
    }
    this.inkastPlacements += 1;
    this.notice = '2回続けて場外';
    this.world.park(id);
    this.phase = 'placing';
  }

  /**
   * Stands the penalty kubb where the defenders picked, `spot`, or at the nearest allowed spot (see
   * `penaltySpot`), then moves on to the next throw. Only while `phase` is 'placing'.
   */
  place(spot: Spot): void {
    if (this.phase !== 'placing') return;
    this.notice = null;
    this.landKubb(this.rules.inkast[0], this.penaltySpot(spot).at);
    this.changed();
  }

  private landKubb(id: string, at: Spot): void {
    this.world.standKubb(id, at);
    this.restandFallen();
    this.rules = landInkast(this.rules);
    this.startThrowing();
  }

  /**
   * Stands back up every kubb lying on the field that no baton felled: one that leant on a felled kubb
   * topples when that kubb is cleared at the end of the turn. Left lying, the next baton would see it
   * down already and never count it, so it would stay in play lying on the grass.
   */
  private restandFallen(): void {
    for (const id of this.world.knockedKubbs()) {
      if (!this.rules.down.includes(id)) this.world.standKubb(id, this.world.positionOf(id));
    }
  }

  /** Puts the next kubb to throw in, or the baton, in hand on the right line. */
  private startThrowing(): void {
    this.phase = 'aiming';
    this.inkastTry = 1;
    const next = this.rules.inkast[0];
    if (next !== undefined) {
      this.world.setThrowLine(PLAYER_BASELINE_Z);
      this.world.holdKubb(next);
      return;
    }
    this.world.setThrowLine(this.batonLine());
    this.world.returnBaton();
  }

  /**
   * The line the next baton is thrown from: the advantage line while opponent kubbs stand, but the baseline
   * once they are all down and the king is the target (issue #166).
   */
  private batonLine(): number {
    if (standingIn(this.rules, other(this.rules.turn)).length === 0) return PLAYER_BASELINE_Z;
    const own = standingIn(this.rules, this.rules.turn).filter((id) => this.rules.kubbs[id].role === 'field');
    return throwLine(own.map((id) => this.world.positionOf(id).z));
  }

  private changed(): void {
    // Whoever is up next throws with their own ratings.
    this.world.setThrower(this.throwerStats);
    this.version += 1;
    for (const l of this.listeners) l();
  }
}
