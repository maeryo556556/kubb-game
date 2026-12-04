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

- `src/game/court.ts` — コート寸法、駒の配置、投擲パラメータ（立ち位置・方向・射角・パワー）、軌道と転がりのプレビュー計算
- `src/game/KubbWorld.ts` — cannon-es による物理ワールド（投擲・着地判定・転倒判定・リセット）
- `src/game/hit.ts` — 1投ごとの結果判定（1本ヒット／○枚抜き／キング転倒）
- `src/components/KubbScene.tsx` — @react-three/fiber/native による3D描画とカメラ
- `src/components/HitEffect.tsx` — 投擲が静止したときに出す HUD テキスト演出
- `src/components/AimControls.tsx` — 立ち位置・方向・射角の調整パネル（シークバー）
- `src/components/SeekBar.tsx` — ネイティブと Web で同じように動く自作のシークバー
- `src/components/PullToThrow.tsx` — 画面を引っ張る量でパワーを決め、離すと投げる全画面のタッチ領域
- `App.tsx` — ショットの流れと HUD（残りバトン数、リセット、次の投擲）

## 操作

1. 調整パネルのシークバーで **立ち位置**（ベースライン沿いの左右）、**方向**（左右の角度）、**射角**（低いほど地面を転がすように、高いほど山なりに）を決めます。バーをタップするとその位置へ、つまんでドラッグすると連続で動きます。
2. 白い点線が想定軌道、白い輪が着地点、黄色い点が着地後の転がりの目安です。引っ張る前は前回のパワーで表示します。
3. 調整パネル以外の場所を押して **下へ引っ張る** と、引っ張った量に応じてパワーが決まり、軌道のプレビューがリアルタイムに伸び縮みします。
4. 指（マウス）を離した瞬間にそのパワーで投げます。引っ張りが小さい位置（「離すとキャンセル」と表示）まで戻して離すと投げずに取り消せます。

転がりはバトンが着地したときの向きで大きく変わるため、黄色い点はあくまで目安です。
