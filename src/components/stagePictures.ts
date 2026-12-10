// The picture on each stage's card (issue #102). On the web they are fetched before the first screen is drawn
// (issue #229), so the stage select shows them the moment it opens instead of fetching them then.

import { Asset } from 'expo-asset';
import { Image, ImageSourcePropType, Platform } from 'react-native';

import { StageId } from '../game/stages';

/**
 * The scenery each stage is played in, as the game draws it: shot from the thrower's view by
 * `scripts/capture-stages.mjs`. Re-shoot them after changing a stage's scenery.
 */
const FILES: Record<StageId, number> = {
  tachikawa: require('../../assets/stages/tachikawa.jpg'),
  gotland: require('../../assets/stages/gotland.jpg'),
  snowfield: require('../../assets/stages/snowfield.jpg'),
  garden: require('../../assets/stages/garden.jpg'),
};

/** Where the web build serves each picture; null in the app, where they are bundled. */
const WEB_URIS: Record<StageId, string> | null =
  Platform.OS === 'web'
    ? (Object.fromEntries(Object.entries(FILES).map(([id, file]) => [id, Asset.fromModule(file).uri])) as Record<StageId, string>)
    : null;

/**
 * On the web each card draws its picture by the address it was prefetched from: the web `Image` draws a prefetched
 * address on its first frame, but starts a bundled `require` blank and fetches it anew.
 */
export const STAGE_PICTURES: Record<StageId, ImageSourcePropType> = WEB_URIS
  ? {
      tachikawa: { uri: WEB_URIS.tachikawa },
      gotland: { uri: WEB_URIS.gotland },
      snowfield: { uri: WEB_URIS.snowfield },
      garden: { uri: WEB_URIS.garden },
    }
  : FILES;

let loading: Promise<void> | null = null;

/**
 * Fetches and decodes every picture on the web, resolving once all have loaded or failed. A picture that fails is
 * fetched again when its card is drawn. In the app they are read from the app itself, so there is nothing to wait for.
 */
export function loadStagePictures(): Promise<void> {
  if (!WEB_URIS) return Promise.resolve();
  loading ??= Promise.all(
    Object.entries(WEB_URIS).map(async ([id, uri]) => {
      try {
        await Image.prefetch(uri);
      } catch (error) {
        console.warn(`The ${id} stage picture did not preload; it loads when its card is drawn.`, error);
      }
    }),
  ).then(() => undefined);
  return loading;
}
