// An online room once entered (issue #283): waiting for the guest with the code to share, then team select (stage 2).
// Each player picks their own squad in the game's own team select; the room shows both sides as the other picks,
// and the second ready starts the match. The room on the server is the truth: every change is a transaction on it
// (changeRoom), and this screen only draws the room it is given.

import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { CharacterIcon } from './CharacterIcon';
import { CharacterSelect } from './CharacterSelect';
import {
  AwayIcon,
  CheckIcon,
  CopyIcon,
  DIM_BUTTON,
  FlagIcon,
  Header,
  IconButton,
  LEAVE_BUTTON,
  LeaveIcon,
  PencilIcon,
  PlayIcon,
  SEAT_COLOR,
  SeatIcon,
  ShareIcon,
  online,
  parts,
} from './OnlineParts';
import { CHARACTERS, SQUAD_SIZE, Squad } from '../game/characters';
import { Team } from '../game/rules';
import { shareUrlFor } from '../online/link';
import { HEARTBEAT_MS, SeenTrack, isAway } from '../online/presence';
import { Room, Seat, otherSeat, teamOfSeat } from '../online/room';
import { SideState, parseSquad, sideState, started, withHeartbeat, withReady, withSquad } from '../online/teamSelect';

interface Props {
  room: Room;
  seat: Seat;
  /** When this device last saw the other side's heartbeat move. */
  seen: SeenTrack;
  onLeave: () => void;
  onClose: () => void;
}

/**
 * The room's words, all Japanese as the rest of the game is (issue #316): where each side is in picking, named after the
 * 編成 button that picks, and the two sides as the team select names them.
 */
export const STATE_TEXT: Record<SideState, string> = { absent: '待機中', picking: '編成中', picked: '編成済み', ready: '準備完了' };
/** The button that marks this side ready: the state it leads to. */
export const READY_LABEL = '準備完了';
export const SIDE_NAME = { me: 'あなた', them: '相手' } as const;

export function OnlineRoom({ room, seat, seen, onLeave, onClose }: Props) {
  const [editing, setEditing] = useState(false);
  /** The squad shared before the editor opened, put back if it is closed without a new one. */
  const [kept, setKept] = useState<Squad | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const code = room.code;
  const myTeam = teamOfSeat(room.first, seat);

  useHeartbeat(room, seat);
  const away = isAway(seen, useNow());

  // A room left with both ready but not started (the second ready lost on the way, say) is started by whoever sees it.
  const stuck = started(room) !== null;
  useEffect(() => {
    if (stuck) void online().then(({ changeRoom }) => changeRoom(code, started)).catch(() => undefined);
  }, [stuck, code]);

  function write(change: (room: Room) => Room | null) {
    setBusy(true);
    online()
      .then(({ changeRoom }) => changeRoom(code, change))
      .then(
        () => setFailed(false),
        () => setFailed(true),
      )
      .finally(() => setBusy(false));
  }

  function edit() {
    const shared = parseSquad(room.teams[seat]);
    setKept(shared);
    setEditing(true);
    // The other side sees this one picking, and its ready goes.
    if (room.teams[seat] !== null) write((r) => withSquad(r, seat, null));
  }

  function picked(squad: Squad | null) {
    setEditing(false);
    if (squad) write((r) => withSquad(r, seat, squad));
  }

  // The match started or the room closed under the editor: nothing is left to pick for.
  if (editing && room.status === 'teamSelect') {
    const names = { [myTeam]: SIDE_NAME.me, [1 - myTeam]: SIDE_NAME.them } as Record<Team, string>;
    const colors = { [myTeam]: SEAT_COLOR[seat], [1 - myTeam]: SEAT_COLOR[otherSeat(seat)] } as Record<Team, string>;
    return (
      <CharacterSelect
        pickers={[myTeam]}
        teamName={names}
        teamColor={colors}
        initial={kept && ({ 0: kept, 1: kept } as Record<Team, Squad>)}
        doneLabel="決定"
        onDone={(squads) => picked(squads[myTeam])}
        onBack={() => picked(kept)}
      />
    );
  }

  return (
    <View style={parts.card}>
      <Header onClose={onClose} />
      {room.guestUid === null ? (
        <Waiting room={room} seat={seat} />
      ) : (
        <TeamSelect
          room={room}
          seat={seat}
          away={away}
          busy={busy}
          onEdit={edit}
          onReady={(ready) => write((r) => withReady(r, seat, ready))}
        />
      )}
      {failed && (
        <View style={parts.statusRow}>
          <Text style={styles.smallFail}>!</Text>
          <Text style={styles.small}>接続できません</Text>
        </View>
      )}
      <IconButton label="部屋を出る" color={LEAVE_BUTTON} onPress={onLeave}>
        <LeaveIcon />
      </IconButton>
    </View>
  );
}

/** This device's heartbeat in the room, every HEARTBEAT_MS from entering, until it leaves or the room closes. */
function useHeartbeat(room: Room, seat: Seat) {
  const { code } = room;
  const live = room.status !== 'abandoned';
  useEffect(() => {
    if (!live) return;
    const beat = () =>
      void online()
        .then(({ changeRoom }) => changeRoom(code, (r) => withHeartbeat(r, seat, Date.now())))
        .catch(() => undefined);
    beat();
    const id = setInterval(beat, HEARTBEAT_MS);
    return () => clearInterval(id);
  }, [code, seat, live]);
}

/** The time, a few times a heartbeat, so the other side shows as away without anything else changing. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), HEARTBEAT_MS / 2);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Waiting({ room, seat }: { room: Room; seat: Seat }) {
  const url = shareUrlFor(room.code);
  const [copied, setCopied] = useState(false);

  async function copy() {
    await Clipboard.setStringAsync(url);
    setCopied(true);
  }
  async function share() {
    try {
      await Share.share({ message: url, url });
    } catch {
      // No share sheet (a desktop browser): copy instead.
      await copy();
    }
  }

  return (
    <View style={parts.section}>
      <View style={styles.codeRow} accessibilityLabel={`部屋番号 ${room.code}`}>
        {[...room.code].map((c, i) => (
          <Text key={i} style={styles.codeChar}>
            {c}
          </Text>
        ))}
      </View>
      <View style={parts.row}>
        <IconButton label={copied ? 'コピー済み' : 'コピー'} color={DIM_BUTTON} onPress={() => void copy()}>
          {copied ? <CheckIcon /> : <CopyIcon />}
        </IconButton>
        <IconButton label="共有" color={DIM_BUTTON} onPress={() => void share()}>
          <ShareIcon />
        </IconButton>
      </View>
      <Text style={styles.url} numberOfLines={1} selectable>
        {url}
      </Text>
      <View style={styles.seats}>
        <SeatIcon color={SEAT_COLOR.host} filled you={seat === 'host'} />
        <Text style={styles.vs}>対</Text>
        <SeatIcon color={SEAT_COLOR.guest} filled={false} you={seat === 'guest'} />
      </View>
      <View style={parts.statusRow}>
        <ActivityIndicator color="#fff" />
        <Text style={parts.message}>相手を待っています</Text>
      </View>
    </View>
  );
}

interface TeamSelectProps {
  room: Room;
  seat: Seat;
  /** The other device has stopped answering. */
  away: boolean;
  busy: boolean;
  onEdit: () => void;
  onReady: (ready: boolean) => void;
}

/** Both sides' squads as shared, the other's first, and this side's pick and ready buttons. */
function TeamSelect({ room, seat, away, busy, onEdit, onReady }: TeamSelectProps) {
  const mine = sideState(room, seat);
  const playing = room.status === 'playing';
  return (
    <View style={parts.section}>
      <Text style={styles.code} accessibilityLabel={`部屋番号 ${room.code}`}>
        {room.code}
      </Text>
      <Side room={room} seat={otherSeat(seat)} you={false} away={away} />
      <Side room={room} seat={seat} you away={false} />
      {playing ? (
        <View style={parts.statusRow} testID="online-started">
          <PlayIcon />
          <Text style={parts.message}>対戦開始</Text>
        </View>
      ) : (
        <View style={parts.row}>
          <IconButton label="編成" color={DIM_BUTTON} onPress={onEdit} disabled={busy || mine === 'ready'}>
            <PencilIcon />
          </IconButton>
          {mine === 'ready' ? (
            <IconButton label="解除" color={DIM_BUTTON} onPress={() => onReady(false)} disabled={busy}>
              <FlagIcon color="rgba(255,255,255,0.6)" />
            </IconButton>
          ) : (
            <IconButton label={READY_LABEL} color={SEAT_COLOR[seat]} onPress={() => onReady(true)} disabled={busy || mine !== 'picked'}>
              <FlagIcon />
            </IconButton>
          )}
        </View>
      )}
    </View>
  );
}

const MINI_FACE = 34;

/** One side: their seat, where they are in picking, and their squad once shared. */
function Side({ room, seat, you, away }: { room: Room; seat: Seat; you: boolean; away: boolean }) {
  const state = sideState(room, seat);
  const squad = parseSquad(room.teams[seat]);
  const color = SEAT_COLOR[seat];
  return (
    <View
      style={[styles.side, { borderColor: state === 'ready' ? color : 'rgba(255,255,255,0.15)' }]}
      accessibilityLabel={`${you ? SIDE_NAME.me : SIDE_NAME.them} ${away ? '接続待ち' : STATE_TEXT[state]}`}
      testID={`side-${you ? 'me' : 'them'}`}
    >
      <View style={styles.sideHead}>
        <SeatIcon color={color} filled={state !== 'absent'} you={false} size={26} />
        <Text style={styles.sideName} numberOfLines={1}>
          {you ? SIDE_NAME.me : SIDE_NAME.them}
        </Text>
        <View style={styles.badge} testID={`state-${you ? 'me' : 'them'}-${away ? 'away' : state}`}>
          {away ? <AwayIcon size={16} /> : <StateIcon state={state} color={color} />}
          <Text style={styles.small} numberOfLines={1}>
            {away ? '接続待ち' : STATE_TEXT[state]}
          </Text>
        </View>
      </View>
      <View style={styles.faces}>
        {squad
          ? squad.map((id) => (
              <CharacterIcon key={id} id={id} size={MINI_FACE} ring={{ color: CHARACTERS[id].colors.headwear, width: 2 }} />
            ))
          : Array.from({ length: SQUAD_SIZE }, (_, i) => <View key={i} style={styles.emptyFace} />)}
      </View>
    </View>
  );
}

function StateIcon({ state, color }: { state: SideState; color: string }) {
  switch (state) {
    case 'ready':
      return <FlagIcon size={16} color={color} />;
    case 'picked':
      return <CheckIcon size={16} />;
    case 'picking':
      return <PencilIcon size={16} />;
    case 'absent':
      return <ActivityIndicator color="#fff" size="small" />;
  }
}

const styles = StyleSheet.create({
  codeRow: { flexDirection: 'row', gap: 6 },
  codeChar: {
    color: '#1d2a33',
    backgroundColor: '#fff',
    fontSize: 28,
    width: 36,
    height: 46,
    lineHeight: 46,
    textAlign: 'center',
    borderRadius: 8,
    overflow: 'hidden',
  },
  code: { color: 'rgba(255,255,255,0.6)', fontSize: 13, letterSpacing: 3 },
  url: { color: 'rgba(255,255,255,0.6)', fontSize: 11, alignSelf: 'stretch', textAlign: 'center' },
  seats: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  vs: { color: 'rgba(255,255,255,0.7)', fontSize: 16 },
  side: { alignSelf: 'stretch', borderRadius: 12, borderWidth: 2, padding: 8, gap: 8, backgroundColor: 'rgba(255,255,255,0.05)' },
  sideHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sideName: { color: '#fff', fontSize: 13, flex: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  faces: { flexDirection: 'row', justifyContent: 'space-between' },
  emptyFace: {
    width: MINI_FACE,
    height: MINI_FACE,
    borderRadius: MINI_FACE / 2,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.3)',
  },
  small: { color: '#fff', fontSize: 12 },
  smallFail: {
    color: '#fff',
    fontSize: 12,
    width: 18,
    height: 18,
    lineHeight: 18,
    textAlign: 'center',
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: 'rgba(160,60,20,0.9)',
  },
});
