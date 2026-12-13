import { Asset } from 'expo-asset';
import { Image, Platform, type ImageSourcePropType } from 'react-native';

import type { CharacterId } from '../game/characters';

/**
 * キャラクターのアイコンイラスト。assets/characters/<id>.png（256×256）。
 * チーム編成画面（選択済みメンバーの丸アイコンと下部の選択アイコン）と
 * チーム確認画面の丸アイコンで使う。
 *
 * ステージ画像（stagePictures.ts）と同じ理由で、Web では読み込んだ URL を
 * そのまま Image の source にする。require の戻り値（URL 文字列）を渡すと
 * react-native-web が表示のたびに画像を読み直して一瞬白くなるため。
 */
const FILES: Record<CharacterId, number> = {
  papa: require('../../assets/characters/papa.png'),
  mama: require('../../assets/characters/mama.png'),
  kid: require('../../assets/characters/kid.png'),
  viking: require('../../assets/characters/viking.png'),
  lumberjack: require('../../assets/characters/lumberjack.png'),
  robot: require('../../assets/characters/robot.png'),
  witch: require('../../assets/characters/witch.png'),
  chef: require('../../assets/characters/chef.png'),
  rabbit: require('../../assets/characters/rabbit.png'),
  slugger: require('../../assets/characters/slugger.png'),
  angel: require('../../assets/characters/angel.png'),
  macho: require('../../assets/characters/macho.png'),
  doctor: require('../../assets/characters/doctor.png'),
  ninja: require('../../assets/characters/ninja.png'),
  alien: require('../../assets/characters/alien.png'),
};

/** Web で読み込んだ画像の URL。loadCharacterPictures の完了後に埋まる。 */
let webUris: Partial<Record<CharacterId, string>> | null = null;

/**
 * 全キャラクターのアイコン画像を先読みする。最初の画面を出す前に呼ぶこと
 * （App.tsx）。失敗しても投げない（そのときは require の戻り値で表示する）。
 */
export async function loadCharacterPictures(): Promise<void> {
  if (Platform.OS !== 'web') return;
  try {
    const entries = Object.entries(FILES) as [CharacterId, number][];
    const assets = await Asset.loadAsync(entries.map(([, file]) => file));
    const uris: Partial<Record<CharacterId, string>> = {};
    entries.forEach(([id], index) => {
      const uri = assets[index]?.localUri ?? assets[index]?.uri;
      if (uri) uris[id] = uri;
    });
    await Promise.all(Object.values(uris).map((uri) => Image.prefetch(uri)));
    webUris = uris;
  } catch {
    // 先読みに失敗しても表示はできる
  }
}

/** キャラクターのアイコン画像。Web では先読みした URL を指す。 */
export function characterPicture(id: CharacterId): ImageSourcePropType {
  const uri = webUris?.[id];
  return uri ? { uri } : FILES[id];
}
