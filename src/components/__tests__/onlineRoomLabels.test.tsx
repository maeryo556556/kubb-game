import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import type { Squad } from '../../game/characters';
import { Room, newRoom, withGuest } from '../../online/room';
import type { RoomCode } from '../../online/roomCode';
import { withReady, withSquad } from '../../online/teamSelect';
import { OnlineRoom, READY_LABEL, SIDE_NAME, STATE_TEXT } from '../OnlineRoom';

// Render through react-native-web, as the web build does, to read the words the room really shows.
jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('expo-clipboard', () => ({ setStringAsync: async () => true }));
// The icons are drawn, not written: they hold no word to read, so they are drawn as nothing here.
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Circle: none, Path: none, Rect: none, G: none, Line: none };
});

/** All the text in `html`, tags stripped. */
const wordsOf = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ');

const A: Squad = ['papa', 'mama', 'kid', 'viking', 'lumberjack', 'robot'];
const T0 = 1_800_000_000_000;
const waiting = () => newRoom('ABC234' as RoomCode, 'host-uid', T0, () => 0);
const step = (room: Room, change: (r: Room) => Room | null) => {
  const next = change(room);
  if (!next) throw new Error('step refused');
  return next;
};
const joined = () => withGuest(waiting(), 'guest-uid', T0 + 1000);
const picked = () => step(joined(), (r) => withSquad(r, 'host', A));
const ready = () => step(step(picked(), (r) => withSquad(r, 'guest', A)), (r) => withReady(r, 'guest', true));

const render = (room: Room) =>
  wordsOf(
    renderToStaticMarkup(
      <OnlineRoom room={room} seat="host" seen={{ seen: null, at: T0 }} onLeave={() => {}} onClose={() => {}} />,
    ),
  );

describe('the online room speaks Japanese only (issue #316)', () => {
  const screens = [
    ['waiting for the guest', waiting],
    ['both in, none picked', joined],
    ['this side picked', picked],
    ['the other side ready', ready],
  ] as const;

  it.each(screens)('%s: no English word (YOU, VS, READY…) is shown', (_, room) => {
    const words = render(room());
    expect(words).not.toMatch(/\b(YOU|VS|READY|OK)\b/i);
    // The room code is the one run of Latin letters left, and it is a code, not a word.
    expect(words.replace('ABC234', '').replace(/A\s*B\s*C\s*2\s*3\s*4/, '')).not.toMatch(/[A-Za-z]{2,}/);
  });

  it('the waiting room shows the code big with a copy button: no share URL, no share sheet (issue #345)', () => {
    const html = renderToStaticMarkup(
      <OnlineRoom room={waiting()} seat="host" seen={{ seen: null, at: T0 }} onLeave={() => {}} onClose={() => {}} />,
    );
    const words = wordsOf(html);
    expect(words).toContain('部屋番号');
    expect(words).toContain('ABC234');
    expect(words).toContain('コピー');
    expect(html).toContain('data-testid="room-code"');
    expect(html).toContain('data-testid="room-code-copy"');
    expect(words).not.toMatch(/https?:|\?room=/);
    expect(words).not.toMatch(/共有|QR/);
  });

  it('the waiting seats say whose is whose in Japanese', () => {
    const words = render(waiting());
    expect(words).toContain('あなた');
    expect(words).toContain('対');
  });

  it('each side is named as the team select names it, with where it is in picking', () => {
    expect(render(joined())).toMatch(new RegExp(`${SIDE_NAME.them}[\\s\\S]*${STATE_TEXT.picking}[\\s\\S]*${SIDE_NAME.me}`));
    expect(render(picked())).toContain(STATE_TEXT.picked);
    expect(render(ready())).toContain(STATE_TEXT.ready);
  });

  it('the ready button is named after the state it leads to', () => {
    expect(READY_LABEL).toBe(STATE_TEXT.ready);
    expect(render(picked())).toContain(READY_LABEL);
  });

  it('every state word is short enough for its badge on one line', () => {
    for (const word of [...Object.values(STATE_TEXT), '接続待ち', READY_LABEL, ...Object.values(SIDE_NAME)]) {
      expect(word.length).toBeLessThanOrEqual(4);
      expect(word).not.toMatch(/[A-Za-z]/);
    }
  });
});
