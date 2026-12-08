# 効果音 候補台帳（Issue #211 フェーズ1）

試聴ページ：`sfx-audition/index.html`（main へのマージ後は https://maeryo556556.github.io/kubb-game/sfx-audition/ ）

## 1. 現行の効果音（すべて合成音）

すべて `src/audio/synth.ts` の関数で正弦波とノイズから合成しています。`scripts/make-sounds.ts` がそれを `assets/sounds/<名前>.wav`（22,050 Hz・モノラル・16bit）に書き出し、`src/audio/sound.ts` の `EFFECTS` が再生します（音量は `gain`、同時発音数は `voices`）。試聴ページの「現行」ボタンは、これらの WAV を mp3（96 kbps）に変換した `audio/current/*.mp3` を鳴らします。

| 音 | 鳴る場面（呼び出し元） | 合成方法・主なパラメータ（synth.ts） | 長さ | gain / voices |
|---|---|---|---|---|
| swish（投擲の振り音） | 投擲の瞬間。`KubbWorld.ts` の throw で `emit('swish', 力)`。クッブを投げるときは強さ ×0.6 | ホワイトノイズを sin² で膨らませ、中心 500→3100 Hz を上下するバンドパス（Q 2.5）に通す | 0.34 s | 0.45 / 2 |
| knock（木の打撃音） | 動いている物どうしの衝突。`soundContact` で、相対速度が `SOUND_SPEED.knock` 以上のとき | 880 Hz の打撃音。倍音比 1・2.32・3.97・5.61、減衰 50〜12 ms。2.5 kHz ハイパスのクリックノイズを重ねる | 0.25 s | 0.9 / 4 |
| fall（クッブが倒れる音） | 投擲中に駒が倒れて伏したとき（`hearThuds`）、傾いたクッブを倒すとき（`topple`） | 200 Hz の低い打撃音（倍音比 1・2.35・5.3）に 450 Hz ローパスノイズを重ね、90 ms 後に 35% の音量でもう一度鳴らす | 0.5 s | 0.75 / 4 |
| land（着地音） | 投げた物が芝に落ちたとき（`soundContact`） | 320 Hz ローパスノイズに 85 Hz と 620 Hz の短い音を重ねる | 0.3 s | 0.5 / 3 |
| roll（転がる音） | 投げたクッブが着地後に転がるとき（`soundContact`、`ROLL_SPEED.least` 以上） | 1.4 kHz バンドパスノイズの上に 300〜460 Hz のコツコツ音を、間隔を 1.22 倍ずつ広げながら並べる | 0.9 s | 0.4 / 1 |
| applause（拍手） | 観客が好プレーに拍手するとき（`useGameAudio`、`cheered`） | 観客の人数ぶん、900〜2300 Hz のバンドパスノイズの拍手を `APPLAUSE` の動きに合わせて並べる | 1.7 s | 0.55 / 1 |
| win（勝利ジングル） | 試合に勝ったとき（`useGameAudio`、`outcome`） | マリンバ風の音で C5-E5-G5-C6 のアルペジオ、続けて和音、ベル、低音 C3 | 2.2 s | 0.8 / 1 |
| lose（敗北ジングル） | 試合に負けたとき（`useGameAudio`、`outcome`） | ビブラートのかかったハミング音で G4-F#4-F4 と半音ずつ下がり、E4 で伸ばす。低音 E2 | 2.2 s | 0.8 / 1 |
| tap（ボタン音） | ボタンを押したとき（`components/TapPressable.tsx`） | 1300 Hz の短い打撃音（減衰 12 ms） | 0.08 s | 0.4 / 2 |
| turn（自ターン） | プレイヤーのターン開始時（`useGameAudio`、issue #190） | マリンバ風の音で D5→A5（5度上行）、2音目にベル A6 | 0.9 s | 0.6 / 1 |
| cpuTurn（相手ターン） | CPU のターン開始時（`useGameAudio`、issue #190） | マリンバ風の音で G4→D4（4度下行）、低音 D3 | 0.9 s | 0.55 / 1 |
| （すっぽ抜け） | バトンが手からすっぽ抜けたとき（issue #195） | **現在は音がない。**`KubbScene.tsx` で「！」マークを表示するだけ | — | — |

BGM（`bgm-menu.mp3`・`bgm-match.mp3`）は OpenTracks の楽曲で、合成音ではないため対象外です。

## 2. 配布元の確認結果（2026-12-08）

| 配布元 | ライセンス | 結果 |
|---|---|---|
| OtoLogic（https://otologic.jp） | CC BY 4.0（クレジット表記で商用・改変・再配布可） | 作業環境から otologic.jp へのアクセスは Cloudflare のボット確認（`cf-mitigated: challenge`、HTTP 403）で拒否された。回避はしていない。**その後、手動で取得した候補 20 個を ZIP で受け取り、`audio/otologic/` に同梱した**（2026-12-08）。各ファイルの ID3 タグ（artist=OtoLogic、title=元のファイル名）が下の表の元のファイル名と一致することを確認した |
| 効果音ラボ（https://soundeffect-lab.info） | クレジット不要・商用可。ファイルそのものの再配布は禁止 | **候補を集めていない。**robots.txt で ClaudeBot・ChatGPT-User などの AI エージェントによる `*.mp3` の取得を拒否しているため、それに従った |
| ポケットサウンド（https://pocket-se.info） | 無料・商用可・クレジット表記必須（[ご利用規約](https://pocket-se.info/rules/) 2023/05/31 版）。**禁止事項：音素材への直リンク、音素材そのものの二次配布・転売** | 候補を選定した。ただし、規約により**ファイルは同梱せず、出典ページへのリンクのみ**とした |

ポケットサウンドはサイトの応答が遅いため（1ページ 30 秒以上）、全件の巡回は途中で打ち切りました。候補は、取得済みのページ（トップページ、カテゴリ「戦闘」「ジングル」の1ページ目）に載っていた 29 件から、タイトルで選んでいます。**作業環境では音を聴いていないため、選定はタイトルからの推定です。**

Issue #211 の補足：Issue では「ポケットサウンド（クレジット必須）」とだけ書かれていますが、規約には二次配布と直リンクの禁止もあります。アプリに同梱できるかどうかは、フェーズ2の前に規約を確認するか、配布元に問い合わせる必要があります。

## 3. 候補台帳（音の種類 × 候補 × 出典 × ライセンス）

ライセンスの「PS」は次の意味です。ポケットサウンド：無料・商用可・クレジット表記必須。二次配布・直リンクは禁止。

OtoLogic の候補の「候補」列は、`sfx-audition/` 以下に同梱したファイルのパスです。ファイルは配布元のまま（切り出し・再エンコードなし、44.1 kHz・ステレオ・128 kbps）。ターン合図の 2 件は、自ターン（turn）と相手ターン（cpuTurn）の両方の候補として試聴ページに並べています。

| 音の種類 | 候補 | 元のファイル名 | 出典 URL | 配布元 / ライセンス | 同梱 |
|---|---|---|---|---|---|
| 1. 投擲の振り音 | 剣で一閃 | sword3.mp3 | https://pocket-se.info/archives/1739/ | ポケットサウンド / PS | リンクのみ |
| 1. 投擲の振り音 | `audio/otologic/swish-swish01.mp3` | Motion-Swish01-01.mp3 | https://otologic.jp/free/se/motion-swish01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 1. 投擲の振り音 | `audio/otologic/swish-swish03.mp3` | Motion-Swish03-1.mp3 | https://otologic.jp/free/se/motion-swish01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 2. 木の打撃音 | 打撃音「バシッ」（木の音ではない可能性あり） | dageki.mp3 | https://pocket-se.info/archives/2377/ | ポケットサウンド / PS | リンクのみ |
| 2. 木の打撃音 | `audio/otologic/knock-punch08-high.mp3` | Hit-Punch08-1(High).mp3 | https://otologic.jp/free/se/hit01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 2. 木の打撃音 | `audio/otologic/knock-punch08-low.mp3` | Hit-Punch08-2(Low).mp3 | https://otologic.jp/free/se/hit01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 2. 木の打撃音 | `audio/otologic/knock-punch03-dry.mp3` | Hit-Punch03-1(Dry).mp3 | https://otologic.jp/free/se/hit01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 3. クッブが倒れる音 | `audio/otologic/fall-fall06-short.mp3` | Motion-Fall06-4(Short).mp3 | https://otologic.jp/free/se/motion-fall01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 3. クッブが倒れる音 | `audio/otologic/fall-fall04-short.mp3` | Motion-Fall04-4(Short).mp3 | https://otologic.jp/free/se/motion-fall01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 4. すっぽ抜けの音 | 目を回す（スタン） | mewomawasu.mp3 | https://pocket-se.info/archives/2170/ | ポケットサウンド / PS | リンクのみ |
| 4. すっぽ抜けの音 | `audio/otologic/slip-negative15.mp3` | Onoma-Negative15-1(Timbre1).mp3 | https://otologic.jp/free/se/negative01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 4. すっぽ抜けの音 | `audio/otologic/slip-negative03-short.mp3` | Onoma-Negative03-3(Short).mp3 | https://otologic.jp/free/se/negative01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 5a. 自ターン合図 | 日常アニメ的な場面転換＃２（軽め） | animetenkan2.mp3 | https://pocket-se.info/archives/1857/ | ポケットサウンド / PS | リンクのみ |
| 5a. 自ターン合図 | 日常アニメ的な場面転換 | animetenkan.mp3 | https://pocket-se.info/archives/1826/ | ポケットサウンド / PS | リンクのみ |
| 5a・5b. ターン合図（共通候補） | `audio/otologic/turn-chime02-dry.mp3` | Electronic_Chime02-7(Preset1-Dry).mp3 | https://otologic.jp/free/se/electronic-chime01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 5a・5b. ターン合図（共通候補） | `audio/otologic/turn-chime03-dry.mp3` | Electronic_Chime03-13(Preset1-Dry).mp3 | https://otologic.jp/free/se/electronic-chime01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 5b. 相手ターン合図 | 海外ドラマ風場面転換 | dramatenkan.mp3 | https://pocket-se.info/archives/1963/ | ポケットサウンド / PS | リンクのみ |
| 5b. 相手ターン合図 | 海外ドラマ風場面転換＃２ | dramatenkan2.mp3 | https://pocket-se.info/archives/1964/ | ポケットサウンド / PS | リンクのみ |
| 6a. 勝利ジングル | きらびやかなベルジングル | kirabiyaka.mp3 | https://pocket-se.info/archives/1885/ | ポケットサウンド / PS | リンクのみ |
| 6a. 勝利ジングル | 軽やかなフルートジングル | karojin.mp3 | https://pocket-se.info/archives/1831/ | ポケットサウンド / PS | リンクのみ |
| 6a. 勝利ジングル | オルゴールのタイトルコール | titlecallorgl.mp3 | https://pocket-se.info/archives/1926/ | ポケットサウンド / PS | リンクのみ |
| 6a. 勝利ジングル | `audio/otologic/win-gb-fighting.mp3` | GB-Fighting-A06-3(Win).mp3 | https://otologic.jp/free/bgm/game-fighting-gb01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 6a. 勝利ジングル | `audio/otologic/win-yattaze.mp3` | yattaze!1.mp3 | https://otologic.jp/free/jing/short1.html | OtoLogic / CC BY 4.0 | 同梱 |
| 6b. 敗北ジングル | 不安な気持ち | fuanna.mp3 | https://pocket-se.info/archives/1892/ | ポケットサウンド / PS | リンクのみ |
| 6b. 敗北ジングル | `audio/otologic/lose-gb-fighting.mp3` | GB-Fighting-A06-4(Lose).mp3 | https://otologic.jp/free/bgm/game-fighting-gb01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 7a. 着地音 | `audio/otologic/land-slam05-strong.mp3` | Motion-Slam05-1(Strong).mp3 | https://otologic.jp/free/se/motion-slam01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 7a. 着地音 | `audio/otologic/land-slam03-dry.mp3` | Motion-Slam03-1(Dry).mp3 | https://otologic.jp/free/se/motion-slam01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 7b. 転がる音 | **候補なし**（OtoLogic に転がる音として使える素材がなかった） | — | — | — | — |
| 7c. 拍手 | `audio/otologic/applause-crowd02-short.mp3` | Applause-Crowd02-3(Short).mp3 | https://otologic.jp/free/se/applause-cheer01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 7c. 拍手 | `audio/otologic/applause-crowd01-short.mp3` | Applause-Crowd01-3(Short).mp3 | https://otologic.jp/free/se/applause-cheer01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 7d. ボタンのタップ音 | `audio/otologic/tap-mouse01.mp3` | PC-Mouse01-1.mp3 | https://otologic.jp/free/se/pc-mouse01.html | OtoLogic / CC BY 4.0 | 同梱 |
| 7d. ボタンのタップ音 | `audio/otologic/tap-mouse04.mp3` | PC-Mouse04-01(L).mp3 | https://otologic.jp/free/se/pc-mouse01.html | OtoLogic / CC BY 4.0 | 同梱 |

## 4. 試聴ページに置いたファイル

| パス | 内容 | 権利 |
|---|---|---|
| `audio/current/*.mp3`（11 ファイル） | 現行の合成音（`assets/sounds/*.wav`）を mp3（44.1 kHz・モノラル・96 kbps）に変換したもの。切り出しはしていない | このリポジトリで合成した音。第三者の音源ではない |
| `audio/otologic/*.mp3`（20 ファイル） | OtoLogic の候補（3 章の表を参照）。ファイル名だけ変え、中身は配布元のまま | OtoLogic / CC BY 4.0。クレジット表記「OtoLogic」が必要 |

ポケットサウンドなど、再配布が禁止されている配布元の音声ファイルは置いていません。

## 5. 次の手順

1. 試聴ページで聴き比べ、各音の採用候補を Issue #211 にコメントする。
2. 転がる音（roll）は候補がない。別の配布元を探すか、現行の合成音を残すかを決める。
3. 採用した音を必要な長さに切り出す場合の例：`ffmpeg -i 元.mp3 -ss 0.00 -t 0.50 -af afade=t=out:st=0.45:d=0.05 -ac 1 -b:a 96k 出力.mp3`
