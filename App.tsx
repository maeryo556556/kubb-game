import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { setSoundSettings } from './src/audio/sound';
import { useGameAudio, useSoundSettings } from './src/audio/useGameAudio';
import { CharacterSelect } from './src/components/CharacterSelect';
import { HitEffect } from './src/components/HitEffect';
import { Lineup } from './src/components/Lineup';
import { BatonIcons, InkastIcons, InkastMark, KubbIcons, SquadIcons } from './src/components/HudIcons';
import { GroundAt, KubbScene, SceneView, Spectator, ThrowerOnScreen } from './src/components/KubbScene';
import { PitchControl } from './src/components/PitchControl';
import { PlaceOnCourt } from './src/components/PlaceOnCourt';
import { PullAim, PullToThrow, StandDrag } from './src/components/PullToThrow';
import { HelpButton } from './src/components/HelpButton';
import { PracticeGuide } from './src/components/PracticeGuide';
import { SoundSettingsPanel } from './src/components/SoundSettingsPanel';
import { StageSelect } from './src/components/StageSelect';
import { Pressable } from './src/components/TapPressable';
import { ThrowKindBanner } from './src/components/ThrowKindBanner';
import { applauds } from './src/game/applause';
import { CHARACTERS, CHARACTER_IDS, SQUAD_SIZE, Squad } from './src/game/characters';
import {
  BATONS_PER_TURN,
  INITIAL_AIM,
  PLAYER_BASELINE_Z,
  PLAYER_SPREAD,
  TARGET_BASELINE_SPOTS,
  THROW,
  scatter,
} from './src/game/court';
import { Match } from './src/game/Match';
import { Spot, Team, TEAM_NAME, other } from './src/game/rules';
import { chooseWatchers } from './src/game/spectators';
import { DEFAULT_STAGE, GROUNDS, STAGES, StageId, stageName } from './src/game/stages';
import { LESSONS, progress as judge } from './src/game/tutorial';
import { useCpuPlayer } from './src/hooks/useCpuPlayer';

const TEAM_COLOR: Record<Team, string> = { 0: '#e0662f', 1: '#2f7fe0' };

/** The part of the aim the player sets before pulling back to throw. */
interface Setup {
  /** Where the thrower stands along the line, m. */
  x: number;
  pitch: number;
}
/** Extra pixels around the thrower that still grab them. */
const GRAB_SLOP = 12;

const describeStand = (x: number) =>
  Math.abs(x) < 0.05 ? '中央' : `${x < 0 ? '左' : '右'} ${Math.abs(x).toFixed(1)}m`;

/** cpu: the player throws first and the computer plays 後手. versus: two people pass one device. */
type Mode = 'cpu' | 'versus';
const CPU_TEAM: Team = 1;
/** Who picks a team in each mode; the computer's is picked for it. */
const PICKERS: Record<Mode, readonly Team[]> = { cpu: [0], versus: [0, 1] };

interface Labels {
  team: Record<Team, string>;
  /** Each team's half. */
  half: Record<Team, string>;
}
/** Who throws in the guided practice, for looks only: the practice match plays everyone with the standard ratings. */
const PRACTICE_SQUAD: Squad = CHARACTER_IDS.slice(0, SQUAD_SIZE);
const PRACTICE_TEAMS: Record<Team, Squad> = { 0: PRACTICE_SQUAD, 1: PRACTICE_SQUAD };

const squadStats = (squad: Squad) => squad.map((id) => CHARACTERS[id].stats);

/** 「ルールを学ぶ」 under way: a match of its own on a practice field, set up for lesson `step`. */
interface Practice {
  match: Match;
  step: number;
}

const LABELS: Record<Mode, Labels> = {
  versus: { team: TEAM_NAME, half: { 0: `${TEAM_NAME[0]}陣`, 1: `${TEAM_NAME[1]}陣` } },
  cpu: { team: { 0: 'あなた', 1: 'CPU' }, half: { 0: '自陣', 1: 'CPU陣' } },
};

export default function App() {
  const [game] = useState(() => new Match());
  /** The guided practice, opened by the 「？」 button before a match; null while it is closed. */
  const [practice, setPractice] = useState<Practice | null>(null);
  /** What is on screen and played: the practice while it is open, else the game, which waits under it. */
  const match = practice?.match ?? game;
  // Re-render whenever the match changes; the match itself is the state.
  const version = useSyncExternalStore(match.subscribe, () => match.version);
  const { world, rules, phase } = match;
  /** The mode of the match being set up or played; null before the first one is chosen. */
  const [mode, setMode] = useState<Mode | null>(null);
  /**
   * Whether the menu is open over the match. Opening it leaves the match as it is, paused, so
   * ゲームに戻る can pick it up again; abandoning it goes back to the title menu (issue #116).
   */
  const [menuOpen, setMenuOpen] = useState(true);
  const lesson = practice && LESSONS[practice.step];
  const progress = lesson && judge(lesson, match);
  /** The match on screen stands still while the menu is over it; the practice is never under the menu. */
  const paused = practice === null && menuOpen;
  /** Kept between matches; the scene shows it while it is being picked. */
  const [stage, setStage] = useState<StageId>(DEFAULT_STAGE);
  const [stageChosen, setStageChosen] = useState(false);
  /** Each team's members in throwing order; null while they are being chosen. Kept for もう一試合. */
  const [cast, setCast] = useState<Record<Team, Squad> | null>(null);
  /** The squads last picked, kept so going back from the lineup picks again from them. */
  const [picked, setPicked] = useState<Record<Team, Squad> | null>(null);
  /** Whether the picked squads are on the lineup screen, waiting for 試合開始. */
  const [reviewing, setReviewing] = useState(false);
  /** Which few of the team not throwing watch, and where they stand: drawn anew for each match (issue #113). */
  const [watchers, setWatchers] = useState(() => chooseWatchers(SQUAD_SIZE));
  const label = LABELS[mode ?? 'versus'];
  const cpuTurn = practice === null && mode === 'cpu' && rules.turn === CPU_TEAM;
  const cpuAim = useCpuPlayer(game, mode === 'cpu' && cast && !menuOpen && !practice ? CPU_TEAM : null);
  /** Each team's members as thrown on screen: the practice's own, or the game's once chosen. */
  const teams = practice ? PRACTICE_TEAMS : cast;
  const [setup, setSetup] = useState<Setup>({ x: INITIAL_AIM.x, pitch: INITIAL_AIM.pitch });
  /** Whether the pitch fan is out; no throw can be made while it is. */
  const [pitchOpen, setPitchOpen] = useState(false);
  /** Whether the thrower is being dragged along the line. */
  const [standing, setStanding] = useState(false);
  /** The power of the throw just made, shown until the next one. */
  const [thrownPower, setThrownPower] = useState<number | null>(null);
  // Updated on every pointer move; a ref, so pulling does not re-render the app or the 3D scene.
  const pull = useRef<PullAim | null>(null);
  /**
   * The spot picked for a penalty kubb (an inkast kubb that went out twice), and whether the pick was not
   * allowed (outside the half, or too near the king or a stake) and moved to the nearest allowed spot;
   * null until the court is tapped.
   */
  const [placement, setPlacement] = useState<{ at: Spot; clamped: boolean } | null>(null);
  /** Whether the sound settings are open over everything else. */
  const [soundOpen, setSoundOpen] = useState(false);
  const sound = useSoundSettings();

  const canThrow =
    teams !== null && !paused && phase === 'aiming' && !cpuTurn && (progress === null || progress.kind === 'playing');
  /** A match was started and has not been won yet: the menu offers to go back to it. */
  const resumable = mode !== null && cast !== null && phase !== 'over';
  const canPull = canThrow && !pitchOpen;
  const inkast = match.throwing === 'inkast';
  /** The defending team places a penalty kubb (issue #114): against the computer, it places the player's. */
  const placer = match.placer;
  const cpuPlaces = practice === null && mode === 'cpu' && placer === CPU_TEAM;
  const canPlace =
    teams !== null && !paused && phase === 'placing' && !cpuPlaces && (progress === null || progress.kind === 'playing');
  // A pick belongs to the kubb being placed: drop it once that kubb is down.
  if (phase !== 'placing' && placement !== null) setPlacement(null);

  // The game's throwers throw with their own ratings; the practice's match never gets any, so plays standard.
  useEffect(() => game.setTeams(cast && { 0: squadStats(cast[0]), 1: squadStats(cast[1]) }), [game, cast]);

  // The computer moves the thrower while it aims; put them back where the player left them.
  useEffect(() => {
    if (!cpuTurn) world.standAt(setup.x);
  }, [world, setup.x, cpuTurn]);

  // The fan left open closes with the throw, so it does not block the next one.
  const [prevCanThrow, setPrevCanThrow] = useState(canThrow);
  if (canThrow !== prevCanThrow) {
    setPrevCanThrow(canThrow);
    if (!canThrow) setPitchOpen(false);
  }

  // The 3D scene reads the view every frame; this ref hands it the latest state without re-rendering it.
  const placing = phase === 'placing' ? { at: placement?.at ?? null } : null;
  const live = useRef({ match, setup, canThrow, cpuAim, standing, inkast, paused, placing });
  useLayoutEffect(() => {
    live.current = { match, setup, canThrow, cpuAim, standing, inkast, paused, placing };
  });
  // Nothing is previewed until a pull starts; the arc appears once a pull chooses a power and
  // direction, and the camera narrows onto it. The arc is what the player aims for: batons stray
  // from it by up to PLAYER_SPREAD as the thrower's ratings change it, so their arc is drawn as the
  // band and area that spread covers. A kubb thrown in goes exactly where aimed, and so does the
  // CPU's arc, which shows its intent.
  const view = useCallback((): SceneView => {
    const { match, setup, canThrow, cpuAim, standing, inkast, paused, placing } = live.current;
    if (cpuAim) return { preview: { aim: cpuAim, spread: null }, zoom: false, dragging: false, paused, placing };
    if (!canThrow) return { preview: null, zoom: false, dragging: false, paused, placing };
    if (pull.current === null) return { preview: null, zoom: false, dragging: standing, paused, placing };
    const aim = { ...setup, ...pull.current };
    const spread = inkast ? null : match.throwSpread(aim, PLAYER_SPREAD);
    return { preview: { aim, spread }, zoom: true, dragging: false, paused, placing };
  }, []);

  // The scene writes where the thrower is on screen every frame; a press inside that box drags them.
  const throwerOnScreen = useRef<ThrowerOnScreen | null>(null);
  const groundAt = useRef<GroundAt | null>(null);
  /** A tap or drag on the court while placing: the spot under it, moved to the nearest spot the rules allow. */
  const pickSpot = (x: number, y: number) => {
    const spot = groundAt.current?.(x, y);
    if (spot) setPlacement(match.penaltySpot(spot));
  };
  const grabThrower = (x: number, y: number): StandDrag | null => {
    const box = throwerOnScreen.current;
    if (
      !box ||
      x < box.left - GRAB_SLOP ||
      x > box.right + GRAB_SLOP ||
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

  const throwWith = (aim: PullAim) => {
    setThrownPower(aim.power);
    const meant = { ...setup, ...aim };
    match.throw(inkast ? meant : scatter(meant, match.throwSpread(meant, PLAYER_SPREAD)));
  };

  /** Sets the practice field up for lesson `step`, on the stage the game is played on. */
  const practise = (step: number) => {
    const on = practice?.match ?? new Match();
    on.world.setGround(GROUNDS[STAGES[stage].ground]);
    on.load(LESSONS[step].position());
    setPractice({ match: on, step });
  };
  const nextLesson = () => {
    if (practice && practice.step + 1 < LESSONS.length) practise(practice.step + 1);
    else setPractice(null);
  };

  const choose = (next: Mode) => {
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
  const start = () => {
    setWatchers(chooseWatchers(SQUAD_SIZE));
    setCast(picked);
    setReviewing(false);
  };
  const rematch = () => {
    game.restart();
    if (cast) review(cast);
  };
  const toMenu = () => setMenuOpen(true);
  /** Throws the match away and goes back to the title menu, as it was before any mode was chosen. */
  const abandon = () => {
    game.restart();
    setMode(null);
    setStageChosen(false);
    setCast(null);
    setPicked(null);
    setReviewing(false);
    setThrownPower(null);
    setMenuOpen(true);
  };
  /** The menu and the screens that set a match up: the menu tune plays and the HUD's buttons step aside. */
  const preGame = !practice && (menuOpen || (mode !== null && cast === null));
  /** The 「？」 button: only before a match, never in play, on the menu opened during one (issue #116), or on the result. */
  const helpShown = preGame && !(menuOpen && resumable);
  const pickStage = (next: StageId) => {
    setStage(next);
    match.world.setGround(GROUNDS[STAGES[next].ground]);
  };

  const turn = rules.turn;
  const thrower = teams && CHARACTERS[teams[turn][match.thrower]];
  /** A few of the team not throwing watch from around the court and applaud hits (issues #98, #113). */
  const spectators: Spectator[] = teams
    ? watchers.map(({ member, x, z }) => ({ character: CHARACTERS[teams[other(turn)][member]], x, z }))
    : [];
  const advanced = !inkast && world.throwLine < PLAYER_BASELINE_Z - 1e-3;
  const result = !practice && phase === 'over' ? rules.winner : null;
  useGameAudio({
    world,
    cheered: spectators.length > 0 && applauds(match.hit) ? match.hit : null,
    // Against the computer, its win is the player's loss; between two players someone always wins.
    outcome: result ? (mode === 'cpu' && result.team === CPU_TEAM ? 'lose' : 'win') : null,
    // The menu tune while setting a match up; the match tune while playing, silent on the result.
    music: preGame ? 'menu' : result ? null : 'match',
  });
  // Baton throws only: a dotted line down each column of the opponent's baseline, where its kubbs started.
  const columns = phase === 'aiming' && !inkast ? TARGET_BASELINE_SPOTS : [];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KubbScene
        world={world}
        view={view}
        onSettled={() => match.settle()}
        thrower={thrower}
        stage={stage}
        columns={columns}
        throwerOnScreen={throwerOnScreen}
        groundAt={groundAt}
        spectators={spectators}
        hit={match.hit}
      />
      {/* Pulling anywhere off the HUD sets the power and direction; letting go throws. Pressing on the
          thrower drags them along the line instead. */}
      {canPull && (
        <PullToThrow onPull={(p) => void (pull.current = p)} onRelease={throwWith} grab={grabThrower} />
      )}
      {canPlace && <PlaceOnCourt onPick={pickSpot} />}
      {match.hit && <HitEffect key={version} hit={match.hit} />}
      {canThrow && (
        <PitchControl
          pitch={setup.pitch}
          onChange={(pitch) => setSetup((s) => ({ ...s, pitch }))}
          open={pitchOpen}
          onToggle={() => setPitchOpen((o) => !o)}
        />
      )}

      {practice && lesson && progress ? (
        <PracticeGuide
          lesson={lesson}
          step={practice.step}
          total={LESSONS.length}
          next={LESSONS[practice.step + 1] ?? null}
          progress={progress}
          onRetry={() => practise(practice.step)}
          onNext={nextLesson}
          onClose={() => setPractice(null)}
          panelAt={styles.practicePanel}
        >
          {inkast ? (
            <InkastIcons count={rules.inkast.length} color={TEAM_COLOR[other(turn)]} />
          ) : (
            <BatonIcons left={rules.batonsLeft} total={BATONS_PER_TURN} />
          )}
        </PracticeGuide>
      ) : (
        <View style={styles.topBar} pointerEvents="box-none">
          <View style={styles.hud}>
            <View style={styles.hudHeader}>
              <View style={[styles.teamDot, { backgroundColor: TEAM_COLOR[turn] }]} />
              <Text style={styles.hudTitle}>{label.team[turn]}の番</Text>
              <Text style={styles.turnChip}>ターン {rules.turnNumber}</Text>
            </View>
            {cast && thrower && (
              <View style={styles.hudSection}>
                <Text style={styles.hudLine}>
                  <Text style={styles.hudMuted}>投げる人：</Text>
                  <Text style={styles.thrower}>{thrower.name}</Text>
                  <Text style={styles.hudMuted}>（{inkast ? 'インカスト担当' : `${match.thrower + 1}番手`}）</Text>
                </Text>
                <View style={styles.inkasterLine}>
                  <InkastMark />
                  <Text style={styles.hudLine}>
                    <Text style={styles.hudMuted}>インカスト担当：</Text>
                    <Text style={styles.thrower}>{CHARACTERS[cast[turn][match.inkaster]].name}</Text>
                  </Text>
                </View>
                <SquadIcons
                  squad={cast[turn]}
                  current={match.thrower}
                  inkaster={match.inkaster}
                  color={TEAM_COLOR[turn]}
                />
              </View>
            )}
            <View style={[styles.hudSection, styles.hudDivider]}>
              {inkast ? (
                <>
                  <Text style={styles.hudLine}>
                    インカスト{phase === 'placing' ? '（ペナルティクッブ配置）' : match.inkastTry === 2 ? '（投げ直し）' : ''}
                  </Text>
                  <InkastIcons count={rules.inkast.length} color={TEAM_COLOR[other(turn)]} />
                </>
              ) : (
                <BatonIcons left={rules.batonsLeft} total={BATONS_PER_TURN} />
              )}
              <KubbIcons rules={rules} team={0} label={label.half[0]} color={TEAM_COLOR[0]} />
              <KubbIcons rules={rules} team={1} label={label.half[1]} color={TEAM_COLOR[1]} />
            </View>
            <Text style={[styles.hudFooter, styles.hudDivider]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {stageName(STAGES[stage])}・{GROUNDS[STAGES[stage].ground].name}
            </Text>
          </View>
          {/* Before a match the menu is already up, and this corner belongs to the 「？」 button. */}
          {!preGame && (
            <View style={styles.hudButtons}>
              <Pressable style={styles.hudButton} onPress={toMenu}>
                <Text style={styles.hudButtonText}>メニュー</Text>
              </Pressable>
              <Pressable
                style={styles.hudButton}
                onPress={() => setSoundSettings({ ...sound, muted: !sound.muted })}
                accessibilityRole="switch"
                accessibilityState={{ checked: !sound.muted }}
                accessibilityLabel="サウンド"
              >
                <Text style={styles.hudButtonText}>{sound.muted ? '音 オフ' : '音 オン'}</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      <View style={styles.bottom} pointerEvents="box-none">
        {teams && (phase === 'aiming' || phase === 'flying') && (
          <ThrowKindBanner
            kind={match.throwing}
            count={inkast ? rules.inkast.length : BATONS_PER_TURN - rules.batonsLeft + 1}
            total={BATONS_PER_TURN}
            retry={inkast && match.inkastTry === 2}
          />
        )}
        {match.notice && <Text style={[styles.hint, styles.notice]}>{match.notice}</Text>}
        {thrownPower !== null && phase === 'flying' && !cpuTurn && (
          <Text style={styles.hint}>パワー {Math.round(thrownPower * 100)}%</Text>
        )}
        {canThrow && (
          <Text style={styles.hint}>
            {standing
              ? `立ち位置 ${describeStand(setup.x)}`
              : pitchOpen
              ? '扇形を閉じると投げられます'
              : inkast
                ? 'クッブを上へ引っ張って、相手陣地（センターラインの向こう）へ投げ入れる'
                : advanced
                  ? 'アドバンテージライン（黄線）からバトンを投げられます'
                  : 'バトンを上へ引っ張って投げる（距離＝パワー、左右の傾き＝向き）\nキャラクターを左右にドラッグして立ち位置を変える'}
          </Text>
        )}
        {canPlace && (
          <>
            <Text style={[styles.hint, styles.placer]}>
              {mode === 'cpu'
                ? 'CPUのペナルティクッブ：あなたが自陣に置く場所を決めます'
                : `ペナルティクッブ：端末を${label.team[placer]}に渡してください\n${label.team[placer]}が自陣に置く場所を決めます`}
            </Text>
            <Text style={styles.hint}>
              {placement === null
                ? '紫のエリアの、赤い円（キング・杭から30cm以内）の外をタップ\nドラッグで位置を調整できます'
                : placement.clamped
                  ? '陣地の外やキング・杭から30cm以内には置けません：いちばん近い置ける場所に寄せました'
                  : 'ドラッグで位置を調整して、確定してください'}
            </Text>
            <Pressable
              style={[styles.button, { backgroundColor: TEAM_COLOR[placer] }, placement === null && styles.disabled]}
              disabled={placement === null}
              onPress={() => placement && match.place(placement.at)}
            >
              <Text style={styles.buttonText}>ここに置く</Text>
            </Pressable>
          </>
        )}
        {cpuPlaces && phase === 'placing' && (
          <Text style={styles.hint}>ペナルティクッブ：CPUが自陣に置く場所を選んでいます…</Text>
        )}
        {cpuTurn && phase === 'aiming' && (
          <Text style={styles.hint}>{inkast ? 'CPUがクッブを投げ入れます…' : 'CPUがバトンで狙っています…'}</Text>
        )}
        {cpuTurn && phase === 'turnOver' && <Text style={styles.hint}>CPUのターン終了</Text>}
        {phase === 'settled' && !cpuTurn && progress?.kind !== 'cleared' && (
          <Pressable style={[styles.button, styles.primary]} onPress={() => match.nextThrow()}>
            <Text style={styles.buttonText}>次の投擲へ</Text>
          </Pressable>
        )}
        {phase === 'turnOver' && !cpuTurn && !practice && (
          <>
            <Text style={styles.hint}>
              {mode === 'cpu' ? 'ターン終了！' : `ターン終了！ 端末を${label.team[other(turn)]}に渡してください`}
            </Text>
            <Pressable
              style={[styles.button, { backgroundColor: TEAM_COLOR[other(turn)] }]}
              onPress={() => match.nextTurn()}
            >
              <Text style={styles.buttonText}>{label.team[other(turn)]}のターンへ</Text>
            </Pressable>
          </>
        )}
      </View>

      {!practice && phase === 'over' && rules.winner && (
        <View style={styles.resultLayer}>
          <View style={styles.resultCard}>
            <Text style={[styles.resultTitle, { color: TEAM_COLOR[rules.winner.team] }]}>
              {label.team[rules.winner.team]}の勝ち！
            </Text>
            <Text style={styles.resultSub}>
              {rules.winner.by === 'king'
                ? `${label.team[rules.winner.team]}がキングを倒しました（ターン ${rules.turnNumber}）`
                : `${label.team[other(rules.winner.team)]}がクッブを残したままキングを倒したため反則負け`}
            </Text>
            <View style={styles.row}>
              <Pressable style={[styles.button, styles.primary]} onPress={rematch}>
                <Text style={styles.buttonText}>もう一試合</Text>
              </Pressable>
              <Pressable style={styles.button} onPress={toMenu}>
                <Text style={styles.buttonText}>メニュー</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {!practice && !menuOpen && mode !== null && !stageChosen && (
        <View style={styles.resultLayer}>
          {/* Scrolls when the screen is too short for the cards and their pictures. */}
          <ScrollView style={styles.scrollLayer} contentContainerStyle={styles.scrollContent}>
            <StageSelect
              stage={stage}
              onChange={pickStage}
              onDone={() => setStageChosen(true)}
              onBack={toMenu}
            />
          </ScrollView>
        </View>
      )}

      {!practice && !menuOpen && mode !== null && stageChosen && cast === null && !reviewing && (
        <View style={styles.resultLayer}>
          {/* Scrolls when the screen is too short for the whole select. */}
          <ScrollView style={styles.scrollLayer} contentContainerStyle={styles.scrollContent}>
            <CharacterSelect
              pickers={PICKERS[mode]}
              teamName={label.team}
              teamColor={TEAM_COLOR}
              initial={picked}
              onDone={review}
              onBack={() => setStageChosen(false)}
            />
          </ScrollView>
        </View>
      )}

      {!practice && !menuOpen && mode !== null && stageChosen && cast === null && reviewing && picked && (
        <View style={styles.resultLayer}>
          <ScrollView style={styles.scrollLayer} contentContainerStyle={styles.scrollContent}>
            <Lineup
              squads={picked}
              teamName={label.team}
              teamColor={TEAM_COLOR}
              place={`${stageName(STAGES[stage])}・${GROUNDS[STAGES[stage].ground].name}`}
              onStart={start}
              onBack={() => setReviewing(false)}
            />
          </ScrollView>
        </View>
      )}

      {menuOpen && !practice && (
        <View style={styles.resultLayer}>
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Kubb</Text>
            {resumable ? (
              // During a match the menu only goes back to it or abandons it (issue #116).
              <>
                <Pressable style={[styles.button, styles.menuButton, styles.resume]} onPress={() => setMenuOpen(false)}>
                  <Text style={styles.buttonText}>ゲームに戻る</Text>
                  <Text style={styles.menuSub}>
                    {mode === 'cpu' ? 'CPU対戦' : '2人対戦'}・ターン {rules.turnNumber}の続きから
                  </Text>
                </Pressable>
                <Pressable style={[styles.button, styles.menuButton]} onPress={abandon}>
                  <Text style={[styles.buttonText, styles.centered]}>ゲームを中断し新しいゲームを始める</Text>
                  <Text style={styles.menuSub}>この試合は破棄され、最初の画面に戻ります</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.resultSub}>対戦モードを選んでください</Text>
                <Pressable style={[styles.button, styles.menuButton, styles.primary]} onPress={() => choose('cpu')}>
                  <Text style={styles.buttonText}>CPU対戦</Text>
                  <Text style={styles.menuSub}>あなたが先手、CPUが後手</Text>
                </Pressable>
                <Pressable
                  style={[styles.button, styles.menuButton, { backgroundColor: TEAM_COLOR[1] }]}
                  onPress={() => choose('versus')}
                >
                  <Text style={styles.buttonText}>2人対戦</Text>
                  <Text style={styles.menuSub}>1台の端末を交互に渡して遊ぶ</Text>
                </Pressable>
                <Pressable style={[styles.button, styles.menuButton]} onPress={() => setSoundOpen(true)}>
                  <Text style={styles.buttonText}>サウンド設定</Text>
                  <Text style={styles.menuSub}>
                    {sound.muted
                      ? 'ミュート中'
                      : `BGM ${Math.round(sound.music * 100)}%・効果音 ${Math.round(sound.effects * 100)}%`}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      )}

      {helpShown && (
        <View style={styles.helpCorner}>
          <HelpButton onPress={() => practise(0)} />
        </View>
      )}

      {soundOpen && (
        <View style={styles.resultLayer}>
          <SoundSettingsPanel onClose={() => setSoundOpen(false)} />
        </View>
      )}
    </View>
  );
}

const HUD_BG = 'rgba(16,22,30,0.55)';
const HUD_EDGE = 'rgba(255,255,255,0.18)';
const HUD_MUTED = 'rgba(255,255,255,0.72)';
const HUD_TOP = 56;
const HUD_INSET = 16;

const styles = StyleSheet.create({
  // userSelect: stops a mouse drag on web from selecting the HUD text.
  root: { flex: 1, backgroundColor: '#9fd3f5', userSelect: 'none' },
  topBar: {
    position: 'absolute',
    top: HUD_TOP,
    left: HUD_INSET,
    right: HUD_INSET,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  // One translucent panel over the pitch: small type on a fixed scale, hairline dividers between groups.
  hud: {
    backgroundColor: HUD_BG,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: HUD_EDGE,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  hudHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  teamDot: { width: 10, height: 10, borderRadius: 5 },
  hudTitle: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
  turnChip: {
    color: HUD_MUTED,
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  hudSection: { gap: 4 },
  hudDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: HUD_EDGE, paddingTop: 6 },
  hudLine: { color: '#fff', fontSize: 13, lineHeight: 18 },
  hudMuted: { color: HUD_MUTED, fontSize: 12 },
  thrower: { fontWeight: '800' },
  inkasterLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hudFooter: { color: HUD_MUTED, fontSize: 11, lineHeight: 15 },
  hudButton: {
    backgroundColor: HUD_BG,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: HUD_EDGE,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  hudButtonText: { color: '#fff', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  hudButtons: { gap: 8, alignItems: 'stretch' },
  practicePanel: { position: 'absolute', top: HUD_TOP, left: HUD_INSET, right: HUD_INSET, alignItems: 'flex-start' },
  helpCorner: { position: 'absolute', top: HUD_TOP, right: HUD_INSET },
  bottom: { position: 'absolute', bottom: 40, left: 16, right: 16, alignItems: 'center', gap: 10 },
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
  notice: { backgroundColor: 'rgba(160,60,20,0.8)', fontWeight: '700' },
  placer: { fontWeight: '700' },
  button: { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  disabled: { opacity: 0.45 },
  resume: { backgroundColor: '#2f9e5a' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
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
    maxWidth: 340,
  },
  resultTitle: { color: '#fff', fontSize: 32, fontWeight: '900' },
  row: { flexDirection: 'row', gap: 10 },
  menuButton: { alignSelf: 'stretch', alignItems: 'center' },
  menuSub: { color: '#fff', fontSize: 12, marginTop: 2 },
  centered: { textAlign: 'center' },
  resultSub: { color: '#fff', fontSize: 15, textAlign: 'center' },
});
