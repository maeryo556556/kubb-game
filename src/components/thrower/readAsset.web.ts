import { Asset } from 'expo-asset';

/** The bytes of a bundled asset, `require`d as `source`: fetched from where the web build serves it. */
export async function readAsset(source: number): Promise<ArrayBuffer> {
  const asset = Asset.fromModule(source);
  const response = await fetch(asset.uri);
  if (!response.ok) throw new Error(`Could not fetch ${asset.uri}: ${response.status}`);
  return response.arrayBuffer();
}
