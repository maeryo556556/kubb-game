// Loads the Blender-made models (issues #197, #201) once, before the first screen is drawn, so that every model is drawn
// from it from the start and nothing baked needs remaking when it arrives.

import { CHARACTERS } from '../../game/characters';
import { MadeInBlender, checkJoints, parseModel, setModel } from './model';
import { readAsset } from './readAsset';

/** Each character made in Blender, and its file, which tools/blender/<character>.py writes. */
const MODEL_FILES: Record<MadeInBlender, number> = {
  papa: require('../../../assets/models/papa.glb'),
  mama: require('../../../assets/models/mama.glb'),
  kid: require('../../../assets/models/kid.glb'),
  viking: require('../../../assets/models/viking.glb'),
  lumberjack: require('../../../assets/models/lumberjack.glb'),
};

let loading: Promise<void> | null = null;

/**
 * Loads every model, resolving once all have loaded or failed. A model that fails to load, or whose parts are not
 * modelled about the joints its character's body moves them by, is left out, and its character drawn as built in code.
 */
export function loadModels(): Promise<void> {
  loading ??= Promise.all(
    Object.entries(MODEL_FILES).map(async ([id, source]) => {
      try {
        const model = await parseModel(await readAsset(source!));
        checkJoints(model, CHARACTERS[id as MadeInBlender].body);
        setModel(id as MadeInBlender, model);
      } catch (error) {
        console.warn(`The ${id} model did not load; it is drawn as built in code.`, error);
      }
    }),
  ).then(() => undefined);
  return loading;
}
