// Issue #211 フェーズ1：試聴ページに並べる音の種類と候補。台帳（LEDGER.md）と同じ内容。
// 候補はすべて配布元ページへのリンクのみで、音声ファイルは同梱していない（配布元の規約で二次配布・直リンクが禁止のため）。

const POCKET = {
  source: 'ポケットサウンド',
  license: '無料・商用可・クレジット表記必須。音素材そのものの二次配布・音素材への直リンクは禁止',
};

const pocket = (title, id, original) => ({ ...POCKET, title, url: `https://pocket-se.info/archives/${id}/`, original });

// eslint-disable-next-line no-unused-vars
const SFX = [
  {
    title: '1. 投擲の振り音（風切り）',
    scene: 'バトン・クッブを投げた瞬間（KubbWorld の throw → swish）',
    current: 'swish',
    candidates: [pocket('剣で一閃', 1739, 'sword3.mp3')],
  },
  {
    title: '2. 木の打撃音（バトン／クッブ／キングの衝突）',
    scene: '動いている物どうしがぶつかったとき（KubbWorld の soundContact → knock）',
    current: 'knock',
    candidates: [pocket('打撃音「バシッ」', 2377, 'dageki.mp3')],
  },
  {
    title: '3. クッブが倒れる・地面に落ちる音',
    scene: '投擲中に駒が倒れて地面に伏したとき、傾いたクッブを倒すとき（hearThuds・topple → fall）',
    current: 'fall',
    candidates: [],
  },
  {
    title: '4. すっぽ抜けの音（驚き）',
    scene: 'バトンが手からすっぽ抜けたとき（issue #195）。現行は無音で、「！」マークの表示のみ',
    current: null,
    candidates: [pocket('目を回す（スタン）', 2170, 'mewomawasu.mp3')],
  },
  {
    title: '5a. ターン合図（自ターン）',
    scene: 'プレイヤーのターン開始時（useGameAudio → turn）',
    current: 'turn',
    candidates: [
      pocket('日常アニメ的な場面転換＃２（軽め）', 1857, 'animetenkan2.mp3'),
      pocket('日常アニメ的な場面転換', 1826, 'animetenkan.mp3'),
    ],
  },
  {
    title: '5b. ターン合図（相手ターン）',
    scene: 'CPU のターン開始時（useGameAudio → cpuTurn）',
    current: 'cpuTurn',
    candidates: [
      pocket('海外ドラマ風場面転換', 1963, 'dramatenkan.mp3'),
      pocket('海外ドラマ風場面転換＃２', 1964, 'dramatenkan2.mp3'),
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
    ],
  },
  {
    title: '6b. 敗北ジングル',
    scene: '試合に負けたとき（useGameAudio → lose）',
    current: 'lose',
    candidates: [pocket('不安な気持ち', 1892, 'fuanna.mp3')],
  },
  {
    title: '7a. 着地音',
    scene: '投げた物が芝に落ちたとき（soundContact → land）',
    current: 'land',
    candidates: [],
  },
  {
    title: '7b. 転がる音',
    scene: '投げたクッブが着地後に転がるとき（soundContact → roll）',
    current: 'roll',
    candidates: [],
  },
  {
    title: '7c. 拍手',
    scene: '観客が好プレーに拍手するとき（useGameAudio → applause）',
    current: 'applause',
    candidates: [],
  },
  {
    title: '7d. ボタンのタップ音',
    scene: 'ゲーム内のボタンを押したとき（TapPressable → tap）',
    current: 'tap',
    candidates: [],
  },
];
