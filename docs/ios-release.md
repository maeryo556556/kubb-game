# iOS アプリ化・TestFlight 手順（Issue #349）

Kubb 3D を iOS アプリとしてビルドし、TestFlight に出すまでの手順。
リポジトリ側の設定（`app.json` / `eas.json`）は整備済みで、残りは
Expo / Apple アカウントの認証を伴う初回セットアップのみ。

## 設定済みの内容

| 項目 | 値 |
| --- | --- |
| 表示名 | Kubb 3D |
| slug | `kubb-3d` |
| scheme | `kubb3d` |
| 向き | 横画面固定（`orientation: landscape`） |
| iOS bundleIdentifier | `com.maeryo556556.kubb3d` |
| Android package | `com.maeryo556556.kubb3d`（将来用に同一） |
| version / buildNumber | `1.0.0` / `1`（production ビルドは EAS 側で autoIncrement、appVersionSource は remote） |
| アイコン | `assets/icon.png` |
| スプラッシュ | `expo-splash-screen` プラグイン + `assets/splash-icon.png`（背景 `#E6F4FE`） |
| 暗号化申告 | `ITSAppUsesNonExemptEncryption: false`（通常の HTTPS 通信のみのため） |
| EAS プロファイル | development（シミュレータ用 dev client）/ preview（internal）/ production（autoIncrement） |

bundleIdentifier は App Store Connect に登録してビルドを上げた後は変更できない。
変えたい場合は登録前に `app.json` を直すこと。

## 本人がやる初回セットアップ

以下は Apple ID / Expo アカウントの認証が要るため、本人操作。

### 1. EAS プロジェクト初期化

```bash
npm install
npx eas-cli login
npx eas-cli init
```

`eas init` が `app.json` の `extra.eas.projectId` を書き込むので、その差分をコミットする。
（Expo アカウントは麻雀アプリと同じ `maeryo556556` を想定。）

### 2. オンライン対戦の環境変数を EAS に登録

Web デモでは GitHub Actions 変数から注入している `EXPO_PUBLIC_FIREBASE_*` 6件は、
EAS ビルドでは EAS 環境変数側に同じ値が必要。未登録だとオンライン対戦が
「未設定」表示になる（ゲーム自体は動く）。

GitHub リポジトリの Settings → Secrets and variables → Actions → Variables にある
6件（`EXPO_PUBLIC_FIREBASE_API_KEY` / `AUTH_DOMAIN` / `PROJECT_ID` /
`STORAGE_BUCKET` / `MESSAGING_SENDER_ID` / `APP_ID`）と同じ値を、
production（必要なら preview / development も）環境に登録する:

```bash
npx eas-cli env:create --environment production --name EXPO_PUBLIC_FIREBASE_API_KEY --value <値> --visibility plaintext
# 残り5件も同様
npx eas-cli env:list --environment production
```

Firebase の Web 設定値は公開前提の値なので plaintext でよい（`.env.example` 参照）。

### 3. App Store Connect にアプリを登録

1. https://appstoreconnect.apple.com → マイ App → ＋ → 新規 App
2. プラットフォーム iOS、名前「Kubb 3D」（使用済みなら別名を検討）、
   バンドル ID は `com.maeryo556556.kubb3d` を選択
   （一覧に無ければ Apple Developer の Identifiers で先に登録。
   EAS ビルド初回実行時に自動作成される場合もある）
3. SKU は任意（例 `kubb-3d`）
4. 登録後、App 情報の Apple ID（数字）が `ascAppId`。
   `eas.json` の `submit.production.ios` に `ascAppId` と
   `appleTeamId`（Apple Developer の Membership で確認）を記入してコミットする

### 4. production ビルド

```bash
npx eas-cli build --platform ios --profile production
```

初回は Apple ID ログインを求められ、配布用証明書とプロビジョニングプロファイルが
EAS 側に自動作成・保管される。麻雀アプリで作成済みの App Store Connect API キーを
使う場合は `EXPO_ASC_API_KEY_PATH` / `EXPO_ASC_KEY_ID` / `EXPO_ASC_ISSUER_ID`
環境変数で渡すと対話ログインを省略できる（キーファイルはリポジトリに入れない）。

### 5. TestFlight 提出

```bash
npx eas-cli submit --platform ios --profile production --latest
```

提出後、App Store Connect の TestFlight タブで処理完了を待ち、
内部テスター（自分の Apple ID）を追加すれば実機で確認できる。
外部テスター配布や App Store 公開は別途審査が要るため、この手順の対象外。

## 実機で確認すること

- 横画面固定で全画面（メニュー／チーム編成／試合／チュートリアル）が崩れないか
  （従来 `portrait` 設定だったため、横向き前提のレイアウト確認が必須）
- 3D 描画（expo-gl）と投擲ジェスチャの反応、音（BGM・効果音）
- オンライン対戦：部屋作成とルームコード参加（EAS 環境変数登録後）
- スプラッシュとアイコンの見え方

## Web デモへの影響

`experiments.baseUrl` と GitHub Pages デプロイ（`.github/workflows/deploy-web.yml`）は
変更していない。`orientation` は Web では無効。main への push で従来どおりデプロイされる。
