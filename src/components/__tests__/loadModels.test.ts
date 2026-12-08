import { afterEach, expect, it, jest } from '@jest/globals';
import { readFileSync } from 'fs';
import { join } from 'path';

import { loadModels } from '../thrower/loadModels';
import { MADE_IN_BLENDER, clearModel, modelOf } from '../thrower/model';
import { readAsset } from '../thrower/readAsset';

jest.mock('../thrower/readAsset', () => ({ readAsset: jest.fn() }));


afterEach(() => MADE_IN_BLENDER.forEach((id) => clearModel(id)));

it("loads every character's model, and leaves one that fails to load to be drawn as built in code", async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  // Hand back each bundled file's bytes (a bundled asset is its path under Jest), but the mum's cannot be read.
  jest.mocked(readAsset).mockImplementation(async (source) => {
    const id = (source as unknown as { testUri: string }).testUri.match(/(\w+)\.glb$/)![1];
    if (id === 'mama') throw new Error('Could not read mama.glb');
    const bytes = readFileSync(join(__dirname, `../../../assets/models/${id}.glb`));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  });
  await loadModels();
  expect(modelOf('mama')).toBeNull();
  for (const id of MADE_IN_BLENDER.filter((c) => c !== 'mama')) expect(modelOf(id)).not.toBeNull();
  expect(modelOf('robot')).toBeNull();
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('mama'), expect.any(Error));
  warn.mockRestore();
});
