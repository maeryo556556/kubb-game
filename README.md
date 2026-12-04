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
- `src/game/shotGauge.ts` — タイミングゲージの進行とショット判定（ジャスト／早い／遅い）。速度・ジャストゾーン幅は `GaugeConfig` で難易度ごとに変えられる
- `src/game/KubbWorld.ts` — cannon-es による物理ワールド（投擲・着地判定・転倒判定・リセット）
- `src/game/hit.ts` — 1投ごとの結果判定（1本ヒット／○枚抜き／キング転倒）
- `src/components/KubbScene.tsx` — @react-three/fiber/native による3D描画とカメラ
- `src/components/HitEffect.tsx` — 投擲が静止したときに出す HUD テキスト演出
- `src/components/AimControls.tsx` — 立ち位置・方向・射角の調整パネル（長押しで連続変更）
- `src/components/ShotGauge.tsx` — タイミングゲージの表示
- `src/components/TouchDown.tsx` — 指が触れた瞬間に反応するタッチ領域（タイミング判定用）
- `App.tsx` — ショットの流れと HUD（残りバトン数、リセット、次の投擲）

## 操作

みんなのゴルフ方式です。

1. 調整パネルで **立ち位置**（ベースライン沿いの左右）、**方向**（左右の角度）、**射角**（低いほど地面を転がすように、高いほど山なりに）を決めます。
2. 白い点線が想定軌道、白い輪が着地点、黄色い点が着地後の転がりの目安です。ゲージを動かす前は前回のパワーで表示し、ゲージ中はマーカーの位置に合わせて伸び縮みします。
3. 「ショット！」でゲージが動き出します。画面のどこかをタップするとパワーが決まり、マーカーが戻ってきます。
4. 緑のジャストゾーンでもう一度タップすると狙いどおりに投げます。早いと左へ、遅い（タップしない）と右へそれます。

転がりはバトンが着地したときの向きで大きく変わるため、黄色い点はあくまで目安です。
