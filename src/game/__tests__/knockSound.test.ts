// Issue #329: a baton rattling against the kubb or the king it hit knocks once to the ear, not four to seven times.
import { describe, expect, it } from '@jest/globals';

import { planPenaltyPlacement, planThrow } from '../cpu';
import { KNOCK_SOUND, KnockSounds } from '../knockSound';
import { Match } from '../Match';
import { GROUNDS } from '../stages';
import { runToRest, seeded } from './headless';

describe('KnockSounds', () => {
  it('最初のヒット音は弱くても鳴る', () => {
    expect(new KnockSounds().hear(1, 2, 0.5, 0.08)).toBe(true);
  });

  it('同じ2つの連続接触は、クールダウン中なら強くても鳴らない', () => {
    const knocks = new KnockSounds();
    knocks.hear(1, 2, 0.5, 0.8);
    expect(knocks.hear(2, 1, 0.5 + KNOCK_SOUND.cooldown - 0.01, 1)).toBe(false);
  });

  it('クールダウン後の同じ2つは、ヒットと言える強さなら鳴り、カタカタは鳴らない', () => {
    const knocks = new KnockSounds();
    knocks.hear(1, 2, 0.5, 0.8);
    const later = 0.5 + KNOCK_SOUND.cooldown;
    expect(knocks.hear(1, 2, later, KNOCK_SOUND.rebound - 0.01)).toBe(false);
    expect(knocks.hear(1, 2, later, KNOCK_SOUND.rebound)).toBe(true);
  });

  it('別の2つのヒットはそれぞれ鳴る（列をなぎ倒す音は残す）', () => {
    const knocks = new KnockSounds();
    expect(knocks.hear(1, 2, 0.5, 0.5)).toBe(true);
    expect(knocks.hear(1, 3, 0.51, 0.5)).toBe(true);
    expect(knocks.hear(2, 3, 0.52, 0.2)).toBe(true);
  });

  it('1投で鳴るのは perThrow 回まで', () => {
    const knocks = new KnockSounds();
    let heard = 0;
    for (let i = 0; i < 20; i++) if (knocks.hear(0, i + 1, i * 0.01, 1)) heard++;
    expect(heard).toBe(KNOCK_SOUND.perThrow);
  });

  it('reset で次の投擲はまた鳴る', () => {
    const knocks = new KnockSounds();
    for (let i = 0; i < 10; i++) knocks.hear(0, i + 1, 0.5, 1);
    knocks.reset();
    expect(knocks.hear(1, 2, 0.51, 0.1)).toBe(true);
  });
});

describe('試合のヒット音 (issue #329)', () => {
  /**
   * CPU matches on every ground with pebbles, each throw's contacts loud enough to knock (as the world judges them)
   * and the knocks heard, by the pair of bodies each was between.
   */
  function throwsPlayed() {
    const throws: { contacts: { pair: string; t: number }[]; heard: { pair: string; t: number }[] }[] = [];
    Object.values(GROUNDS).forEach((ground, g) => {
      for (const seed of [1, 2]) {
        const random = seeded(seed * 10 + g);
        const match = new Match();
        match.world.setGround(ground);
        match.restart(seeded(seed + 100));
        const w = match.world as unknown as {
          simTime: number;
          baton: { id: number };
          world: { addEventListener: (type: string, f: (e: { bodyA: Body; bodyB: Body }) => void) => void };
          groundBody: Body;
        };
        type Body = { id: number; type: number; velocity: { vsub: (v: unknown) => { length: () => number } } };
        let current = throws[0];
        let knocked = false;
        match.world.onSound((e) => void (knocked ||= e.sound === 'knock'));
        // Registered after the world's own: the world has judged the contact by the time this hears of it.
        w.world.addEventListener('beginContact', ({ bodyA, bodyB }) => {
          const pair = [bodyA.id, bodyB.id].sort().join('-');
          const t = w.simTime;
          const wood = bodyA !== w.groundBody && bodyB !== w.groundBody && (bodyA.type === 1 || bodyB.type === 1);
          if (wood && bodyA.velocity.vsub(bodyB.velocity).length() >= 0.6) current.contacts.push({ pair, t });
          if (knocked) current.heard.push({ pair, t });
          knocked = false;
        });
        while (match.phase !== 'over' && match.rules.turnNumber < 30) {
          if (match.phase === 'aiming') {
            current = { contacts: [], heard: [] };
            throws.push(current);
            const aim = planThrow(match, undefined, random).aim;
            match.world.standAt(aim.x);
            match.throw(aim);
            runToRest(match);
          } else if (match.phase === 'placing') match.place(planPenaltyPlacement(match.king, random));
          else if (match.phase === 'settled') match.nextThrow();
          else if (match.phase === 'turnOver') match.nextTurn();
        }
      }
    });
    return throws;
  }
  const throws = throwsPlayed();

  it('実際の試合では同じ2つが連続で鳴っていた（このテストが原因を捉えていること）', () => {
    const rattles = throws.filter(({ contacts }) =>
      contacts.some((c, i) => contacts.slice(0, i).some((d) => d.pair === c.pair && c.t - d.t < KNOCK_SOUND.cooldown)),
    );
    expect(rattles.length).toBeGreaterThan(10);
  });

  it('同じ2つのヒット音はクールダウン内に2回鳴らない', () => {
    for (const { heard } of throws) {
      heard.forEach((h, i) => {
        for (const before of heard.slice(0, i)) {
          if (before.pair === h.pair) expect(h.t - before.t).toBeGreaterThanOrEqual(KNOCK_SOUND.cooldown);
        }
      });
    }
  });

  it('最初のヒット音は必ず残る：ヒットした投擲はすべて鳴る', () => {
    const hits = throws.filter(({ contacts }) => contacts.length > 0);
    expect(hits.length).toBeGreaterThan(50);
    for (const { contacts, heard } of hits) {
      expect(heard.length).toBeGreaterThan(0);
      expect(heard[0]).toEqual(contacts[0]);
    }
  });

  it('1投で鳴るヒット音は perThrow 回まで', () => {
    for (const { heard } of throws) expect(heard.length).toBeLessThanOrEqual(KNOCK_SOUND.perThrow);
  });
});
