import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {  ScrollView,  StyleSheet,  useWindowDimensions,  View,} from 'react-native';

import { getSettings, playEffect, setSettings } from './src/audio/sound';
import { useGameAudio, useSettings } from './src/audio/useGameAudio';
import { buzz, releaseBuzz, useHitBuzz } from './src/haptics/haptics';
import { FONTS, Text } from './src/components/AppText';
import { CharacterSelect } from './src/components/CharacterSelect';
import { HitEffect, hitEffectMs } from './src/components/HitEffect';
import { Lineup } from './src/components/Lineup';
import LoadingScreen from './src/components/LoadingScreen';
import { MatchRatings, ThrowerChip } from './src/components/MatchRatings';
import { AdvantageBar, BatonIcons, InkastIcons, KubbIcons, kubbsIn } from './src/components/HudIcons';
import { GroundAt, KubbScene, SceneView, Spectator, ThrowerOnScreen, ToScreen } from './src/components/KubbScene';
import { LessonCallouts } from './src/components/LessonCallouts';
import { OnlineLobby } from './src/components/OnlineLobby';
import { PitchControl } from './src/components/PitchControl';
import { ConfirmDialog } from './src/components/ConfirmDialog';
import { MatchSetup } from './src/components/MatchSetup';
import { SkipButton } from './src/components/SkipButton';
import { SkipSummary } from './src/components/SkipSummary';
import { PraiseEffect } from './src/components/PraiseEffect';
import { PlaceOnCourt } from './src/components/PlaceOnCourt';
import { PullAim, PullToThrow, StandDrag } from './src/components/PullToThrow';
import { GRAB_SLOP, grabSlop } from './src/components/stanceGrab';
import { PracticeGuide } from './src/components/PracticeGuide';
import { FirstThrowGuide, firstThrowGuideShown } from './src/components/FirstThrowGuide';
import { ResultRepresentatives } from './src/components/ResultRepresentatives';
import { ResultStats } from './src/components/ResultStats';
import { ResultStamp } from './src/components/ResultStamp';
import { RoundButton } from './src/components/RoundButton';import { HUD_CORNER_GAP, hudLayout } from './src/components/hudLayout';
import { SettingsPanel } from './src/components/SettingsPanel';
import { StageSelect } from './src/components/StageSelect';
import { loadCharacterPictures } from './src/components/characterPictures';
import { loadStagePictures } from './src/components/stagePictures';
import { Pressable } from './src/components/TapPressable';
import { TitleMenu } from './src/components/TitleMenu';
import { MatchHistory } from './src/components/MatchHistory';
import { CrownIcon } from './src/components/GameIcons';
import { CoinToss } from './src/components/CoinToss';
import { CoinSide, coinSideOf, firstTeamOf, tossCoin } from './src/game/coinToss';
import { MatchKind, MatchRecord, addRecord, makeRecord, parseHistory, serializeHistory } from './src/game/matchHistory';
import { readHistory, writeHistory } from './src/game/historyFile';
import { THROW_KIND_BANNER_HEIGHT, ThrowKindBanner } from './src/components/ThrowKindBanner';
import { TurnBanner } from './src/components/TurnBanner';
import { TurnHeader } from './src/components/TurnHeader';
import { aimHint, cpuHint } from './src/components/aimHint';
import { leaveMatch, menuLeavesMatch, menuScreen } from './src/game/menu';
import { resultReason } from './src/game/resultReason';
import { loadModels } from './src/components/thrower/loadModels';
import { kubbsToFell, leader } from './src/game/advantage';
import { applauds } from './src/game/applause';
import { CHARACTERS, CHARACTER_IDS, SQUAD_SIZE, Squad } from './src/game/characters';
import {
  Aim,
  INITIAL_AIM,
  PLAYER_BASELINE_Z,
  PLAYER_SPREAD,
  TARGET_BASELINE_SPOTS,
  THROW,
  scatter,
} from './src/game/court';
import { MemberRef, RatingsCard, cardMember, toggleThrowerCard } from './src/game/formation';
import { Match } from './src/game/Match';
import { Spot, Team, newMatch, other, turnsLeft } from './src/game/rules';
import { chooseWatchers } from './src/game/spectators';
import { DEFAULT_STAGE, GROUNDS, STAGES, StageId, randomStage } from './src/game/stages';
import { quickPlaySquads } from './src/game/quickPlay';
import { INTRO_MOVE_MS, LESSONS, NEXT_MS, RETRY_MS, anchorPoint, progress as judge, practiceMatch, throwSpreads } from './src/game/tutorial';
import { kingCue, turnStart } from './src/game/turnStart';
import { OnlineGame } from './src/online/OnlineGame';
import { openingOf, squadsOf } from './src/online/play';
import { Room, Seat } from './src/online/room';
import { RoomCode } from './src/online/roomCode';
import { OnlineResult } from './src/components/OnlineResult';
import { useCpuPlayer } from './src/hooks/useCpuPlayer';
import type { CpuTurnSummary, SkipSnapshot } from './src/game/skipSummary';
import { useOnlineMatch } from './src/hooks/useOnlineMatch';
import { AwayIcon, SyncIcon, online as loadOnline } from './src/components/OnlineParts';

/** No dotted guides: one empty list, so the scene sees no change from one render to the next. */
const NO_COLUMNS: readonly Spot[] = [];

const TEAM_COLOR: Record<Team, string> = { 0: '#e0662f', 1: '#2f7fe0' };

/** The part of the aim the player sets before pulling back to throw. */
interface Setup {
  /** Where the thrower stands along the line, m. */
  x: number;
  pitch: number;
}
/** Extra pixels around the thrower that still grab them. */

/**
 * cpu: the player against the computer, the coin deciding who throws first each match. online: two
 * devices in a room (issue #283), each playing its own team; the squads and the stage come from the room.
 */
type Mode = 'cpu' | 'online';

/** A match left for the title menu to go back to (issue #332): what it was played with; the match itself is `game`. */
interface Kept {
  mode: Exclude<Mode, 'online'>;
  stage: StageId;
  cast: Record<Team, Squad>;
  picked: Record<Team, Squad>;
  watchers: ReturnType<typeof chooseWatchers>;
}
const CPU_TEAM: Team = 1;
/** The team the player picks for; the computer's is picked for it. Online, each picks in the room. */
const PLAYER_TEAM: Team = 0;

interface Labels {
  team: Record<Team, string>;
  /** Each team's half. */
  half: Record<Team, string>;
}
/**
 * The guided practice's onlookers, for looks only: the practice match plays everyone with the standard ratings, and
 * whoever throws is always パパ (see `thrower` below), so the character never changes between throws or lessons.
 */
const PRACTICE_SQUAD: Squad = CHARACTER_IDS.slice(0, SQUAD_SIZE);
const PRACTICE_TEAMS: Record<Team, Squad> = { 0: PRACTICE_SQUAD, 1: PRACTICE_SQUAD };

const squadStats = (squad: Squad) => squad.map((id) => CHARACTERS[id].stats);

/** 「ルールを学ぶ」 under way: a match of its own on a practice field, set up for lesson `step`. */
interface Practice {
  match: Match;
  step: number;
}

/** The coin toss opening a match, as it is depicted: the side drawn, and who each side is. */
interface Coin {
  side: CoinSide;
  headsLabel: string;
  tailsLabel: string;
  headsColor: string;
  tailsColor: string;
  winnerLabel: string;
}

const LABELS: Record<Mode, Labels> = {
  cpu: { team: { 0: 'あなた', 1: 'CPU' }, half: { 0: '自陣', 1: 'CPU陣' } },
  online: { team: { 0: 'あなた', 1: '相手' }, half: { 0: '自陣', 1: '相手陣' } },
};

/** Online, this device's team is あなた whichever it is. */
function onlineLabels(mine: Team): Labels {
  const other: Team = mine === 0 ? 1 : 0;
  return {
    team: { [mine]: 'あなた', [other]: '相手' } as Record<Team, string>,
    half: { [mine]: '自陣', [other]: '相手陣' } as Record<Team, string>,
  };
}

/** How long the first screen waits for the models and pictures before opening anyway (issue #355). */
const ASSET_WAIT_MS = 5000;

export default function App() {
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setAssetsLoaded(true);
    };
    // Issue #355: on a device the asset reads under loadModels can neither resolve nor reject, and the app then
    // never starts, stuck on the splash screen. The wait is capped, and a failure opens the menu too: a model
    // that is not in is built in code, and one that arrives late is drawn from then on.
    void Promise.all([loadModels(), loadStagePictures(), loadCharacterPictures()]).then(finish, finish);
    const timer = setTimeout(() => {
      finish();
      setWaited(true);
    }, ASSET_WAIT_MS);
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, []);
  // Hold the first frame until the typeface is in, so no screen flashes in the system font. If it fails to load, the
  // game still runs in the system font. Likewise the Blender-made models (issue #197): one that fails is built in code.
  // And the stage pictures (issue #229), so the stage select draws them as it opens. The font wait is capped by the
  // same timer, so no part of the start can hold the splash screen for good (issue #355).
  const ready = assetsLoaded && (fontsLoaded || fontError || waited);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  // Named, so a startup failure on a device says whether it happened while the models loaded or after (issue #361).
  if (!ready) return <LoadingScreen step="モデル" />;
  return (
    <SafeAreaProvider>
      <Game />
    </SafeAreaProvider>
  );
}

function Game() {
  const windowSize = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const hudBox = hudLayout(windowSize.width, windowSize.height, insets);
  // オーバーレイ（メニュー・設定・結果等）はセーフエリアの内側に収める（#365）。
  const layerPad = {
    paddingTop: insets.top + 12,
    paddingBottom: insets.bottom + 12,
    paddingLeft: insets.left + 12,
    paddingRight: insets.right + 12,
  };
  const [game] = useState(() => new Match());
  /** The guided practice, opened by the 「？」 button before a match; null while it is closed. */
  const [practice, setPractice] = useState<Practice | null>(null);
  /**
   * A lesson's opening close-ups under way: which shot is showing, or -1 on the way back to the throwing
   * place. Null while the lesson is played. A tap skips to the way back; a retry never replays them.
   */
  const [intro, setIntro] = useState<{ step: number; shot: number } | null>(null);
  /** What is on screen and played: the practice while it is open, else the game, which waits under it. */
  const match = practice?.match ?? game;
  // Re-render whenever the match changes; the match itself is the state.
  const version = useSyncExternalStore(match.subscribe, () => match.version);
  const settings = useSettings();
  const { world, rules, phase } = match;
  /** The mode of the match being set up or played; null before the first one is chosen. */
  const [mode, setMode] = useState<Mode | null>(null);
  /**
   * Whether the menu is open over the match. The ☰ button opens it and leaves the match as it is, paused, so
   * ゲーム再開 can pick it up again; メニューに戻る throws it away for the title menu (issues #116, #126).
   */
  const [menuOpen, setMenuOpen] = useState(true);
  /**
   * The room the online lobby enters as it opens (issue #283): the room of a match handed back to its team select (a
   * rematch) or to be entered again. Rooms are joined by their code only (issue #345): the page's address plays no part.
   */
  const [roomToOpen, setRoomToOpen] = useState<RoomCode | null>(null);
  /** Whether the online lobby is over the title menu (issue #283). */
  const [online, setOnline] = useState(false);
  /** Whether the settings opened by the ⚙ button are over everything else (issue #126). */
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** The last matches kept between launches, newest first; 戦績 on the title menu shows them. */
  const [history, setHistory] = useState<MatchRecord[]>(() => parseHistory(readHistory()));
  const [historyOpen, setHistoryOpen] = useState(false);
  /** The way the match under way was started, for its record; set as each match starts. */
  const [matchKind, setMatchKind] = useState<MatchKind>('cpu');
  /**
   * The match-setup sheet over the title menu (ランダム対戦: the turn count) or the lineup (CPU対戦: the
   * computer's strength and the turn count), shown as the match starts; null while it is closed.
   */
  const [setupSheet, setSetupSheet] = useState<'random' | 'cpu' | null>(null);
  /** A new game asked for while a match is kept for ▶, waiting on the discard confirmation; null otherwise. */
  const [pendingNewGame, setPendingNewGame] = useState<'random' | 'cpu' | 'online' | null>(null);
  /** The coin toss being depicted as a match opens; play waits behind it. Null once it has landed. */
  const [coin, setCoin] = useState<Coin | null>(null);
  /** ⏭ pressed, waiting on its confirmation while the game stands still; the CPU turn it would skip. */
  const [skipConfirm, setSkipConfirm] = useState<string | null>(null);
  /** What the skipped CPU turn did, shown until tapped away; null while there is nothing to sum up. */
  const [skipSummary, setSkipSummary] = useState<CpuTurnSummary | null>(null);
  const lesson = practice && LESSONS[practice.step];
  const progress = lesson && judge(lesson, match);
  /** The match stands still while the menu, the settings, or a confirmation/summary over it is up; the practice is never under them. */
  const paused =
    practice === null && (menuOpen || settingsOpen || skipConfirm !== null || skipSummary !== null || coin !== null);
  /** Kept between matches; the match is played on it. Picking one leaves the backdrop as it is (issue #186). */
  const [stage, setStage] = useState<StageId>(DEFAULT_STAGE);
  const [stageChosen, setStageChosen] = useState(false);
  /**
   * The scenery behind the title menu and the screens that set a match up, drawn at random (issue #180): drawn
   * again at start-up and each time a match ends or is abandoned for the title menu. Scenery only: the match is
   * played on `stage`, whichever stage is picked (issue #186).
   */
  const [backdrop, setBackdrop] = useState(randomStage);
  /** Each team's members in throwing order; null while they are being chosen. Kept for もう一試合. */
  const [cast, setCast] = useState<Record<Team, Squad> | null>(null);
  /** The squads last picked, kept so going back from the lineup picks again from them. */
  const [picked, setPicked] = useState<Record<Team, Squad> | null>(null);
  /** Whether the picked squads are on the lineup screen, waiting for 試合開始. */
  const [reviewing, setReviewing] = useState(false);
  /** Counts the matches started, so the first turn of each is signalled anew (issue #190). */
  const [matchNo, setMatchNo] = useState(0);
  /** Which few of the team not throwing watch, and where they stand: drawn anew for each match (issue #113). */
  const [watchers, setWatchers] = useState(() => chooseWatchers(SQUAD_SIZE));
  /**
   * A match left for the title menu while still going (issue #332): `game` is kept as it stood, and this is what it was
   * played with, to pick it up again with ▶. Any new game started throws it away. Null when there is none.
   */
  const [kept, setKept] = useState<Kept | null>(null);
  /** The online match being played, with the room it is played in; null outside one. */
  const [onlineGame, setOnlineGame] = useState<OnlineGame | null>(null);
  const onlineView = useOnlineMatch(practice ? null : onlineGame);
  const onlineOn = practice === null && mode === 'online' && onlineGame !== null;
  /** Online, the team this device plays; the other one is the other device's. */
  const mine = onlineOn ? onlineGame.team : null;
  /** Online, the other device has the move: nothing here takes input, and its throws are shown as they come. */
  const othersMove = onlineOn && !onlineGame.myTurn;
  const label = mine !== null ? onlineLabels(mine) : LABELS[mode ?? 'cpu'];
  /** Both asked for a rematch: the room is back in team select, and so is this device (issue #283, stage 4). */
  const rematchCode = onlineOn && onlineGame.room.status === 'teamSelect' ? onlineGame.room.code : null;
  const toRematch = useEffectEvent((code: RoomCode) => reenter(code));
  useEffect(() => {
    if (rematchCode) toRematch(rematchCode);
  }, [rematchCode]);
  const cpuTurn = practice === null && mode === 'cpu' && rules.turn === CPU_TEAM;
  /**
   * Issue #330: the CPU turn the player skipped with ⏩, by match and turn, so the skip ends with that turn: the next
   * CPU turn is watched again until skipped in its turn.
   */
  const [skipped, setSkipped] = useState<string | null>(null);
  const cpuTurnKey = cpuTurn && cast !== null && phase !== 'over' ? `${matchNo}:${rules.turnNumber}` : null;
  // The settings can skip every CPU turn by themselves — that setting is the player's standing
  // permission, so no confirmation is asked; ⏭ skips the one under way, after asking (below).
  const skipping = cpuTurnKey !== null && (skipped === cpuTurnKey || settings.cpuAutoSkip);
  // A skipped turn, by ⏭ confirmed or by the auto-skip setting, is summed up for the player, from
  // the turn's start, so throws watched before ⏭ count in it too.
  const cpuTurnStart = useRef<{ key: string; at: SkipSnapshot } | null>(null);
  if (cpuTurnKey !== null && cpuTurnStart.current?.key !== cpuTurnKey) {
    cpuTurnStart.current = { key: cpuTurnKey, at: { rules, stats: game.stats, phase } };
  }
  const onCpuSkipped = useCallback((summary: CpuTurnSummary) => setSkipSummary(summary), []);
  const skipFrom = useCallback(
    () => (cpuTurnKey !== null && cpuTurnStart.current?.key === cpuTurnKey ? cpuTurnStart.current.at : null),
    [cpuTurnKey],
  );
  const cpuPreview = useCpuPlayer(
    game,
    mode === 'cpu' && cast && !paused && !practice ? CPU_TEAM : null,
    skipping,
    settings.cpuDifficulty,
    onCpuSkipped,
    skipFrom,
  );
  /** Each team's members as thrown on screen: the practice's own, or the game's once chosen. */
  const teams = practice ? PRACTICE_TEAMS : cast;
  const [setup, setSetup] = useState<Setup>({ x: INITIAL_AIM.x, pitch: INITIAL_AIM.pitch });
  /** Whether the pitch fan is out; no throw can be made while it is. */
  const [pitchOpen, setPitchOpen] = useState(false);
  /** Whether the thrower is being dragged along the line. */
  const [standing, setStanding] = useState(false);
  // Updated on every pointer move; a ref, so pulling does not re-render the app or the 3D scene.
  const pull = useRef<PullAim | null>(null);
  /** A press to pull is under way, from the moment it lands (issue #234); a ref, read by the scene every frame. */
  const gripping = useRef(false);
  /**
   * The spot picked for a penalty kubb (an inkast kubb that went out twice), and whether the pick was not
   * allowed (outside the half, or too near the king or a stake) and moved to the nearest allowed spot;
   * null until the court is tapped.
   */
  const [placement, setPlacement] = useState<{ at: Spot; clamped: boolean } | null>(null);

  /**
   * A match, or the practice, is on screen: what is drawn over the court belongs to it. A match kept for ▶ (issue #332)
   * stays as it was under the title menu, settled or between turns, and none of it may show there (issue #341).
   */
  const matchShown = teams !== null;
  /** The match on screen takes input: its buttons are shown, and only then (issue #341). */
  const controlsShown = matchShown && !paused;
  const canThrow =
    teams !== null && !paused && intro === null && phase === 'aiming' && !cpuTurn && !othersMove && (progress === null || progress.kind === 'playing');
  /** A match was started and has not been won yet: the menu offers to go back to it. */
  const resumable = mode !== null && cast !== null && phase !== 'over';
  const canPull = canThrow && !pitchOpen;
  /**
   * A baton came to rest and more are left: pulling again picks the next one up and goes straight into its throw,
   * without the 「次の投擲へ」 tap first (issue #234). The button stays for anyone who would rather tap.
   */
  const canPullNext =
    teams !== null && !paused && intro === null && phase === 'settled' && !cpuTurn && !othersMove && (progress === null || progress.kind === 'playing');
  const pullShown = canPull || canPullNext;
  // Taken away mid-pull (the menu opened over it), the pull ends with it.
  useEffect(() => {
    if (!pullShown) gripping.current = false;
  }, [pullShown]);
  const inkast = match.throwing === 'inkast';
  /** The defending team places a penalty kubb (issue #114): against the computer, it places the player's. */
  const placer = match.placer;
  const cpuPlaces = practice === null && mode === 'cpu' && placer === CPU_TEAM;
  const canPlace =
    teams !== null && !paused && phase === 'placing' && !cpuPlaces && !othersMove && (progress === null || progress.kind === 'playing');
  // A pick belongs to the kubb being placed: drop it once that kubb is down.
  if (phase !== 'placing' && placement !== null) setPlacement(null);

  // The game's throwers throw with their own ratings; the practice's match never gets any, so plays standard.
  useEffect(() => game.setTeams(cast && { 0: squadStats(cast[0]), 1: squadStats(cast[1]) }), [game, cast]);

  // The computer, or the other device, moves the thrower while it aims; put them back where the player left them.
  useEffect(() => {
    if (!cpuTurn && !othersMove) world.standAt(setup.x);
  }, [world, setup.x, cpuTurn, othersMove]);

  // The fan left open closes with the throw, so it does not block the next one.
  const [prevCanThrow, setPrevCanThrow] = useState(canThrow);
  if (canThrow !== prevCanThrow) {
    setPrevCanThrow(canThrow);
    if (!canThrow) setPitchOpen(false);
  }

  // The 3D scene reads the view every frame; this ref hands it the latest state without re-rendering it.
  const placing = phase === 'placing' ? { at: placement?.at ?? null } : null;
  // What the side to throw must fell next glows red (issue #199); worked out once per change, not every frame.
  const targets = match.targets;
  // A lesson throws with its own share of the spread (issue #241), so aiming there is precise, but
  // its preview band stays at the full spread a match draws; a match previews and throws alike.
  const spreadsFor = useCallback(
    (aim: Aim) => throwSpreads(lesson || null, match.throwSpread(aim, PLAYER_SPREAD)),
    [match, lesson],
  );
  /** The close-up on screen now, for the scene's camera; null while playing or on the way back. */
  const introShot =
    intro && intro.shot >= 0 && lesson && practice?.step === intro.step ? (lesson.shots[intro.shot] ?? null) : null;
  const live = useRef({ setup, canThrow, cpuPreview, standing, inkast, paused, placing, targets, spreadsFor, match, introShot });
  useLayoutEffect(() => {
    live.current = { setup, canThrow, cpuPreview, standing, inkast, paused, placing, targets, spreadsFor, match, introShot };
  });
  // Nothing is previewed until a pull starts; the arc appears once a pull chooses a power and
  // direction, and the camera narrows onto it. The arc is what the player aims for: batons stray
  // from it by up to PLAYER_SPREAD as the thrower's ratings change it, so their arc is drawn as the
  // band and area that spread covers. A kubb thrown in goes exactly where aimed. The CPU's throws are
  // shown the same way: a baton's meant arc with its band and area, an inkast kubb's exact arc. Whether a
  // baton slips from the hand (issue #195) is only decided as it is let go, so no preview shows it.
  const view = useCallback((): SceneView => {
    const { match, setup, canThrow, cpuPreview, standing, inkast, paused, placing, targets, spreadsFor, introShot } = live.current;
    const { slipped } = match;
    const at = introShot ? anchorPoint(match.world, introShot.at) : null;
    const still = {
      zoom: false,
      dragging: false,
      paused,
      placing,
      slipped,
      targets,
      intro: introShot && at ? { at, dist: introShot.dist, warn: introShot.warn ?? false } : null,
    };
    if (cpuPreview) return { ...still, preview: cpuPreview, gripping: true };
    if (!canThrow) return { ...still, preview: null, gripping: false };
    const held = gripping.current;
    if (pull.current === null) return { ...still, preview: null, gripping: held, dragging: standing };
    const aim = { ...setup, ...pull.current };
    const spread = inkast ? null : spreadsFor(aim).preview;
    return { ...still, preview: { aim, spread }, gripping: held, zoom: true };
  }, []);

  // The scene writes where the thrower is on screen every frame; a press inside that box drags them.
  const throwerOnScreen = useRef<ThrowerOnScreen | null>(null);
  const groundAt = useRef<GroundAt | null>(null);
  const toScreen = useRef<ToScreen | null>(null);
  /** A tap or drag on the court while placing: the spot under it, moved to the nearest spot the rules allow. */
  const pickSpot = (x: number, y: number) => {
    const spot = groundAt.current?.(x, y);
    if (spot) setPlacement(match.penaltySpot(spot));
  };
  const grabThrower = (x: number, y: number): StandDrag | null => {
    const box = throwerOnScreen.current;
    const slop = grabSlop(setup.x, THROW.maxStandX);
    if (
      !box ||
      x < box.left - slop.left ||
      x > box.right + slop.right ||
      y < box.top - GRAB_SLOP ||
      y > box.bottom + GRAB_SLOP
    ) {
      return null;
    }
    const from = setup.x;
    const { metresPerPixel } = box;
    setStanding(true);
    return {
      move: (dx) => {
        const x = Math.min(THROW.maxStandX, Math.max(-THROW.maxStandX, from + dx * metresPerPixel));
        // Move the thrower now, so the scene draws them there on its next frame; the state only
        // feeds the label and the throw, and would reach the world a render later.
        world.standAt(x);
        setSetup((s) => ({ ...s, x }));
      },
      end: () => setStanding(false),
    };
  };

  const grip = (held: boolean) => {
    gripping.current = held;
    if (held && match.phase === 'settled') match.nextThrow();
  };
  const throwWith = (aim: PullAim) => {
    const meant = { ...setup, ...aim };
    const thrown = inkast ? meant : scatter(meant, spreadsFor(meant).scatter);
    releaseBuzz(inkast);
    // One baton thrown — in a match or the practice — and the pull guide has done its work for good.
    if (!inkast && !getSettings().throwGuideDone) setSettings({ ...getSettings(), throwGuideDone: true });
    if (onlineOn) onlineGame.throw(thrown);
    else match.throw(thrown);
  };
  const placeAt = (at: Spot) => (onlineOn ? onlineGame.place(at) : match.place(at));

  /**
   * Both players are ready in an online room (issue #283): the match starts here as it does on the other device, on
   * the stage and with the pebbles the room draws, the squads as the room has them, from the room's board if it has
   * one (a reload).
   */
  const playOnline = (room: Room, seat: Seat) => {
    const squads = squadsOf(room);
    if (!squads) return;
    setRoomToOpen(null);
    void loadOnline().then(({ moveChannel }) => {
      const { stage: onStage, pebbles } = openingOf(room);
      pickStage(onStage);
      // フレンド対戦 keeps the standard 10 turns on both devices: no host choice is synced through
      // the room yet, so neither side can start a match the other does not agree on.
      game.load({ rules: newMatch(), moved: {}, off: [] }, pebbles);
      setKept(null);
      setOnlineGame(new OnlineGame(game, seat, room, moveChannel(room.code, seat)));
      setMatchKind('online');
      setMode('online');
      setStageChosen(true);
      setPicked(squads);
      setReviewing(false);
      setMatchNo((n) => n + 1);
      setWatchers(chooseWatchers(SQUAD_SIZE));
      setCast(squads);
      setMenuOpen(false);
      // A match just starting (no move settled yet) opens with the coin the room drew: 表 is the
      // room's maker, 裏 the joiner, on both devices alike. Rejoining one under way shows no toss.
      if (room.board === null && room.lastMoveSeq === room.since) {
        const side = coinSideOf(room.first === 'host' ? 0 : 1);
        const maker = seat === 'host' ? '部屋を作った人（あなた）' : '部屋を作った人（相手）';
        const joiner = seat === 'guest' ? '入った人（あなた）' : '入った人（相手）';
        setCoin({
          side,
          headsLabel: maker,
          tailsLabel: joiner,
          headsColor: TEAM_COLOR[room.first === 'host' ? 0 : 1],
          tailsColor: TEAM_COLOR[room.first === 'guest' ? 0 : 1],
          winnerLabel: room.first === seat ? 'あなた' : '相手',
        });
      }
    });
  };

  /**
   * Sets the practice field up for lesson `step`, on the stage behind the title menu it was opened
   * from, so the scenery does not change under the player as the practice starts.
   */
  const practise = (step: number, showIntro = true) => {
    const on = practice?.match ?? practiceMatch();
    on.world.setGround(GROUNDS[STAGES[backdrop].ground]);
    on.load(LESSONS[step].position());
    setPractice({ match: on, step });
    setIntro(showIntro && LESSONS[step].shots.length > 0 ? { step, shot: 0 } : null);
  };
  /** A tap during the close-ups: on to the next explanation, or back to the throwing place after the last. */
  const advanceIntro = () =>
    setIntro((cur) => {
      if (!cur || cur.shot < 0) return cur;
      const shots = LESSONS[cur.step]?.shots ?? [];
      return cur.shot + 1 < shots.length ? { ...cur, shot: cur.shot + 1 } : { ...cur, shot: -1 };
    });
  const nextLesson = () => {
    if (practice && practice.step + 1 < LESSONS.length) practise(practice.step + 1);
    else setPractice(null);
  };
  // Nothing in the practice waits on a card (issue #241): a failed lesson starts over by itself once its note is
  // read, and a cleared one is cheered and goes on to the next, unless it was the last.
  const outcome = practice && progress ? progress.kind : null;
  const lastLesson = practice !== null && practice.step + 1 >= LESSONS.length;
  const retryLesson = useEffectEvent(() => practice && practise(practice.step, false));
  const goOn = useEffectEvent(() => nextLesson());
  useEffect(() => {
    if (outcome === 'failed') {
      const timer = setTimeout(retryLesson, RETRY_MS);
      return () => clearTimeout(timer);
    }
    if (outcome !== 'cleared') return;
    playEffect(lastLesson ? 'win' : 'applause');
    if (lastLesson) return;
    const timer = setTimeout(goOn, NEXT_MS);
    return () => clearTimeout(timer);
  }, [outcome, lastLesson, practice?.step]);

  // The close-ups wait for a tap: each explanation stays until it is read and tapped on, so none is
  // missed. Only the way back to the throwing place runs itself, where the hand takes over. The name
  // lands with a light knock and buzz.
  useEffect(() => {
    if (!intro) return;
    if (intro.shot >= 0) {
      playEffect('tap', 0.5);
      buzz({ kind: 'impact', style: 'light' });
      return;
    }
    const timer = setTimeout(() => {
      setIntro((cur) => (cur && cur.step === intro.step && cur.shot < 0 ? null : cur));
    }, INTRO_MOVE_MS);
    return () => clearTimeout(timer);
  }, [intro]);

  const choose = (next: Mode) => {
    // A new game: the match kept for ▶ goes (issue #332).
    setKept(null);
    game.restart();
    setMode(next);
    setStageChosen(false);
    setCast(null);
    setPicked(null);
    setReviewing(false);
    setMenuOpen(false);
  };
  /** Shows both teams before the match; もう一試合 comes back here with the same squads. */
  const review = (squads: Record<Team, Squad>) => {
    setPicked(squads);
    setCast(null);
    setReviewing(true);
  };
  /**
   * 試合開始 on the lineup: the setup sheet first, where the computer's strength and the turn count are
   * chosen as the match starts (not in the settings); スタート there begins the match on those choices,
   * which are kept as the next match's starting choices.
   */
  const start = () => setSetupSheet('cpu');
  /** Opens a match against the computer: the coin is tossed for who throws first, then depicted. */
  const tossForCpuMatch = () => {
    const side = tossCoin();
    game.restart(Math.random, settings.turnLimit, firstTeamOf(side));
    setCoin({
      side,
      headsLabel: 'あなた',
      tailsLabel: 'CPU',
      headsColor: TEAM_COLOR[PLAYER_TEAM],
      tailsColor: TEAM_COLOR[CPU_TEAM],
      winnerLabel: side === 'heads' ? 'あなた' : 'CPU',
    });
  };
  const startCpuMatch = () => {
    setMatchKind('cpu');
    setSetupSheet(null);
    tossForCpuMatch();
    setMatchNo((n) => n + 1);
    setWatchers(chooseWatchers(SQUAD_SIZE));
    setCast(picked);
    setReviewing(false);
  };
  /**
   * ランダム対戦 (issue #236): into a match against the computer, both teams by おまかせ, on the stage behind the
   * title menu, so the scenery the player is looking at is where they play. The turn count is chosen on the
   * setup sheet as it starts (the computer's strength is not: that is CPU対戦's choice, and the last one
   * chosen there stands). もう一試合 then goes to the lineup as usual.
   */
  const quickPlay = () => setSetupSheet('random');
  const startRandomMatch = () => {
    const squads = quickPlaySquads();
    setMatchKind('random');
    setSetupSheet(null);
    choose('cpu');
    pickStage(backdrop);
    tossForCpuMatch();
    setStageChosen(true);
    setPicked(squads);
    setMatchNo((n) => n + 1);
    setWatchers(chooseWatchers(SQUAD_SIZE));
    setCast(squads);
  };
  /**
   * A new game from the title menu. While a match is kept for ▶, starting one throws it away, so that
   * is confirmed first and nothing starts until it is; with nothing kept, the game starts at once.
   * (What the kept match shows on the menu is issue #343's to decide; this only asks before discarding.)
   */
  const beginNewGame = (kind: 'random' | 'cpu' | 'online') => {
    if (kind === 'random') quickPlay();
    else if (kind === 'cpu') choose('cpu');
    else setOnline(true);
  };
  const requestNewGame = (kind: 'random' | 'cpu' | 'online') => {
    if (kept) setPendingNewGame(kind);
    else beginNewGame(kind);
  };
  const rematch = () => {
    game.restart();
    if (cast) review(cast);
  };
  /** ☰ and メニュー: a finished match is cleared (and an online room left) for the title menu, so nothing of it is left behind. */
  const toMenu = () => {
    if (menuLeavesMatch(phase, !practice && cast !== null)) abandon();
    else setMenuOpen(true);
  };
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  /** Throws the match away and goes back to the title menu, as it was before any mode was chosen. Online, leaves the room. */
  const abandon = () => {
    if (onlineGame) {
      const { room } = onlineGame;
      onlineGame.stop();
      void loadOnline()
        .then(({ leaveRoom }) => leaveRoom(room))
        .catch(() => undefined);
      setOnlineGame(null);
    }
    clearMatch();
  };
  /**
   * Puts the online match down and enters its room again through the lobby, which takes it from where the room is: its
   * team select after a rematch, or the match itself, as the room has it, after the room could not be read.
   */
  const reenter = (code: RoomCode) => {
    onlineGame?.stop();
    setOnlineGame(null);
    clearMatch();
    setRoomToOpen(code);
    setOnline(true);
  };
  /**
   * 「メニューに戻る」 over a match still going (issue #332): kept as it stands, out of sight, for ▶ on the title menu; online,
   * or over, it is thrown away as before.
   */
  const backToTitle = () => {
    if (mode === null || mode === 'online' || cast === null || leaveMatch(mode, phase) === 'leave') return abandon();
    setKept({ mode, stage, cast, picked: picked ?? cast, watchers });
    toTitle();
  };
  /** Picks the kept match up again where it was left, on its stage, with its squads and spectators. */
  const resume = () => {
    if (!kept) return;
    setKept(null);
    setMode(kept.mode);
    setStage(kept.stage);
    setStageChosen(true);
    setPicked(kept.picked);
    setReviewing(false);
    setWatchers(kept.watchers);
    setCast(kept.cast);
    setMenuOpen(false);
  };
  const clearMatch = () => {
    setKept(null);
    game.restart();
    toTitle();
  };
  /** The title menu, as before any mode was chosen; the match itself is left as it is. */
  const toTitle = () => {
    setBackdrop(randomStage());
    setMode(null);
    setStageChosen(false);
    setCast(null);
    setPicked(null);
    setReviewing(false);
    setMenuOpen(true);
    // Back to the title menu, not the online lobby (issue #307); `reenter` opens the lobby again after this.
    setRoomToOpen(null);
    setOnline(false);
  };
  /** The title menu, with no match to go back to. The 「？ ルール」 button is on it only (issue #130). */
  const title = !practice && menuOpen && !resumable;
  const screen = menuScreen(resumable, online);
  /** The menu and the screens that set a match up: the menu tune plays and the HUD's buttons step aside. */
  const preGame = !practice && (menuOpen || (mode !== null && cast === null));
  /** The ⚙ button: on the menu and in or after a match, not on the screens that set a match up (issue #141). */
  const settingsShown = !practice && (menuOpen || cast !== null);
  /**
   * The title menu and the screens that set a match up show a landscape alone, with no court or pieces
   * (issue #186); the menu over a match still going shows the match. The landscape stays the backdrop
   * through the whole setup, stage picking included: choosing a stage on its cards does not move the
   * scenery behind them, and the picked stage's landscape arrives with the match itself.
   */
  const backdropShown = title || (!practice && !menuOpen && mode !== null && cast === null);
  const sceneStage = backdropShown || practice ? backdrop : stage;
  const pickStage = (next: StageId) => {
    setStage(next);
    match.world.setGround(GROUNDS[STAGES[next].ground]);
  };

  const turn = rules.turn;
const left = turnsLeft(rules);
const king = kingCue(rules, practice !== null);
const kingSeen = useRef(false);
useEffect(() => {
  if (king && !kingSeen.current) playEffect('applause');
  kingSeen.current = king;
}, [king]);
  // In the practice the thrower is always パパ, however often the lesson is retried; a match rotates as picked.
  const thrower = teams && (practice ? CHARACTERS.papa : CHARACTERS[teams[turn][match.thrower]]);
  /** The ratings card over the match (issue #225), opened from the thrower in the HUD. */
  const [card, setCard] = useState<RatingsCard>('closed');
  const throwerAt: MemberRef = { team: turn, member: match.thrower };
  // It shuts as a throw flies, so the flight is in full view; and it belongs to a match, not the practice.
  if (card !== 'closed' && (phase === 'flying' || cast === null || practice !== null)) setCard('closed');
  const shownMember = cast && cardMember(card, throwerAt);
  /** A few of the team not throwing watch from around the court and applaud hits (issues #98, #113). */
  // Kept the same between renders while the watchers do not change, so the scene does not redraw them (issue #134).
  const spectators: readonly Spectator[] = useMemo(
    () =>
      teams ? watchers.map(({ member, x, z }) => ({ character: CHARACTERS[teams[other(turn)][member]], x, z })) : [],
    [teams, watchers, turn],
  );
  const advanced = !inkast && world.throwLine < PLAYER_BASELINE_Z - 1e-3;
  /** The match is won, though the king's hit effect may still be on screen. */
  const won = !practice && phase === 'over' ? rules.winner : null;
  // The result waits for the king's hit effect to finish, so the two never show at once (issue #223). The state is
  // replaced only when a throw settles, so a finished match keeps its `rules` until the next one starts.
  const [revealed, setRevealed] = useState<typeof rules | null>(null);
  const revealIn = won && match.hit ? hitEffectMs(match.hit) : 0;
  useEffect(() => {
    if (!won) return;
    const timer = setTimeout(() => setRevealed(rules), revealIn);
    return () => clearTimeout(timer);
  }, [won, rules, revealIn]);
  const result = won && revealed === rules ? won : null;
  // A finished match goes into the history once, as its result is revealed; the rules object is the
  // match's identity, so re-renders and the result card coming and going never record it twice.
  const recordedFor = useRef<typeof rules | null>(null);
  useEffect(() => {
    if (!result || !cast || recordedFor.current === rules) return;
    recordedFor.current = rules;
    const player = mine ?? PLAYER_TEAM;
    const opponent: Team = player === 0 ? 1 : 0;
    const record = makeRecord({
      at: new Date(),
      kind: matchKind,
      difficulty: matchKind === 'online' ? null : settings.cpuDifficulty,
      stage,
      player,
      winner: result,
      turns: rules.turnNumber,
      stats: match.stats,
      squads: [cast[player].map((id) => CHARACTERS[id].name), cast[opponent].map((id) => CHARACTERS[id].name)],
    });
    setHistory((h) => {
      const next = addRecord(h, record);
      writeHistory(serializeHistory(next));
      return next;
    });
  }, [result, cast, rules, mine, matchKind, settings.cpuDifficulty, stage, match.stats]);
  /** The turn of the match under way, signalled with a banner and a chime as it starts (issue #190); not in the practice. */
  const turnUnderWay =
    !practice && cast !== null ? turnStart(rules, matchNo, mode === 'cpu' ? CPU_TEAM : mine !== null ? other(mine) : null) : null;
  // A CPU turn the settings skip by themselves is not announced: its banner and chime would only flash past.
  const turnShown = settings.cpuAutoSkip && mode === 'cpu' && turnUnderWay?.team === CPU_TEAM ? null : turnUnderWay;
  // While a skip is being confirmed or summed up, the next turn is not announced yet: its banner and
  // chime wait until the card is tapped away, instead of playing out unseen behind it.
  const turnAnnounced = skipConfirm !== null || skipSummary !== null ? null : turnShown;
  // A hit lands in the hand as it settles: one's own throws, and a king falling either way.
  useHitBuzz(match.hit, practice !== null || turn === (mine !== null ? mine : PLAYER_TEAM), version);
  useGameAudio({
    turn: turnAnnounced,
    world,
    cheered: spectators.length > 0 && applauds(match.hit) ? match.hit : null,
    // Against the computer, its win is the player's loss; between two players someone always wins.
    outcome: result
      ? (mode === 'cpu' && result.team === CPU_TEAM) || (mine !== null && result.team !== null && result.team !== mine)
        ? 'lose'
        : 'win'
      : null,
    // The menu tune while setting a match up; the stage's tune while playing, silent on the result.
    music: preGame ? 'menu' : result ? null : sceneStage,
  });
  // Baton throws only: a dotted line down each column of the opponent's baseline, where its kubbs started.
  const columns = phase === 'aiming' && !inkast && (lesson?.columns ?? true) ? TARGET_BASELINE_SPOTS : NO_COLUMNS;
  // Online, a throw coming to rest goes through the room: this device's own is judged and sent, the other's waits.
  const settle = useCallback(() => (onlineOn ? onlineGame.settled() : match.settle()), [match, onlineOn, onlineGame]);
  const kindShown = teams !== null && !menuOpen && !settingsOpen && (phase === 'aiming' || phase === 'flying');
  /**
   * The HUD belongs to the match in play only: not over the backdrop before a match, and not behind
   * the menu, the settings, or the result card, where it only showed through at the top left.
   */
  const hudShown =
    !backdropShown && !menuOpen && !settingsOpen && !result && !(onlineOn && onlineView.broken !== null);
  /** The match's own flashes (hit, praise, king and turn banners) likewise stay off those screens. */
  const matchFlashesShown = matchShown && !menuOpen && !settingsOpen && skipConfirm === null && skipSummary === null;
  // The practice's inkast lesson says where in its own goal and a bubble (issue #314).
  const hint = aimHint({ pitchOpen, inkast: inkast && !practice, advanced });
  const waiting = cpuHint({ cpuPlaces, cpuTurn, phase });
  // Praise is for the people playing (issue #235): the computer's own feats go by without a word.
  const praise = practice || (mode !== 'cpu' && mine === null) || turn !== (mine !== null ? other(mine) : CPU_TEAM) ? match.praise : null;
  const toFell = kubbsToFell(rules);
  const ahead = leader(toFell);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KubbScene
        world={world}
        view={view}
        onSettled={settle}
        thrower={thrower}
        stage={sceneStage}
        landscapeOnly={backdropShown} courtless={lesson?.courtless}
        columns={columns}
        throwerOnScreen={throwerOnScreen}
        groundAt={groundAt}
        toScreen={toScreen}
        spectators={spectators}
        hit={match.hit}
      />
      {/* Pulling anywhere off the HUD sets the power and direction; letting go throws. Pressing on the
          thrower drags them along the line instead. */}
      {pullShown && (
        <PullToThrow onPull={(p) => void (pull.current = p)} onRelease={throwWith} grab={grabThrower} onGrip={grip} />
      )}
      {canPlace && <PlaceOnCourt onPick={pickSpot} />}
      {matchFlashesShown && match.hit && <HitEffect key={version} hit={match.hit} />}
      {matchFlashesShown && praise && <PraiseEffect key={match.praiseNo} praise={praise} />}
      {matchFlashesShown && king && <View pointerEvents="none" style={styles.kingFrame} />}
{matchFlashesShown && king && (
  <TurnBanner
    key={'king-' + rules.turnNumber + '-' + turn}
    title="キングを狙え！"
    sub={'あと1本で決着'}
    color="#ffd54a"
    icon={<CrownIcon size={34} />}
  />
)}
{turnAnnounced && !king && !coin && matchFlashesShown && (
        <TurnBanner
          key={turnAnnounced.key}
          title={`${label.team[turnAnnounced.team]}のターン`}
          sub={
            turnAnnounced.cue === 'cpuTurn'
              ? `ターン ${turnAnnounced.turnNumber}・${mode === 'online' ? '相手' : 'CPU'}が投げます`
              : `ターン ${turnAnnounced.turnNumber}・あなたが投げる番です`
          }
          color={TEAM_COLOR[turnAnnounced.team]}
        />
      )}
      {/* The pitch is a match's adjustment: the practice throws at the set angle, one move at a time. */}
      {canThrow && !practice && (
        <PitchControl
          pitch={setup.pitch}
          onChange={(pitch) => setSetup((s) => ({ ...s, pitch }))}
          open={pitchOpen}
          onToggle={() => setPitchOpen((o) => !o)}
        />
      )}

      {practice && lesson && intro === null && progress?.kind === 'playing' && (
        // The lesson's names over the things they name, and the move it is played with (issue #314).
        <LessonCallouts
          key={practice.step}
          callouts={lesson.names}
          gesture={lesson.gesture}
          world={world}
          toScreen={toScreen}
          busy={() => gripping.current || pull.current !== null || standing}
          height={windowSize.height}
        />
      )}
      {practice && lesson && progress ? (
        <PracticeGuide
          lesson={lesson}
          step={practice.step}
          total={LESSONS.length}
          next={LESSONS[practice.step + 1] ?? null}
          progress={progress}
          onRetry={() => practise(practice.step, false)}
          intro={introShot}
          onAdvanceIntro={advanceIntro}
          onReplay={() => practise(practice.step)}
          onNext={nextLesson}
          onClose={() => { setPractice(null); setIntro(null); }}
          panelAt={[styles.practicePanel, { top: hudBox.top, left: hudBox.left, right: hudBox.right }]}
        >
          {/* The practice's batons are endless (issue #298): no count of them, only the kubbs to throw in. */}
          {inkast && <InkastIcons count={rules.inkast.length} color={TEAM_COLOR[other(turn)]} />}
        </PracticeGuide>
      ) : !hudShown ? null : (
        // Only what the throw at hand needs (issue #125): whose turn, who throws, what is left to throw, and
        // the kubbs standing in each half. Not over the backdrop: there is no match to show yet (issue #186).
        <View style={[styles.topBar, { top: hudBox.top, left: hudBox.left, right: hudBox.right + hudBox.cornerWidth + HUD_CORNER_GAP }]} pointerEvents="box-none">
          <View style={[styles.hudColumn, { maxWidth: hudBox.hudMaxWidth }]} pointerEvents="box-none">
            <View style={[styles.hud, { borderTopColor: TEAM_COLOR[turn] }]}>
              <TurnHeader
                color={TEAM_COLOR[turn]}
                shape={turn === 0 ? 'circle' : 'triangle'}
                team={label.team[turn]}
                turnsLeft={left}
                status={
                  <>
                    {onlineOn && onlineView.peer === 'away' && (
                      <View accessibilityLabel="相手の接続待ち" testID="online-away">
                        <AwayIcon size={18} />
                      </View>
                    )}
                    {onlineOn && onlineView.syncing && (
                      <View accessibilityLabel="再接続中" testID="online-syncing">
                        <SyncIcon size={18} />
                      </View>
                    )}
                  </>
                }
                chip={
                  thrower && (
                    <ThrowerChip
                      character={thrower}
                      open={shownMember !== null}
                      onToggle={() => setCard((c) => toggleThrowerCard(c, throwerAt))}
                    />
                  )
                }
              />
              {inkast ? (
                <InkastIcons count={rules.inkast.length} color={TEAM_COLOR[other(turn)]} />
              ) : (
                <BatonIcons left={rules.batonsLeft} total={match.batonsThisTurn} color={TEAM_COLOR[turn]} />
              )}
              <View style={[styles.hudSection, styles.hudDivider]}>
                <KubbIcons {...kubbsIn(rules, 0)} label={label.half[0]} color={TEAM_COLOR[0]} />
                <KubbIcons {...kubbsIn(rules, 1)} label={label.half[1]} color={TEAM_COLOR[1]} />
                <AdvantageBar
                  left0={toFell[0]}
                  left1={toFell[1]}
                  color0={TEAM_COLOR[0]}
                  color1={TEAM_COLOR[1]}
                  label={ahead === null ? '互角' : `${label.team[ahead]}優勢`}
                  labelColor={ahead === null ? HUD_MUTED : TEAM_COLOR[ahead]}
                />
              </View>
            </View>
            {cast && shownMember && (
              <MatchRatings
                teams={cast}
                teamName={[label.team[0], label.team[1]]}
                teamColor={TEAM_COLOR}
                shown={shownMember}
                thrower={throwerAt}
                onPick={setCard}
                onClose={() => setCard('closed')}
              />
            )}
          </View>
        </View>
      )}

      {/* The throw card has a slot of its own at the foot of the screen, so hints and notices coming and going
          never move it (issue #208); they stack above it instead. */}
      {/* ⏭ asks first, with the game standing still behind the question; the auto-skip setting,
          the player's standing permission, skips without asking. */}
      {cpuTurnKey !== null && !skipping && !paused && phase !== 'over' && !canPlace && (
        <SkipButton onPress={() => setSkipConfirm(cpuTurnKey)} />
      )}
      {kindShown && (
        <View style={[styles.kindSlot, { bottom: hudBox.bottom, left: hudBox.left, right: hudBox.right }]} pointerEvents="none">
          <ThrowKindBanner kind={match.throwing} />
        </View>
      )}
      {firstThrowGuideShown({
        done: settings.throwGuideDone,
        canThrow,
        inkast,
        practice: practice !== null,
        pitchOpen,
      }) && <FirstThrowGuide busy={() => gripping.current || pull.current !== null || standing} />}
      {controlsShown && (
      <View style={[styles.bottom, { bottom: hudBox.bottom, left: hudBox.left, right: hudBox.right }, kindShown && { bottom: hudBox.bottom + THROW_KIND_BANNER_HEIGHT + BOTTOM_GAP }]} pointerEvents="box-none">
        {match.notice && <Text style={[styles.hint, styles.notice]}>{match.notice}</Text>}
        {canThrow && hint !== null && <Text style={styles.hint}>{hint}</Text>}
        {canPlace && (
          <>
            <Text style={[styles.hint, styles.placer]}>
              {mode === 'online' ? '相手のペナルティクッブを自陣に置く' : 'CPUのペナルティクッブを自陣に置く'}
            </Text>
            <Text style={styles.hint}>
              {placement === null
                ? '置く場所をタップ'
                : placement.clamped
                  ? '置けない場所のため近くに寄せました'
                  : 'ドラッグで調整'}
            </Text>
            <Pressable
              style={[styles.button, { backgroundColor: TEAM_COLOR[placer] }, placement === null && styles.disabled]}
              disabled={placement === null}
              onPress={() => placement && placeAt(placement.at)}
            >
              <Text style={styles.buttonText}>ここに置く</Text>
            </Pressable>
          </>
        )}
        {/* Whose turn it is, CPU or the other device, is the HUD's alone (issue #310). */}
        {waiting !== null && (
          <Text style={styles.hint} numberOfLines={1}>
            {waiting}
          </Text>
        )}
        {onlineOn && onlineView.peer === 'away' && phase !== 'over' && onlineView.broken === null && (
          // The other device went quiet (a reload, a dropped network): the match waits for it here, and picks up by
          // itself once it is back. Leaving is on the ☰ menu.
          <View style={styles.awayBanner} testID="online-waiting">
            <AwayIcon size={18} />
            <Text style={styles.awayText} numberOfLines={1}>相手の接続待ち</Text>
          </View>
        )}
                {phase === 'settled' && !cpuTurn && !othersMove && progress?.kind !== 'cleared' && (
          <Pressable style={[styles.button, styles.primary]} onPress={() => match.nextThrow()}>
            <Text style={styles.buttonText}>次の投擲へ</Text>
          </Pressable>
        )}
        {phase === 'turnOver' && !cpuTurn && !practice && mode !== 'online' && (
          <>
            <Pressable
              style={[styles.button, { backgroundColor: TEAM_COLOR[other(turn)] }]}
              onPress={() => match.nextTurn()}
            >
              <Text style={styles.buttonText} numberOfLines={1}>{label.team[other(turn)]}のターンへ</Text>
            </Pressable>
          </>
        )}
      </View>
      )}

      {result && skipSummary === null && (
        <View style={[styles.resultLayer, layerPad]}>
          {/* The result as a postcard: cream paper, the stamp pressed over its corner, the record as a
              postage stamp, and the way back into a match at the foot, where the thumb already is. */}
          <View style={[styles.resultCard, styles.postcard]}>
            <View style={styles.postcardStamp} pointerEvents="none">
              <ResultStamp winner={result.team} player={mine ?? PLAYER_TEAM} />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.resultTitle,
                styles.postcardTitle,
                { color: result.team === null ? '#26323d' : TEAM_COLOR[result.team] },
              ]}
            >
              {result.team === null ? '引き分け！' : `${label.team[result.team]}の勝ち！`}
            </Text>
            <Text style={[styles.resultSub, styles.postcardSub]}>
              {resultReason(result, label.team, rules.turnNumber)}
            </Text>
            <View style={styles.resultMain}>
              {cast && (
                <ResultRepresentatives
                  representatives={[cast[0][0], cast[1][0]]}
                  winner={result.team}
                  teamName={[label.team[0], label.team[1]]}
                  teamColor={[TEAM_COLOR[0], TEAM_COLOR[1]]}
                />
              )}
              <ResultStats stats={match.stats} teamName={[label.team[0], label.team[1]]} teamColor={[TEAM_COLOR[0], TEAM_COLOR[1]]} />
            </View>
            <View style={[styles.row, styles.postcardRow]}>
              {mode === 'online' ? (
                onlineOn && <OnlineResult room={onlineGame.room} seat={onlineGame.seat} peer={onlineView.peer} onLeave={abandon} />
              ) : (
                <>
                  <Pressable style={[styles.button, styles.postcardMenuButton]} onPress={toMenu}>
                    <Text style={styles.postcardMenuText}>メニュー</Text>
                  </Pressable>
                  <Pressable style={[styles.button, styles.primary]} onPress={rematch}>
                    <Text style={styles.buttonText}>もう一試合</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        </View>
      )}

      {onlineOn && onlineView.broken !== null && phase !== 'over' && (
        <View style={[styles.resultLayer, layerPad]} testID={`online-${onlineView.broken}`}>
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>!</Text>
            <Text style={styles.resultSub}>{onlineView.broken === 'closed' ? '部屋は閉じられました' : '接続できません'}</Text>
            <View style={styles.row}>
              {onlineView.broken === 'lost' && (
                <Pressable style={[styles.button, styles.primary]} onPress={() => reenter(onlineGame.room.code)} testID="online-reenter">
                  <Text style={styles.buttonText}>再接続</Text>
                </Pressable>
              )}
              <Pressable style={styles.button} onPress={abandon}>
                <Text style={styles.buttonText}>メニュー</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {!practice && !menuOpen && mode !== null && !stageChosen && (
        <View style={[styles.resultLayer, layerPad]}>
          {/* One screen, no scrolling: the cards size themselves to the height. */}
          <StageSelect stage={stage} onChange={pickStage} onDone={() => setStageChosen(true)} onBack={toMenu} />
        </View>
      )}

      {!practice && !menuOpen && mode !== null && stageChosen && cast === null && !reviewing && (
        <View style={[styles.resultLayer, layerPad]}>
          <CharacterSelect
            team={PLAYER_TEAM}
            teamName={[label.team[0], label.team[1]]}
            teamColor={TEAM_COLOR}
            initial={picked}
            onDone={review}
            onBack={() => setStageChosen(false)}
          />
        </View>
      )}

      {!practice && !menuOpen && mode !== null && stageChosen && cast === null && reviewing && picked && (
        <View style={[styles.resultLayer, layerPad]}>
          <Lineup
            squads={picked}
            teamName={[label.team[0], label.team[1]]}
            teamColor={TEAM_COLOR}
            stage={STAGES[stage]}
            onStart={start}
            onBack={() => setReviewing(false)}
          />
        </View>
      )}

      {menuOpen && !practice && screen === 'lobby' && (
        <View style={[styles.resultLayer, layerPad]}>
          <ScrollView style={styles.scrollLayer} contentContainerStyle={[styles.scrollContent, layerPad]} keyboardShouldPersistTaps="handled">
            <OnlineLobby
              key={roomToOpen ?? '-'}
              initialCode={roomToOpen}
              onClose={() => {
                setRoomToOpen(null);
                setOnline(false);
              }}
              onPlay={playOnline}
            />
          </ScrollView>
        </View>
      )}

      {menuOpen && !practice && screen !== 'lobby' && (
        <View style={[styles.resultLayer, layerPad]}>
          <View style={[styles.resultCard, styles.titleCard]}>
            <Text style={styles.resultTitle}>Kubb</Text>
            {resumable ? (
              // During a match the menu only goes back to it or abandons it, with nothing else to read (issues #116, #126).
              <>
                <Pressable style={[styles.button, styles.menuButton, styles.resume]} onPress={() => setMenuOpen(false)}>
                  <Text style={styles.buttonText}>ゲーム再開</Text>
                </Pressable>
                <Pressable style={[styles.button, styles.menuButton]} onPress={backToTitle}>
                  <Text style={styles.buttonText}>メニューに戻る</Text>
                </Pressable>
              </>
            ) : (
              <TitleMenu
                onResume={kept ? resume : null}
                onQuick={() => requestNewGame('random')}
                onCpu={() => requestNewGame('cpu')}
                onOnline={() => requestNewGame('online')}
                onHistory={() => setHistoryOpen(true)}
              />
            )}
          </View>
        </View>
      )}

      {/* The practice has its own panel up here; elsewhere ⚙ opens the settings (issues #126, #141).
          Not over a confirmation, summary or setup sheet: those are answered first. */}
      {!practice && !historyOpen && setupSheet === null && pendingNewGame === null && skipConfirm === null && skipSummary === null && (
        <>
          {/* Layout D: the rules sit alone at the top left, the settings (and ☰ in play) at the top
              right, so the two no longer crowd one corner of the title screen. Both corners take
              hudBox's safe-area-aware offsets, clear of the notch and Dynamic Island. */}
          {title && !online && (
            <View style={[styles.cornerLeft, { top: hudBox.top, left: hudBox.left }]}>
              <RoundButton icon="help" onPress={() => practise(0)} />
            </View>
          )}
          <View style={[styles.corner, { top: hudBox.top, right: hudBox.right }]}>
            {settingsShown && <RoundButton icon="settings" onPress={openSettings} />}
            {/* Before a match the menu is already up; in play or on the result ☰ opens it. */}
            {!preGame && <RoundButton icon="menu" onPress={toMenu} />}
          </View>
        </>
      )}

      {settingsOpen && (
        <View style={[styles.resultLayer, layerPad]}>
          <SettingsPanel onClose={() => setSettingsOpen(false)} />
        </View>
      )}

      {historyOpen && (
        <View style={[styles.resultLayer, layerPad]}>
          <MatchHistory history={history} onClose={() => setHistoryOpen(false)} />
        </View>
      )}

      {setupSheet !== null && (
        <View style={[styles.resultLayer, layerPad]}>
          <MatchSetup
            difficulty={setupSheet === 'cpu' ? settings.cpuDifficulty : null}
            onDifficulty={(cpuDifficulty) => setSettings({ ...settings, cpuDifficulty })}
            turnLimit={settings.turnLimit}
            onTurnLimit={(turnLimit) => setSettings({ ...settings, turnLimit })}
            onStart={setupSheet === 'cpu' ? startCpuMatch : startRandomMatch}
            onBack={() => setSetupSheet(null)}
          />
        </View>
      )}

      {pendingNewGame !== null && (
        <View style={[styles.resultLayer, layerPad]}>
          <ConfirmDialog
            title="中断中の試合を破棄して開始？"
            confirm="破棄して開始"
            onConfirm={() => {
              const kind = pendingNewGame;
              setPendingNewGame(null);
              setKept(null);
              beginNewGame(kind);
            }}
            onCancel={() => setPendingNewGame(null)}
          />
        </View>
      )}

      {skipConfirm !== null && (
        <View style={[styles.resultLayer, layerPad]}>
          <ConfirmDialog
            title="CPUのターンをスキップ？"
            confirm="スキップ"
            onConfirm={() => {
              setSkipped(skipConfirm);
              setSkipConfirm(null);
            }}
            onCancel={() => setSkipConfirm(null)}
          />
        </View>
      )}

      {skipSummary !== null && (
        <View style={[styles.resultLayer, layerPad]}>
          <SkipSummary summary={skipSummary} onClose={() => setSkipSummary(null)} />
        </View>
      )}

      {coin && !practice && (
        <CoinToss
          side={coin.side}
          headsLabel={coin.headsLabel}
          tailsLabel={coin.tailsLabel}
          headsColor={coin.headsColor}
          tailsColor={coin.tailsColor}
          winnerLabel={coin.winnerLabel}
          onDone={() => setCoin(null)}
        />
      )}
    </View>
  );
}

const HUD_BG = 'rgba(16,22,30,0.55)';
const HUD_EDGE = 'rgba(255,255,255,0.18)';
/** Text that says nothing urgent, such as the teams being level. */
const HUD_MUTED = 'rgba(255,255,255,0.72)';
const HUD_TOP = 56;
const HUD_INSET = 16;
const BOTTOM_INSET = 40;
const BOTTOM_GAP = 10;

const styles = StyleSheet.create({
  // userSelect: stops a mouse drag on web from selecting the HUD text.
  root: { flex: 1, backgroundColor: '#9fd3f5', userSelect: 'none' },
  // The splash screen's background colour (app.json), held while the first assets load (issue #355).
  topBar: {
    position: 'absolute',
    top: HUD_TOP,
    left: HUD_INSET,
    right: HUD_INSET,
    flexDirection: 'row',
    justifyContent: 'space-between', zIndex: 10,
    alignItems: 'flex-start',
  },
  // One translucent panel over the pitch: small type on a fixed scale, hairline dividers between groups.
  hud: {
    backgroundColor: HUD_BG, boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: HUD_EDGE,
    // A band in the throwing team's colour across the top, set where the panel is drawn.
    borderTopWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  hudColumn: { alignItems: 'flex-start', gap: 8, flexShrink: 1, minWidth: 0 },
  hudSection: { gap: 4 },
  hudDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: HUD_EDGE, paddingTop: 6 },
  practicePanel: { position: 'absolute', top: HUD_TOP, left: HUD_INSET, right: HUD_INSET, alignItems: 'flex-start' },
  corner: { position: 'absolute', top: HUD_TOP, right: HUD_INSET, flexDirection: 'row', gap: 10, zIndex: 10 },
  cornerLeft: { position: 'absolute', top: HUD_TOP, left: HUD_INSET, zIndex: 10 },
  kindSlot: { position: 'absolute', bottom: BOTTOM_INSET, left: 16, right: 16, alignItems: 'center' },
  kingFrame: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderWidth: 6, borderColor: '#ffd54a', opacity: 0.85 },
  bottom: { position: 'absolute', bottom: BOTTOM_INSET, left: 16, right: 16, alignItems: 'center', gap: BOTTOM_GAP },
  aboveKind: { bottom: BOTTOM_INSET + THROW_KIND_BANNER_HEIGHT + BOTTOM_GAP },
  hint: {
    // Hints sit over the pull area; let touches through.
    pointerEvents: 'none',
    color: '#fff',
    fontSize: 15,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
    textAlign: 'center',
  },
  notice: { backgroundColor: 'rgba(160,60,20,0.8)' },
  // The font has one weight, so the hint that names who acts stands out by size and colour.
  placer: { fontSize: 16, color: '#ffd27a' },
  button: { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  primary: { backgroundColor: '#e0662f' },
  disabled: { opacity: 0.45 },
  resume: { backgroundColor: '#2f9e5a' },
  awayBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(20,20,20,0.75)',
  },
  awayText: { color: '#fff', fontSize: 13 },
  buttonText: { color: '#fff', fontSize: 16 },
  resultLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  scrollLayer: { alignSelf: 'stretch' },
  scrollContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 12 },
  resultCard: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 12,
    width: '100%',
    maxWidth: 660,
  },
  // The title menu alone is narrower than the other cards: at 560 each mode card is about 165 wide,
  // room for its illustration and its name beside the ▶, without spreading across the whole screen.
  titleCard: { maxWidth: 560, paddingHorizontal: 16 },
  // The representatives and the match record side by side, so the card is no taller for the record;
  // on a narrow screen the record wraps under them.
  resultMain: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    alignSelf: 'stretch',
  },
  resultTitle: { color: '#fff', fontSize: 32 },
  postcard: {
    backgroundColor: '#fffaf0',
    borderWidth: 1,
    borderColor: '#e3d5b8',
    paddingHorizontal: 22,
    paddingVertical: 14,
    gap: 8,
    maxWidth: 720,
  },
  postcardStamp: { position: 'absolute', top: 10, right: 16, zIndex: 1 },
  postcardTitle: { alignSelf: 'flex-start', paddingRight: 104 },
  postcardSub: { alignSelf: 'flex-start', color: '#687887', paddingRight: 104 },
  postcardRow: { alignSelf: 'flex-end', alignItems: 'center' },
  postcardMenuButton: { backgroundColor: 'rgba(38,50,61,0.12)' },
  postcardMenuText: { color: '#26323d', fontSize: 16 },
  row: { flexDirection: 'row', gap: 10 },
  menuButton: { alignSelf: 'stretch', alignItems: 'center' },
  resultSub: { color: '#fff', fontSize: 15, textAlign: 'center' },
});
