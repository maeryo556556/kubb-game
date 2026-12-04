# kubb-game
Kubb（クッブ）の3Dゲームアプリ（Expo / React Native）

## 開発

```bash
npm install
npx expo start      # Expo Go / 開発ビルドで起動
npm run typecheck   # npx tsc --noEmit
```

## Web デモ（GitHub Pages）

main へ push すると `.github/workflows/deploy-web.yml` が Web 版を export し、GitHub Pages（`https://maeryo556556.github.io/kubb-game/`）へデプロイします。初回はリポジトリの Settings → Pages → Source を「GitHub Actions」にしてください。

```bash
npx expo start --web             # ローカルでブラウザ起動
npx expo export --platform web   # dist/ に静的ファイルを出力
```

`app.json` の `experiments.baseUrl`（`/kubb-game`）でサブパス配信に合わせています。Web 版は試遊用のデモで、描画性能や操作感はネイティブ版と異なる場合があります。

## 構成

- `src/game/court.ts` — コート寸法、駒の配置、投擲パラメータ、軌道プレビュー計算
- `src/game/KubbWorld.ts` — cannon-es による物理ワールド（投擲・着地判定・転倒判定・リセット）
- `src/game/hit.ts` — 1投ごとの結果判定（1本ヒット／○枚抜き／キング転倒）
- `src/components/KubbScene.tsx` — @react-three/fiber/native による3D描画とカメラ
- `src/components/HitEffect.tsx` — 投擲が静止したときに出す HUD テキスト演出
- `App.tsx` — ドラッグ操作と HUD（残りバトン数、リセット、次の投擲）

## 操作

画面を上へドラッグすると強さ、左右で狙いが決まり、指を離すとバトンを投げます。白い点線は予想軌道です。
