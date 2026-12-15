// Online play's lobby (issue #283): make a room and share its code, or join one by its code or share URL. Once in a
// room, OnlineRoom takes over: waiting for the other player, then team select. Icons first, few words. Once the match
// starts (or is found under way on coming back), the room is handed to the match on screen with `onPlay`.

import { useEffect, useEffectEvent, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { FONT_FAMILY, Text } from './AppText';
import {
  BackIcon,
  DIM_BUTTON,
  EnterIcon,
  GUEST_COLOR,
  GlobeIcon,
  HOST_COLOR,
  Header,
  IconButton,
  PlusIcon,
  online,
  parts,
} from './OnlineParts';
import { OnlineRoom } from './OnlineRoom';
import { FIREBASE_SETUP } from '../online/config';
import { showRoomInAddress } from '../online/link';
import { SeenTrack, startTrack, trackSeen } from '../online/presence';
import { Room, Seat, otherSeat } from '../online/room';
import { ROOM_CODE_LENGTH, RoomCode, parseRoomCode } from '../online/roomCode';

type Failure = 'notFound' | 'full' | 'expired' | 'closed' | 'network';

const FAILURE_TEXT: Record<Failure, string> = {
  notFound: '部屋が見つかりません',
  full: '満員です',
  expired: '期限切れです',
  closed: '部屋は閉じられました',
  network: '接続できません',
};

type Screen =
  | { kind: 'home' }
  | { kind: 'busy' }
  | { kind: 'failed'; failure: Failure }
  | { kind: 'room'; room: Room; seat: Seat; seen: SeenTrack };

interface Props {
  /** A code the page was opened with (`?room=`): joined straight away. */
  initialCode: RoomCode | null;
  onClose: () => void;
  /** The room's match has started: play it as `seat`. */
  onPlay: (room: Room, seat: Seat) => void;
}

export function OnlineLobby({ initialCode, onClose, onPlay }: Props) {
  if (FIREBASE_SETUP.kind !== 'ready') return <NotSetUp onClose={onClose} />;
  return <Lobby initialCode={initialCode} onClose={onClose} onPlay={onPlay} />;
}

/** Shown while no Firebase project is configured: says so, and nothing else breaks. */
function NotSetUp({ onClose }: { onClose: () => void }) {
  return (
    <View style={parts.card}>
      <Header onClose={onClose} />
      <View style={parts.notice}>
        <GlobeIcon crossed />
        <Text style={parts.message}>オンライン対戦は未設定です</Text>
      </View>
    </View>
  );
}

const inRoom = (room: Room, seat: Seat): Screen => ({
  kind: 'room',
  room,
  seat,
  seen: startTrack(room.lastSeen[otherSeat(seat)], Date.now()),
});

/** Where `open` leads: a room, or why not. */
async function outcome(open: () => Promise<Screen>): Promise<Screen> {
  try {
    return await open();
  } catch {
    return { kind: 'failed', failure: 'network' };
  }
}

async function created(): Promise<Screen> {
  return inRoom(await (await online()).createRoom(), 'host');
}

async function joined(code: RoomCode): Promise<Screen> {
  const result = await (await online()).enterRoom(code);
  return result.kind === 'entered' ? inRoom(result.room, result.seat) : { kind: 'failed', failure: result.kind };
}

function Lobby({ initialCode, onClose, onPlay }: Props) {
  const [screen, setScreen] = useState<Screen>(initialCode ? { kind: 'busy' } : { kind: 'home' });
  const roomCode = screen.kind === 'room' ? screen.room.code : null;

  // Both ready: the match takes over from here, once.
  const playing = screen.kind === 'room' && (screen.room.status === 'playing' || screen.room.status === 'finished');
  const play = useEffectEvent(() => {
    if (screen.kind === 'room') onPlay(screen.room, screen.seat);
  });
  useEffect(() => {
    if (playing) play();
  }, [playing]);

  function show(next: Screen) {
    showRoomInAddress(next.kind === 'room' ? next.room.code : null);
    setScreen(next);
  }

  function open(next: () => Promise<Screen>) {
    setScreen({ kind: 'busy' });
    void outcome(next).then(show);
  }

  // Opened from a share URL: join that room once, as the lobby opens (the screen starts busy for it).
  const [launchCode] = useState(initialCode);
  useEffect(() => {
    if (!launchCode) return;
    void outcome(() => joined(launchCode)).then((next) => {
      showRoomInAddress(next.kind === 'room' ? next.room.code : null);
      setScreen(next);
    });
  }, [launchCode]);

  // Follow the room while in it: the other player joining, picking, going ready or leaving shows up here.
  useEffect(() => {
    if (!roomCode) return;
    let live = true;
    let stop: (() => void) | null = null;
    void online().then(({ watchRoom }) => {
      if (!live) return;
      stop = watchRoom(
        roomCode,
        (room) => {
          if (!room || room.status === 'abandoned') {
            showRoomInAddress(null);
            setScreen({ kind: 'failed', failure: 'closed' });
            return;
          }
          const now = Date.now();
          setScreen((s) =>
            s.kind === 'room' ? { ...s, room, seen: trackSeen(s.seen, room.lastSeen[otherSeat(s.seat)], now) } : s,
          );
        },
        () => setScreen({ kind: 'failed', failure: 'network' }),
      );
    });
    return () => {
      live = false;
      stop?.();
    };
  }, [roomCode]);

  async function leave() {
    if (screen.kind !== 'room') return;
    const { room } = screen;
    showRoomInAddress(null);
    setScreen({ kind: 'home' });
    // Leaving closes the room for the other player too; if the network is down it expires on its own.
    await online()
      .then(({ leaveRoom }) => leaveRoom(room))
      .catch(() => undefined);
  }

  if (screen.kind === 'room') {
    return (
      <OnlineRoom
        room={screen.room}
        seat={screen.seat}
        seen={screen.seen}
        onLeave={() => void leave()}
        onClose={() => void leave().then(onClose)}
      />
    );
  }

  return (
    <View style={parts.card}>
      <Header onClose={onClose} />
      {screen.kind === 'home' && <Home onCreate={() => open(created)} onJoin={(code) => open(() => joined(code))} />}
      {screen.kind === 'busy' && <ActivityIndicator color="#fff" size="large" style={styles.busy} />}
      {screen.kind === 'failed' && (
        <View style={parts.notice}>
          <Text style={parts.failIcon}>!</Text>
          <Text style={parts.message}>{FAILURE_TEXT[screen.failure]}</Text>
          <IconButton label="もどる" color={DIM_BUTTON} onPress={() => setScreen({ kind: 'home' })}>
            <BackIcon />
          </IconButton>
        </View>
      )}
    </View>
  );
}

function Home({ onCreate, onJoin }: { onCreate: () => void; onJoin: (code: RoomCode) => void }) {
  const [input, setInput] = useState('');
  const code = parseRoomCode(input);
  return (
    <View style={parts.section}>
      <IconButton label="部屋を作る" color={HOST_COLOR} onPress={onCreate} wide>
        <PlusIcon />
      </IconButton>
      <View style={styles.divider} />
      <View style={styles.joinRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={'•'.repeat(ROOM_CODE_LENGTH)}
          placeholderTextColor="rgba(255,255,255,0.35)"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={ROOM_CODE_LENGTH + 2}
          accessibilityLabel="部屋番号"
          onSubmitEditing={() => code && onJoin(code)}
          style={styles.codeInput}
        />
        <IconButton label="参加" color={GUEST_COLOR} onPress={() => code && onJoin(code)} disabled={!code}>
          <EnterIcon />
        </IconButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { alignSelf: 'stretch', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.25)' },
  joinRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  codeInput: {
    flex: 1,
    minWidth: 0,
    color: '#fff',
    fontFamily: FONT_FAMILY,
    fontSize: 24,
    letterSpacing: 4,
    textAlign: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 8,
  },
  busy: { marginVertical: 24 },
});
