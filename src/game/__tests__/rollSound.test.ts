// Rolling is heard once a throw: a tumbling inkast kubb meets the ground again and again, and heard
// at every contact it rattled on and on.
import { expect, test } from '@jest/globals';

import { RollSounds } from '../rollSound';

test('only the first rolling of a throw is heard, and the next throw is heard again', () => {
  const rolls = new RollSounds();
  expect(rolls.hear()).toBe(true);
  expect(rolls.hear()).toBe(false);
  expect(rolls.hear()).toBe(false);
  rolls.reset();
  expect(rolls.hear()).toBe(true);
});
