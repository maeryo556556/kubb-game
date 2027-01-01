/**
 * @jest-environment jsdom
 */
// Scenario 3 (issue #340): フレンド対戦 between this device (the app) and another (a headless OnlineGame, as the
// other phone would run it), through an in-memory room server in place of Firebase (./fakeFirebase): the real project is
// never reached. Room made → its code (no share URL: issue #345) → the other joins → both pick a team and go ready → the match, each
// throw shown on the other device → rematch, and leaving.
import { AppDriver, mockUi, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { CHARACTERS, Squad } from '../../game/characters';
import { planPenaltyPlacement, planThrow } from '../../game/cpu';
import { Match } from '../../game/Match';
import { newMatch } from '../../game/rules';
import { GROUNDS, STAGES } from '../../game/stages';
import { OnlineGame } from '../../online/OnlineGame';
import { openingOf, squadsOf } from '../../online/play';
import { withRematch } from '../../online/rematch';
import { Room, Seat, teamOfSeat, withGuest } from '../../online/room';
import { RoomCode } from '../../online/roomCode';
import { HEARTBEAT_MS } from '../../online/presence';
import { withHeartbeat, withReady, withSquad } from '../../online/teamSelect';
import { seeded } from '../../game/__tests__/headless';
import { fakeStore, watchMoves, watchRoom } from './fakeFirebase';

const CODE = 'KBB234' as RoomCode;

const PEER_UID = 'peer-uid';
const PEER_SQUAD: Squad = ['witch', 'chef', 'rabbit', 'slugger', 'angel', 'macho'];
const DT = 1 / 60;

/** The other device: enters the started room as the app does, and plays its own side, following the app's. */
class OtherDevice {
  match: Match | null = null;
  game: OnlineGame | null = null;
  private stops: (() => void)[] = [];

  constructor(readonly seat: Seat) {}

  /** The match has started in the room: sets the field up from it and follows the room. */
  enter(room: Room): void {
    const match = new Match(seeded(7), seeded(8));
    const { stage, pebbles } = openingOf(room);
    match.world.setGround(GROUNDS[STAGES[stage].ground]);
    match.load({ rules: newMatch(), moved: {}, off: [] }, pebbles);
    const squads = squadsOf(room)!;
    match.setTeams({ 0: squads[0].map((id) => CHARACTERS[id].stats), 1: squads[1].map((id) => CHARACTERS[id].stats) });
    const game = new OnlineGame(match, this.seat, room, fakeStore.channel(room.code, this.seat, PEER_UID), async () => {});
    this.stops.push(
      watchRoom(room.code, (r) => r && game.setRoom(r)),
      watchMoves(room.code, room.since, (moves) => game.setMoves(moves)),
    );
    this.match = match;
    this.game = game;
  }

  leave(): void {
    this.stops.forEach((stop) => stop());
    this.stops = [];
    this.game?.stop();
    this.game = null;
  }

  private beatAt = 0;

  /** One frame on this device: its heartbeat, its physics, and its own move when it has one, made at once. */
  frame(): void {
    const { match, game } = this;
    if (!match || !game) return;
    if (Date.now() >= this.beatAt) {
      this.beatAt = Date.now() + HEARTBEAT_MS;
      fakeStore.change(CODE, (r) => withHeartbeat(r, this.seat, Date.now()));
    }
    if (match.phase === 'flying' && match.world.step(DT)) game.settled();
    if (game.myTurn) {
      if (match.phase === 'aiming') {
        const { aim } = planThrow(match);
        match.world.standAt(aim.x);
        game.throw(aim);
      } else if (match.phase === 'placing') {
        game.place(planPenaltyPlacement(match.king));
      } else if (match.phase === 'settled') {
        match.nextThrow();
      }
    }
    if (match.phase === 'turnOver' && !game.replaying) match.nextTurn();
  }
}

let d: AppDriver;
beforeEach(() => {
  jest.useFakeTimers();
  seedRandom(9);
  fakeStore.reset();
  fakeStore.nextCode = CODE;
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  d?.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const room = () => fakeStore.room(CODE);
/** The other device changes the room, as its own screen would. */
const peerChanges = async (change: (r: Room) => Room | null) => {
  expect(fakeStore.change(CODE, change)).not.toBeNull();
  await d.settle();
};

/** This device picks its team in the room by おまかせ and goes ready. */
async function pickAndReady() {
  await d.press('編成');
  expect(d.text).toContain('のチーム');
  await d.press('おまかせ（あと6人）');
  await d.press('決定');
  expect(d.has('state-me-picked')).toBe(true);
  await d.press('準備完了');
  expect(d.has('state-me-ready')).toBe(true);
}

/**
 * Plays the online match out: this device's moves through its screen, the other's on its own; returns how many throws
 * this device saw the other device make, and checks after each of this device's throws that the other shows the same.
 */
async function playOnline(peer: OtherDevice, mySeat: Seat): Promise<{ mine: number; synced: number }> {
  let mine = 0;
  let synced = 0;
  d.everyFrame = () => peer.frame();
  for (let i = 0; i < 4_000 && !(d.match.phase === 'over' && peer.match!.phase === 'over'); i++) {
    const m = d.match;
    const myTeam = teamOfSeat(room().first, mySeat);
    const myMove = room().turn === mySeat;
    if (myMove && m.phase === 'aiming' && m.rules.turn === myTeam) {
      await d.throwAndWatch(planThrow(m).aim);
      mine += 1;
      // The other device shows the same board once the throw reaches it.
      await d.until(() => JSON.stringify(peer.match!.rules) === JSON.stringify(d.match.rules) || d.match.phase === 'over', 20_000, 'the other device');
      if (JSON.stringify(peer.match!.rules) === JSON.stringify(d.match.rules)) synced += 1;
    } else if (myMove && m.phase === 'placing' && m.placer === myTeam) {
      await d.pickSpot(planPenaltyPlacement(m.king));
      await d.press('ここに置く');
    } else if (myMove && m.phase === 'settled' && d.has('次の投擲へ')) {
      await d.press('次の投擲へ');
    } else {
      await d.frames(200);
    }
  }
  d.everyFrame = null;
  return { mine, synced };
}

describe('フレンド対戦 (シナリオ3・Firebaseはインメモリの代替)', () => {
  it('部屋作成→コード→参加→編成→ready→投擲同期→結果→再戦→退室', async () => {
    d = await AppDriver.open();
    await d.press('フレンド対戦');
    await d.press('部屋を作る');
    // The code to tell, big, with a copy button: no share URL, no share sheet, and the page's address left alone.
    expect(d.has(`部屋番号 ${CODE}`)).toBe(true);
    expect(d.has('room-code')).toBe(true);
    expect(d.text).not.toMatch(/https?:|\?room=/);
    expect(d.has('共有')).toBe(false);
    await d.press('room-code-copy');
    expect(mockUi.copied).toBe(CODE);
    expect(d.has('コピーしました')).toBe(true);
    expect(d.text).toContain('相手を待っています');
    expect(window.location.search).toBe('');
    expect(room().status).toBe('waiting');

    // The other device joins with the code: both sides' team select shows here.
    await peerChanges((r) => withGuest(r, PEER_UID, Date.now()));
    expect(d.has('state-them-picking')).toBe(true);
    await pickAndReady();
    expect(room().ready.host).toBe(true);

    // The other picks and goes ready: the match starts on both, on the room's stage, with the room's squads.
    const peer = new OtherDevice('guest');
    await peerChanges((r) => withSquad(r, 'guest', PEER_SQUAD));
    await peerChanges((r) => withReady(r, 'guest', true));
    await d.frames(500);
    expect(room().status).toBe('playing');
    peer.enter(room());
    expect(d.match.phase).toBe('aiming');
    // The room's coin opens the match here as on the other device: 表 the maker, 裏 the joiner.
    expect(d.text).toContain('コイントス');
    expect(d.text).toContain('表：部屋を作った人（あなた）');
    expect(d.text).toContain('裏：入った人（相手）');
    expect(d.text).toContain(room().first === 'host' ? '表！ あなたが先攻' : '裏！ 相手が先攻');
    await d.press('coin-toss');
    expect(d.text).toMatch(/(あなた|相手)のターン/);

    const { mine, synced } = await playOnline(peer, 'host');
    expect(mine).toBeGreaterThan(0);
    expect(synced).toBeGreaterThan(0);
    expect(fakeStore.refused).toEqual([]);
    // Both devices end on the same board, and the room says who won.
    expect(peer.match!.rules).toEqual(d.match.rules);
    expect(room().status).toBe('finished');
    await d.frames(3000);
    expect(d.text).toMatch(/(あなた|相手)の勝ち！|引き分け！/);

    // Rematch: this side asks, the other agrees, and both are back in the room's team select.
    await d.press('再戦');
    expect(room().rematch.host).toBe(true);
    expect(d.has('rematch-them-no')).toBe(true);
    peer.leave();
    await peerChanges((r) => withRematch(r, 'guest', true));
    await d.frames(500);
    expect(room().status).toBe('teamSelect');
    expect(d.has('編成')).toBe(true);

    // Leaving closes the room for both, and this device is back in the lobby.
    await d.press('部屋を出る');
    expect(room().status).toBe('abandoned');
    expect(d.has('部屋を作る')).toBe(true);
    await d.press('閉じる');
    expect(d.has('ランダム対戦')).toBe(true);
  }, 240_000);

  it('?room=付きURLで開いても自動参加せず、通常のメニューが出る (issue #345)', async () => {
    // The other device made the room, and this page is opened on an old share URL for it.
    fakeStore.uid = PEER_UID;
    const { createRoom } = jest.requireActual<typeof import('./fakeFirebase')>('./fakeFirebase');
    await createRoom();
    fakeStore.uid = 'device-uid';
    window.history.replaceState(null, '', `/kubb-game/?room=${CODE}`);
    expect(window.location.search).toBe(`?room=${CODE}`);

    d = await AppDriver.open();
    await d.frames(200);
    // The title menu, as on any start: no lobby, no room entered, the room still waiting for its guest.
    expect(d.has('フレンド対戦')).toBe(true);
    expect(d.has('ランダム対戦')).toBe(true);
    expect(d.has('部屋を作る')).toBe(false);
    expect(room().guestUid).toBeNull();
    expect(room().status).toBe('waiting');

    // The code typed in still joins it, as its guest, through team select to the match.
    await d.press('フレンド対戦');
    await d.type('部屋番号', CODE);
    await d.press('参加');
    expect(room().guestUid).toBe('device-uid');
    expect(d.has('state-them-picking')).toBe(true);
    await pickAndReady();
    await peerChanges((r) => withSquad(r, 'host', PEER_SQUAD));
    await peerChanges((r) => withReady(r, 'host', true));
    await d.frames(500);
    expect(room().status).toBe('playing');
    expect(d.match.phase).toBe('aiming');
    expect(room().teams.guest).toHaveLength(6);
  }, 60_000);

  it('部屋番号を入力して参加できる／無い番号は「見つからない」', async () => {
    fakeStore.uid = PEER_UID;
    const { createRoom } = jest.requireActual<typeof import('./fakeFirebase')>('./fakeFirebase');
    await createRoom();
    fakeStore.uid = 'device-uid';

    d = await AppDriver.open();
    await d.press('フレンド対戦');
    await d.type('部屋番号', 'ZZZ999');
    await d.press('参加');
    expect(d.has('もどる')).toBe(true);
    await d.press('もどる');

    await d.type('部屋番号', CODE.toLowerCase());
    await d.press('参加');
    expect(room().guestUid).toBe('device-uid');
    expect(d.has('state-me-picking')).toBe(true);
  }, 60_000);
});
