// Loads the Blender-made models (issue #197) once, before the first screen is drawn, so that every model is drawn
// from it from the start and nothing baked needs remaking when it arrives.

import { ModelledId, parseModel, setModel } from './model';
import { readAsset } from './readAsset';

const FILES: Record<ModelledId, number> = {
  papa: require('../../../assets/models/papa.glb'),
  mama: require('../../../assets/models/mama.glb'),
  kid: require('../../../assets/models/kid.glb'),
  viking: require('../../../assets/models/viking.glb'),
  lumberjack: require('../../../assets/models/lumberjack.glb'),
  robot: require('../../../assets/models/robot.glb'),
  witch: require('../../../assets/models/witch.glb'),
  chef: require('../../../assets/models/chef.glb'),
  rabbit: require('../../../assets/models/rabbit.glb'),
  slugger: require('../../../assets/models/slugger.glb'),
  ninja: require('../../../assets/models/ninja.glb'),
  angel: require('../../../assets/models/angel.glb'),
  macho: require('../../../assets/models/macho.glb'),
  doctor: require('../../../assets/models/doctor.glb'),
  alien: require('../../../assets/models/alien.glb'),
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
        setModel(id as ModelledId, await parseModel(await readAsset(source)));
      } catch (error) {
        console.warn(`The ${id} model did not load; it is drawn as built in code.`, error);
      }
    }),
  ).then(() => undefined);
  return loading;
}
