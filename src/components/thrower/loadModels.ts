// Loads the Blender-made models (issue #197) once, before the first screen is drawn, so that every model is drawn
// from it from the start and nothing baked needs remaking when it arrives.

import { CharacterId } from '../../game/characters';
import { parseModel, setModel } from './model';
import { readAsset } from './readAsset';

const FILES: Partial<Record<CharacterId, number>> = {
  viking: require('../../../assets/models/viking.glb'),
};

let loading: Promise<void> | null = null;

/**
 * Loads every model, resolving once all have loaded or failed. A model that fails to load is left out, and its
 * character drawn as built in code.
 */
export function loadModels(): Promise<void> {
  loading ??= Promise.all(
    Object.entries(FILES).map(async ([id, source]) => {
      try {
        setModel(id as CharacterId, await parseModel(await readAsset(source!)));
      } catch (error) {
        console.warn(`The ${id} model did not load; it is drawn as built in code.`, error);
      }
    }),
  ).then(() => undefined);
  return loading;
}
