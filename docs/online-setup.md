# オンライン対戦のセットアップ（Issue #283）

オンライン対戦は Firebase（Firestore ＋ 匿名認証）で部屋を同期します。リポジトリには Firebase の設定値を入れていません。以下の手順で Firebase プロジェクトを用意し、設定値を環境変数で渡すと有効になります。

設定値が無いときも、ゲームはこれまでどおり動きます。メニューの「オンライン対戦」を押すと「オンライン対戦は未設定です」と表示されるだけで、ランダム対戦・CPU対戦・2人対戦には影響しません。

## 料金について

**課金プラン（Blaze）への変更は不要です。** 無料の Spark プランで使えます。

- 使う機能は Firestore と Authentication（匿名）だけです。Cloud Functions など、Blaze が必要な機能は使いません。
- Spark の無料枠は 1 日あたり読み取り 50,000 回・書き込み 20,000 回・保存 1 GiB です。部屋の作成と参加は数回の読み書きで済むので、友達同士の対戦なら無料枠に十分収まります。
- 無料枠を超えた場合、Spark ではその日の残りの操作が止まるだけで、請求は発生しません。

## 1. Firebase プロジェクトを作る

麻雀アプリとは別に、kubb-game 専用の新しいプロジェクトを作ります（ルール・データ・使用量を分けるため）。

1. https://console.firebase.google.com/ を開き、「プロジェクトを作成」（または「プロジェクトを追加」）を押します。
2. プロジェクト名を入力します（例: `kubb-game`）。プロジェクト ID は自動で付きます。この ID は手順 5 で使います。
3. Google アナリティクスは不要です。オフにして作成します。
4. 作成後、プランが「Spark（無料）」になっていることを確認します。アップグレードの案内が出ても選ばないでください。

## 2. Firestore を有効にする

1. 左メニューの「構築」→「Firestore Database」を開き、「データベースの作成」を押します。
2. エディションは「Standard」を選びます（選択肢が出た場合）。
3. ロケーションは `asia-northeast1`（東京）を選びます。**ロケーションは後から変更できません。**
4. セキュリティルールは「本番環境モード」を選びます。ルールは手順 6 でこのリポジトリの `firestore.rules` に置き換えます。

## 3. 匿名認証を有効にする

1. 左メニューの「構築」→「Authentication」を開き、「始める」を押します。
2. 「Sign-in method」タブで「匿名」を選び、「有効にする」をオンにして保存します。
3. 「設定」タブ →「承認済みドメイン」に `maeryo556556.github.io` が無ければ追加します（GitHub Pages 版のため）。`localhost` は最初から入っています。

## 4. Web アプリを登録して設定値を取る

1. プロジェクトの概要（左上の歯車 →「プロジェクトの設定」）を開きます。
2. 「全般」タブの「マイアプリ」で、Web アイコン（`</>`）を押します。
3. アプリのニックネームを入力します（例: `kubb-web`）。「Firebase Hosting も設定する」はオフのままにします（ホスティングは GitHub Pages です）。
4. 「アプリを登録」を押すと、`firebaseConfig` が表示されます。次の 6 つの値を控えます。

| firebaseConfig のキー | 環境変数 |
|---|---|
| `apiKey` | `EXPO_PUBLIC_FIREBASE_API_KEY` |
| `authDomain` | `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `EXPO_PUBLIC_FIREBASE_PROJECT_ID` |
| `storageBucket` | `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` |
| `messagingSenderId` | `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |
| `appId` | `EXPO_PUBLIC_FIREBASE_APP_ID` |

必須は `apiKey`・`authDomain`・`projectId`・`appId` の 4 つです。

Web アプリの設定値は、ブラウザに配信される公開情報です（秘密鍵ではありません）。データを守るのはセキュリティルール（手順 6）です。

## 5. 設定値を置く

### GitHub Pages 版（本番）

GitHub のリポジトリ設定に、**Variables**（Secrets ではなく）として登録します。

1. GitHub で `maeryo556556/kubb-game` を開き、「Settings」→「Secrets and variables」→「Actions」を開きます。
2. 「Variables」タブで「New repository variable」を押し、上の表の 6 つの環境変数を、名前と値のとおりに 1 つずつ登録します。
3. `main` に push するか、「Actions」→「Deploy web demo to GitHub Pages」→「Run workflow」で再デプロイします。`.github/workflows/deploy-web.yml` がビルド時にこれらの値を渡します。

### ローカルで動かすとき

1. リポジトリ直下の `.env.example` を `.env.local` にコピーします（`.env.local` は git に入りません）。
2. `.env.local` に手順 4 の値を書きます。
3. `npx expo start` を起動し直します。環境変数はビルド時に埋め込まれるため、値を変えたら必ず再起動します。

## 6. セキュリティルールをデプロイする

ルールはリポジトリ直下の `firestore.rules` です。次のどちらかでデプロイします。

### 方法 A: コンソールに貼り付ける（ツール不要）

1. 「Firestore Database」→「ルール」タブを開きます。
2. エディタの中身をすべて消し、`firestore.rules` の中身をそのまま貼り付けます。
3. 「公開」を押します。

### 方法 B: Firebase CLI を使う

```bash
npx firebase-tools login
```

```bash
npx firebase-tools deploy --only firestore:rules --project <プロジェクトID>
```

`firebase.json` が `firestore.rules` を指しているので、リポジトリ直下で実行します。

`firestore.rules` を変更したときは、毎回デプロイし直してください。

### ルールの方針

- 部屋（`rooms/{code}`）を読み書きできるのは、その部屋の 2 人の参加者だけです。ゲストがまだいない部屋だけは、コードを知っているログイン済みユーザーが読めます（参加するため）。部屋の一覧取得はできません。
- 各自が書けるのは自分の側（編成・ready・heartbeat・再戦希望）だけです。
- 投擲（`rooms/{code}/moves/{seq}`）の作成と盤面・ターンの更新は、現在のターン側だけができます。`seq` は直前の番号 + 1 でなければなりません。
- 書き込みのたびに `version` を 1 つ上げます（同じ状態からの二重書き込みを防ぎます）。

ルールのテストは `scripts/firestore-rules-test.cjs` にあります（Java と Firebase エミュレータが必要です。実行方法はファイル冒頭に書いてあります）。

## 7. 古い部屋を自動で消す（任意）

部屋は作成から 24 時間で期限切れになり、参加できなくなります。期限切れのデータを自動削除するには、TTL ポリシーを設定します。

1. 「Firestore Database」→「TTL」（または「Time-to-live」）タブを開き、「ポリシーを作成」を押します。
2. コレクショングループ `rooms`、タイムスタンプ フィールド `expiresAt` で作成します。
3. 同じ手順で、コレクショングループ `moves`、フィールド `expiresAt` のポリシーも作成します。

TTL を設定しなくても対戦はできます。期限切れの部屋が保存領域に残るだけです。

## 動作確認

1. 端末 A でゲームを開き、「オンライン対戦」→「部屋を作る」を押します。6 文字の部屋番号が表示されます。
2. 「コピー」または「共有」で URL を端末 B に送ります（または部屋番号を伝えます）。
3. 端末 B で URL を開くか、「オンライン対戦」で部屋番号を入力して「参加」を押します。
4. 両方の端末に「そろいました」と表示されれば成功です。

うまくいかないとき:

- 「オンライン対戦は未設定です」と出る: 環境変数が渡っていません。手順 5 を確認し、ローカルなら再起動、GitHub Pages なら再デプロイします。
- 「接続できません」と出る: 匿名認証が無効（手順 3）か、ルールが未デプロイ（手順 6）か、ドメインが承認済みドメインにありません（手順 3-3）。ブラウザの開発者ツールのコンソールにエラー内容が出ます。

## 現在の範囲（第 1 段階）

できること: 部屋の作成、部屋番号・共有 URL での参加、待機画面、リロード後の同じ席への復帰（Web 版）。

後の段階で追加すること: チーム編成の共有と ready、交互の投擲と結果の同期、相手の投擲の再生、heartbeat による接続状態の表示、再戦。データの形（`src/online/room.ts`）とルールは、これらを見越してすでに用意してあります。

ネイティブ版（Expo Go など）では、匿名ユーザーをメモリにだけ保持します。アプリを開いている間は同じ席に戻れますが、アプリを終了すると別のユーザーになります。
