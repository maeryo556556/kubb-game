import { expect, test } from '@jest/globals';
import { EDGE_GRAB_EXTRA, GRAB_SLOP, grabSlop } from '../stanceGrab';

test('at centre the grab box is even', () => {
  expect(grabSlop(0, 2)).toEqual({ left: GRAB_SLOP, right: GRAB_SLOP });
});

test('at the right edge the centre side reaches further in', () => {
  const slop = grabSlop(2, 2);
  expect(slop.left).toBe(GRAB_SLOP + EDGE_GRAB_EXTRA);
  expect(slop.right).toBe(GRAB_SLOP);
});

test('at the left edge it mirrors', () => {
  const slop = grabSlop(-2, 2);
  expect(slop.right).toBe(GRAB_SLOP + EDGE_GRAB_EXTRA);
  expect(slop.left).toBe(GRAB_SLOP);
});

test('the extra slack grows toward the edge, not all at once', () => {
  const near = grabSlop(1, 2).left;
  expect(near).toBeGreaterThan(GRAB_SLOP);
  expect(near).toBeLessThan(GRAB_SLOP + EDGE_GRAB_EXTRA / 2);
});
