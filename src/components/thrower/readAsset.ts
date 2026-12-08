import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

/** The bytes of a bundled asset, `require`d as `source`: copied to the device's files, then read from there. */
export async function readAsset(source: number): Promise<ArrayBuffer> {
  const asset = await Asset.fromModule(source).downloadAsync();
  return new File(asset.localUri ?? asset.uri).arrayBuffer();
}
