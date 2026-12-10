// Issue #94: tapping picks the team in throwing order, dragging a slot reorders it, and the ratings of the
// character last tapped are what the panel beside the slots shows.
import { describe, expect, test } from '@jest/globals';

import { CHARACTERS, CharacterId, SQUAD_SIZE, Squad } from '../characters';
import {
  MemberRef,
  cardMember,
  dropSlot,
  lineup,
  moveMember,
  orderSlots,
  ratingLines,
  sameMember,
  slotShift,
  statTags,
  toggleMember,
  toggleThrowerCard,
} from '../formation';
import { Match } from '../Match';

const SQUAD: Squad = ['viking', 'robot', 'witch', 'chef', 'ninja', 'rabbit'];
const PITCH = 27;

/** Picks `ids` by tapping each in turn, as the select does. */
const tapAll = (ids: readonly CharacterId[]) => ids.reduce<CharacterId[]>((squad, id) => toggleMember(squad, id), []);

describe('picking by tapping', () => {
  test('members join in the order they are tapped, which is the throwing order', () => {
    expect(tapAll(['witch', 'viking', 'robot'])).toEqual(['witch', 'viking', 'robot']);
  });

  test('tapping a member again drops them and the rest close up', () => {
    expect(toggleMember(['witch', 'viking', 'robot'], 'viking')).toEqual(['witch', 'robot']);
  });

  test('a full team takes no one more', () => {
    expect(SQUAD).toHaveLength(SQUAD_SIZE);
    expect(toggleMember(SQUAD, 'papa')).toEqual(SQUAD);
  });
});

describe('reordering by dragging a slot', () => {
  test('a member dragged down lands in the slot let go over, and those between move up', () => {
    expect(moveMember(SQUAD, 0, 3)).toEqual(['robot', 'witch', 'chef', 'viking', 'ninja', 'rabbit']);
  });

  test('a member dragged up lands in the slot let go over, and those between move down', () => {
    expect(moveMember(SQUAD, 5, 1)).toEqual(['viking', 'rabbit', 'robot', 'witch', 'chef', 'ninja']);
  });

  test('letting go where the drag started changes nothing', () => {
    expect(moveMember(SQUAD, 2, 2)).toEqual(SQUAD);
  });

  test('reordering leaves the squad it was given as it was', () => {
    const squad = [...SQUAD];
    moveMember(squad, 0, 5);
    expect(squad).toEqual(SQUAD);
  });

  test('the slot let go over is the nearest one to where the held slot is', () => {
    expect(dropSlot(0, 0, PITCH, 6)).toBe(0);
    expect(dropSlot(0, PITCH * 0.4, PITCH, 6)).toBe(0);
    expect(dropSlot(0, PITCH * 0.6, PITCH, 6)).toBe(1);
    expect(dropSlot(4, -PITCH * 2.2, PITCH, 6)).toBe(2);
  });

  test('a drag past either end stops at the first or last filled slot', () => {
    expect(dropSlot(1, -PITCH * 5, PITCH, 6)).toBe(0);
    expect(dropSlot(1, PITCH * 9, PITCH, 6)).toBe(5);
    // With three picked, the empty slots below cannot be dropped on.
    expect(dropSlot(0, PITCH * 5, PITCH, 3)).toBe(2);
  });

  test('while a slot is held over another, the members between step aside towards where it came from', () => {
    // Holding slot 1 over slot 3: slots 2 and 3 move up one, the rest stay.
    expect([0, 1, 2, 3, 4, 5].map((i) => slotShift(i, 1, 3))).toEqual([0, 0, -1, -1, 0, 0]);
    // Holding slot 4 over slot 1: slots 1 to 3 move down one.
    expect([0, 1, 2, 3, 4, 5].map((i) => slotShift(i, 4, 1))).toEqual([0, 1, 1, 1, 0, 0]);
    // Every slot ends up where the reorder puts its member.
    const from = 4;
    const to = 1;
    const moved = moveMember(SQUAD, from, to);
    SQUAD.forEach((id, i) => expect(moved[i === from ? to : i + slotShift(i, from, to)]).toBe(id));
  });

  test('the reordered team throws in its new order', () => {
    const squad = moveMember(SQUAD, 3, 0);
    expect(squad[0]).toBe('chef');
    const stats = squad.map((id) => CHARACTERS[id].stats);
    const m = new Match();
    m.setTeams({ 0: stats, 1: stats });
    // Past the 2-4 opening, to team 0's first full turn of SQUAD_SIZE batons.
    for (let t = 0; t < 2; t++) {
      while (m.phase !== 'turnOver') {
        if (m.phase === 'settled') m.nextThrow();
        m.throw({ x: 0, yaw: 0, pitch: 0, power: 0 });
        m.settle();
      }
      m.nextTurn();
    }
    const throwers = [];
    for (let i = 0; i < SQUAD_SIZE; i++) {
      throwers.push(m.throwerStats);
      m.throw({ x: 0, yaw: 0, pitch: 0, power: 0 });
      m.settle();
      if (i < SQUAD_SIZE - 1) m.nextThrow();
    }
    expect(throwers).toEqual(squad.map((id) => CHARACTERS[id].stats));
  });
});

describe('the ratings panel', () => {
  test('lists every rating of the character shown, by name, with its value, in the order of issue #153', () => {
    const { stats } = CHARACTERS.viking;
    expect(ratingLines(stats)).toEqual([
      { key: 'accuracy', name: '投擲精度', value: stats.accuracy },
      { key: 'power', name: 'パワー', value: stats.power },
      { key: 'spin', name: '回転', value: stats.spin },
      { key: 'stability', name: '安定感', value: stats.stability },
      { key: 'inkast', name: 'インカスト精度', value: stats.inkast },
      { key: 'luck', name: '運', value: stats.luck },
    ]);
  });

  test('says the range and the favorite ground', () => {
    expect(statTags(CHARACTERS.viking.stats)).toEqual([
      { kind: 'range', range: 'long', label: '遠距離型' },
      { kind: 'ground', ground: 'snow', label: '得意：雪' },
    ]);
    expect(statTags({ ...CHARACTERS.viking.stats, range: 'allround', favorite: null })).toEqual([
      { kind: 'range', range: 'allround', label: '万能型' },
      { kind: 'ground', ground: null, label: '得意：なし' },
    ]);
  });

  test('changes with the character shown', () => {
    const shown = (['viking', 'robot'] as const).map((id) => ratingLines(CHARACTERS[id].stats));
    expect(shown[0]).not.toEqual(shown[1]);
  });
});

// Issue #96: before the match both teams are shown in throwing order, with who throws the kubbs in.
describe('the pre-match lineup', () => {
  test('lists every member in throwing order, numbered from 1', () => {
    expect(lineup(SQUAD).map(({ order, id }) => [order, id])).toEqual(SQUAD.map((id, i) => [i + 1, id]));
  });

  test('marks exactly one inkaster: the member the match has throw every kubb in', () => {
    const match = new Match();
    match.setTeams({ 0: SQUAD.map((id) => CHARACTERS[id].stats), 1: SQUAD.map((id) => CHARACTERS[id].stats) });
    const marked = lineup(SQUAD).filter((m) => m.inkaster);
    expect(marked).toHaveLength(1);
    expect(marked[0].order - 1).toBe(match.inkaster);
    expect(marked[0].id).toBe('witch');
  });

  test('follows the inkaster when the order changes', () => {
    const reordered = moveMember(SQUAD, 2, 5);
    expect(lineup(reordered).find((m) => m.inkaster)).toEqual({ order: 6, id: 'witch', inkaster: true });
  });
});

// Issue #159: the select shows the throwing order as a row of SQUAD_SIZE slots above the cards.
describe('the row of throwing-order slots', () => {
  test('starts as SQUAD_SIZE empty slots', () => {
    expect(orderSlots([])).toEqual(Array(SQUAD_SIZE).fill(null));
  });

  test('a tapped card takes the first empty slot, and the slots after it stay empty', () => {
    const slots = orderSlots(tapAll(['robot', 'chef']));
    expect(slots.map((s) => s?.id ?? null)).toEqual(['robot', 'chef', null, null, null, null]);
    expect(slots.map((s) => s?.order ?? null)).toEqual([1, 2, null, null, null, null]);
  });

  test('a member taken out of a slot leaves the next card tapped the first empty slot', () => {
    const squad = toggleMember(tapAll(['robot', 'chef', 'ninja']), 'robot');
    expect(orderSlots(squad).map((s) => s?.id ?? null)).toEqual(['chef', 'ninja', null, null, null, null]);
    expect(toggleMember(squad, 'witch')).toEqual(['chef', 'ninja', 'witch']);
  });

  test('marks one inkaster among the members picked so far, as the lineup does once the team is full', () => {
    expect(orderSlots(['viking', 'robot']).filter((s) => s?.inkaster)).toHaveLength(1);
    expect(orderSlots(SQUAD)).toEqual(lineup(SQUAD));
  });
});

// Issue #225: in a match, the thrower's icon in the HUD opens a card of their ratings, which can show either team.
describe("the match's ratings card", () => {
  const thrower: MemberRef = { team: 0, member: 2 };

  test('closed, it shows nobody', () => {
    expect(cardMember('closed', thrower)).toBeNull();
  });

  test('opened from the thrower, it follows whoever throws next', () => {
    const card = toggleThrowerCard('closed', thrower);
    expect(cardMember(card, thrower)).toEqual(thrower);
    expect(cardMember(card, { team: 1, member: 0 })).toEqual({ team: 1, member: 0 });
  });

  test('a member picked on it stays shown as the throws go on', () => {
    const picked: MemberRef = { team: 1, member: 4 };
    expect(cardMember(picked, thrower)).toEqual(picked);
    expect(cardMember(picked, { team: 0, member: 3 })).toEqual(picked);
  });

  test("the thrower's icon closes the card while it shows them", () => {
    expect(toggleThrowerCard('thrower', thrower)).toBe('closed');
    expect(toggleThrowerCard({ team: 0, member: 2 }, thrower)).toBe('closed');
  });

  test("the thrower's icon brings the card back to them from another member", () => {
    const card = toggleThrowerCard({ team: 1, member: 2 }, thrower);
    expect(card).toBe('thrower');
    expect(cardMember(card, thrower)).toEqual(thrower);
  });

  test('a member is the same only on the same team', () => {
    expect(sameMember({ team: 0, member: 1 }, { team: 0, member: 1 })).toBe(true);
    expect(sameMember({ team: 0, member: 1 }, { team: 1, member: 1 })).toBe(false);
  });
});
