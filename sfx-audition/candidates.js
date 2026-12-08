// Issue #211 フェーズ1：試聴ページに並べる音の種類と候補。台帳（LEDGER.md）と同じ内容。
// ポケットサウンドの候補は配布元ページへのリンクのみで、音声ファイルは同梱していない（配布元の規約で二次配布・直リンクが禁止のため）。
// OtoLogic の候補は CC BY 4.0 で再配布できるため、audio/otologic/ に同梱し、このページで再生する。

const POCKET = {
  source: 'ポケットサウンド',
  license: '無料・商用可・クレジット表記必須。音素材そのものの二次配布・音素材への直リンクは禁止',
};

const pocket = (title, id, original) => ({ ...POCKET, title, url: `https://pocket-se.info/archives/${id}/`, original });

const OTOLOGIC = {
  source: 'OtoLogic',
  license: 'CC BY 4.0',
};

const otologic = (file, original, page) => ({
  ...OTOLOGIC,
  title: original.replace(/\.mp3$/, ''),
  file: `audio/otologic/${file}`,
  original,
  url: `https://otologic.jp/free/${page}.html`,
});

const TURN_CHIMES = [
  otologic('turn-chime02-dry.mp3', 'Electronic_Chime02-7(Preset1-Dry).mp3', 'se/electronic-chime01'),
  otologic('turn-chime03-dry.mp3', 'Electronic_Chime03-13(Preset1-Dry).mp3', 'se/electronic-chime01'),
];

// eslint-disable-next-line no-unused-vars
const SFX = [
  {
    title: '1. 投擲の振り音（風切り）',
    scene: 'バトン・クッブを投げた瞬間（KubbWorld の throw → swish）',
    current: 'swish',
    candidates: [
      pocket('剣で一閃', 1739, 'sword3.mp3'),
      otologic('swish-swish01.mp3', 'Motion-Swish01-01.mp3', 'se/motion-swish01'),
      otologic('swish-swish03.mp3', 'Motion-Swish03-1.mp3', 'se/motion-swish01'),
    ],
  },
  {
    title: '2. 木の打撃音（バトン／クッブ／キングの衝突）',
    scene: '動いている物どうしがぶつかったとき（KubbWorld の soundContact → knock）',
    current: 'knock',
    candidates: [
      pocket('打撃音「バシッ」', 2377, 'dageki.mp3'),
      otologic('knock-punch08-high.mp3', 'Hit-Punch08-1(High).mp3', 'se/hit01'),
      otologic('knock-punch08-low.mp3', 'Hit-Punch08-2(Low).mp3', 'se/hit01'),
      otologic('knock-punch03-dry.mp3', 'Hit-Punch03-1(Dry).mp3', 'se/hit01'),
    ],
  },
  {
    title: '3. クッブが倒れる・地面に落ちる音',
    scene: '投擲中に駒が倒れて地面に伏したとき、傾いたクッブを倒すとき（hearThuds・topple → fall）',
    current: 'fall',
    candidates: [
      otologic('fall-fall06-short.mp3', 'Motion-Fall06-4(Short).mp3', 'se/motion-fall01'),
      otologic('fall-fall04-short.mp3', 'Motion-Fall04-4(Short).mp3', 'se/motion-fall01'),
    ],
  },
  {
    title: '4. すっぽ抜けの音（驚き）',
    scene: 'バトンが手からすっぽ抜けたとき（issue #195）。現行は無音で、「！」マークの表示のみ',
    current: null,
    candidates: [
      pocket('目を回す（スタン）', 2170, 'mewomawasu.mp3'),
      otologic('slip-negative15.mp3', 'Onoma-Negative15-1(Timbre1).mp3', 'se/negative01'),
      otologic('slip-negative03-short.mp3', 'Onoma-Negative03-3(Short).mp3', 'se/negative01'),
    ],
  },
  {
    title: '5a. ターン合図（自ターン）',
    scene: 'プレイヤーのターン開始時（useGameAudio → turn）',
    current: 'turn',
    candidates: [
      pocket('日常アニメ的な場面転換＃２（軽め）', 1857, 'animetenkan2.mp3'),
      pocket('日常アニメ的な場面転換', 1826, 'animetenkan.mp3'),
      ...TURN_CHIMES,
    ],
  },
  {
    title: '5b. ターン合図（相手ターン）',
    scene: 'CPU のターン開始時（useGameAudio → cpuTurn）',
    current: 'cpuTurn',
    candidates: [
      pocket('海外ドラマ風場面転換', 1963, 'dramatenkan.mp3'),
      pocket('海外ドラマ風場面転換＃２', 1964, 'dramatenkan2.mp3'),
      ...TURN_CHIMES,
    ],
  },
  {
    title: '6a. 勝利ジングル',
    scene: '試合に勝ったとき（useGameAudio → win）',
    current: 'win',
    candidates: [
      pocket('きらびやかなベルジングル', 1885, 'kirabiyaka.mp3'),
      pocket('軽やかなフルートジングル', 1831, 'karojin.mp3'),
      pocket('オルゴールのタイトルコール', 1926, 'titlecallorgl.mp3'),
      otologic('win-gb-fighting.mp3', 'GB-Fighting-A06-3(Win).mp3', 'bgm/game-fighting-gb01'),
      otologic('win-yattaze.mp3', 'yattaze!1.mp3', 'jing/short1'),
    ],
  },
  {
    title: '6b. 敗北ジングル',
    scene: '試合に負けたとき（useGameAudio → lose）',
    current: 'lose',
    candidates: [
      pocket('不安な気持ち', 1892, 'fuanna.mp3'),
      otologic('lose-gb-fighting.mp3', 'GB-Fighting-A06-4(Lose).mp3', 'bgm/game-fighting-gb01'),
    ],
  },
  {
    title: '7a. 着地音',
    scene: '投げた物が芝に落ちたとき（soundContact → land）',
    current: 'land',
    candidates: [
      otologic('land-slam05-strong.mp3', 'Motion-Slam05-1(Strong).mp3', 'se/motion-slam01'),
      otologic('land-slam03-dry.mp3', 'Motion-Slam03-1(Dry).mp3', 'se/motion-slam01'),
    ],
  },
  {
    title: '7b. 転がる音',
    scene: '投げたクッブが着地後に転がるとき（soundContact → roll）',
    current: 'roll',
    note: '候補なし（OtoLogic に転がる音として使える素材がなかった。LEDGER.md 参照）',
    candidates: [],
  },
  {
    title: '7c. 拍手',
    scene: '観客が好プレーに拍手するとき（useGameAudio → applause）',
    current: 'applause',
    candidates: [
      otologic('applause-crowd02-short.mp3', 'Applause-Crowd02-3(Short).mp3', 'se/applause-cheer01'),
      otologic('applause-crowd01-short.mp3', 'Applause-Crowd01-3(Short).mp3', 'se/applause-cheer01'),
    ],
  },
  {
    title: '7d. ボタンのタップ音',
    scene: 'ゲーム内のボタンを押したとき（TapPressable → tap）',
    current: 'tap',
    candidates: [
      otologic('tap-mouse01.mp3', 'PC-Mouse01-1.mp3', 'se/pc-mouse01'),
      otologic('tap-mouse04.mp3', 'PC-Mouse04-01(L).mp3', 'se/pc-mouse01'),
    ],
  },
];
