# kubb-game
Kubb（クッブ）の3Dゲームアプリ（Expo / React Native）

## 開発

```bash
npm install
npx expo start      # Expo Go / 開発ビルドで起動
npm run typecheck   # npx tsc --noEmit
```

## 構成

- `src/game/court.ts` — コート寸法、駒の配置、投擲パラメータ、軌道プレビュー計算
- `src/game/KubbWorld.ts` — cannon-es による物理ワールド（投擲・着地判定・転倒判定・リセット）
- `src/components/KubbScene.tsx` — @react-three/fiber/native による3D描画とカメラ
- `App.tsx` — ドラッグ操作と HUD（残りバトン数、リセット、次の投擲）

## 操作

画面を上へドラッグすると強さ、左右で狙いが決まり、指を離すとバトンを投げます。白い点線は予想軌道です。
