import { describe, expect, it, jest } from '@jest/globals';
import { ReactElement, ReactNode, isValidElement } from 'react';
import { StyleSheet } from 'react-native';

import { CHARACTERS, CHARACTER_IDS } from '../../game/characters';
import { CharacterIcon } from '../CharacterIcon';
import { ThrowerChip } from '../MatchRatings';
import { TurnHeader } from '../TurnHeader';

jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none, Circle: none, Ellipse: none };
});

type El = ReactElement<{ children?: ReactNode; style?: unknown; testID?: string; numberOfLines?: number }>;

const kids = (node: ReactNode): El[] =>
  (Array.isArray(node) ? node.flat(Infinity) : [node]).filter((n): n is El => isValidElement(n));

/** Every string written out under `node`. */
function texts(node: ReactNode): string[] {
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(texts);
  return isValidElement(node) ? texts((node as El).props.children) : [];
}

const header = (chip?: ReactNode, turnsLeft: number | null = 10) =>
  TurnHeader({ color: '#3fa9f5', team: 'あなた', turnsLeft, chip }) as El;
const labels = (row: El) => kids(row.props.children)[0];
const chipFor = (id: (typeof CHARACTER_IDS)[number]) => (
  <ThrowerChip character={CHARACTERS[id]} open={false} onToggle={() => {}} />
);

describe('TurnHeader (issue #292)', () => {
  it('「Xの番」「残りNターン」は行の先頭にあり、縮まず折り返さない', () => {
    const group = labels(header(chipFor(CHARACTER_IDS[0])));
    expect(group.props.testID).toBe('turn-labels');
    expect(StyleSheet.flatten(group.props.style as never)).toMatchObject({ flexShrink: 0 });
    const lines = kids(group.props.children).filter((k) => k.props.numberOfLines !== undefined);
    expect(lines.map((k) => texts(k.props.children).join(''))).toEqual(['あなたの番', '残り10ターン']);
    expect(lines.every((k) => k.props.numberOfLines === 1)).toBe(true);
  });

  it('投げる人が誰でも、ターン表示は同じ', () => {
    const shown = CHARACTER_IDS.map((id) => labels(header(chipFor(id))));
    for (const group of shown) expect(group).toEqual(shown[0]);
  });

  it('ターン制限がなければ「残りNターン」は出ない', () => {
    expect(texts(labels(header(undefined, null))).join('')).toBe('あなたの番');
  });
});

describe('ThrowerChip (issue #292)', () => {
  it('名前を表示せず、どのキャラでも同じ幅になる（名前は読み上げとカードで分かる）', () => {
    for (const id of CHARACTER_IDS) {
      const chip = ThrowerChip({ character: CHARACTERS[id], open: false, onToggle: () => {} }) as El;
      expect(texts(chip).join('')).not.toContain(CHARACTERS[id].name);
      expect((chip.props as { accessibilityLabel?: string }).accessibilityLabel).toContain(CHARACTERS[id].name);
    }
  });

  it('顔アイコンだけで、電波マークのような印を付けない (issue #294)', () => {
    for (const id of CHARACTER_IDS) {
      const chip = ThrowerChip({ character: CHARACTERS[id], open: false, onToggle: () => {} }) as El;
      const inside = kids(chip.props.children);
      expect(inside).toHaveLength(1);
      expect(inside[0].type).toBe(CharacterIcon);
    }
  });
});

describe('TurnHeaderのチーム色帯と形マーク', () => {
  it('帯と丸マークがチーム色で出る', () => {
    const html = JSON.stringify(header());
    expect(html).toContain('turn-band');
    expect(html).toContain('turn-mark-circle');
    expect(html).not.toContain('turn-mark-triangle');
  });

  it('もう一方のチームは三角マーク（色＋形で見分ける）', () => {
    const row = TurnHeader({ color: '#e0662f', team: 'CPU', shape: 'triangle', turnsLeft: 5 }) as El;
    const html = JSON.stringify(row);
    expect(html).toContain('turn-mark-triangle');
    expect(html).not.toContain('turn-mark-circle');
  });

  it('ターン数は小さく添える（残り3ターン以下で色が変わる）', () => {
    const sizes = (turnsLeft: number) => {
      const group = labels(header(undefined, turnsLeft));
      const lines = kids(group.props.children).filter((k) => k.props.numberOfLines !== undefined);
      return lines.map((k) => StyleSheet.flatten(k.props.style as never) as { fontSize?: number; color?: string });
    };
    expect(sizes(10)[0].fontSize).toBe(16);
    expect(sizes(10)[1].fontSize).toBeLessThan(16);
    expect(sizes(3)[1].color).toBe('#ffb020');
    expect(sizes(4)[1].color).not.toBe('#ffb020');
  });
});
