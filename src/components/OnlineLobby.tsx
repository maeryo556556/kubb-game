// Online play's lobby (issue #283, stage 1): make a room and share its code, or join one by its code or share URL,
// then wait for the other player. Icons first, few words. Team select and the match itself come in later stages.

import * as Clipboard from 'expo-clipboard';
import { ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { FONT_FAMILY, Text } from './AppText';
import { Pressable } from './TapPressable';
import { FIREBASE_SETUP } from '../online/config';
import { shareUrlFor, showRoomInAddress } from '../online/link';
import { Room, Seat } from '../online/room';
import { ROOM_CODE_LENGTH, RoomCode, parseRoomCode } from '../online/roomCode';

const HOST_COLOR = '#e0662f';
const GUEST_COLOR = '#2f7fe0';
const SEAT_COLOR: Record<Seat, string> = { host: HOST_COLOR, guest: GUEST_COLOR };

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
  | { kind: 'room'; room: Room; seat: Seat };

interface Props {
  /** A code the page was opened with (`?room=`): joined straight away. */
  initialCode: RoomCode | null;
  onClose: () => void;
}

export function OnlineLobby({ initialCode, onClose }: Props) {
  if (FIREBASE_SETUP.kind !== 'ready') return <NotSetUp onClose={onClose} />;
  return <Lobby initialCode={initialCode} onClose={onClose} />;
}

/** Shown while no Firebase project is configured: says so, and nothing else breaks. */
function NotSetUp({ onClose }: { onClose: () => void }) {
  return (
    <View style={styles.card}>
      <Header onClose={onClose} />
      <View style={styles.notice}>
        <GlobeIcon crossed />
        <Text style={styles.message}>オンライン対戦は未設定です</Text>
      </View>
    </View>
  );
}

/** The Firebase side, fetched the first time the lobby needs it: the game starts without downloading it. */
const online = () => import('../online/firebase');

/** Where `open` leads: a room, or why not. */
async function outcome(open: () => Promise<Screen>): Promise<Screen> {
  try {
    return await open();
  } catch {
    return { kind: 'failed', failure: 'network' };
  }
}

async function created(): Promise<Screen> {
  return { kind: 'room', room: await (await online()).createRoom(), seat: 'host' };
}

async function joined(code: RoomCode): Promise<Screen> {
  const result = await (await online()).enterRoom(code);
  return result.kind === 'entered'
    ? { kind: 'room', room: result.room, seat: result.seat }
    : { kind: 'failed', failure: result.kind };
}

function Lobby({ initialCode, onClose }: Props) {
  const [screen, setScreen] = useState<Screen>(initialCode ? { kind: 'busy' } : { kind: 'home' });
  const roomCode = screen.kind === 'room' ? screen.room.code : null;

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

  // Follow the room while in it; the other player joining or leaving shows up here.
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
          setScreen((s) => (s.kind === 'room' ? { ...s, room } : s));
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

  return (
    <View style={styles.card}>
      <Header onClose={screen.kind === 'room' ? () => void leave().then(onClose) : onClose} />
      {screen.kind === 'home' && <Home onCreate={() => open(created)} onJoin={(code) => open(() => joined(code))} />}
      {screen.kind === 'busy' && <ActivityIndicator color="#fff" size="large" style={styles.busy} />}
      {screen.kind === 'failed' && (
        <View style={styles.notice}>
          <Text style={styles.failIcon}>!</Text>
          <Text style={styles.message}>{FAILURE_TEXT[screen.failure]}</Text>
          <IconButton label="もどる" color="rgba(255,255,255,0.18)" onPress={() => setScreen({ kind: 'home' })}>
            <BackIcon />
          </IconButton>
        </View>
      )}
      {screen.kind === 'room' && <Waiting room={screen.room} seat={screen.seat} onLeave={() => void leave()} />}
    </View>
  );
}

function Header({ onClose }: { onClose: () => void }) {
  return (
    <View style={styles.header}>
      <GlobeIcon />
      <Text style={styles.title}>オンライン対戦</Text>
      <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="閉じる" style={styles.close}>
        <CloseIcon />
      </Pressable>
    </View>
  );
}

function Home({ onCreate, onJoin }: { onCreate: () => void; onJoin: (code: RoomCode) => void }) {
  const [input, setInput] = useState('');
  const code = parseRoomCode(input);
  return (
    <View style={styles.section}>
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

function Waiting({ room, seat, onLeave }: { room: Room; seat: Seat; onLeave: () => void }) {
  const url = shareUrlFor(room.code);
  const [copied, setCopied] = useState(false);
  const both = room.guestUid !== null;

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
    <View style={styles.section}>
      <View style={styles.codeRow} accessibilityLabel={`部屋番号 ${room.code}`}>
        {[...room.code].map((c, i) => (
          <Text key={i} style={styles.codeChar}>
            {c}
          </Text>
        ))}
      </View>
      <View style={styles.row}>
        <IconButton label={copied ? 'コピー済み' : 'コピー'} color="rgba(255,255,255,0.18)" onPress={() => void copy()}>
          {copied ? <CheckIcon /> : <CopyIcon />}
        </IconButton>
        <IconButton label="共有" color="rgba(255,255,255,0.18)" onPress={() => void share()}>
          <ShareIcon />
        </IconButton>
      </View>
      <Text style={styles.url} numberOfLines={1} selectable>
        {url}
      </Text>
      <View style={styles.seats}>
        <SeatIcon color={SEAT_COLOR.host} filled you={seat === 'host'} />
        <Text style={styles.vs}>VS</Text>
        <SeatIcon color={SEAT_COLOR.guest} filled={both} you={seat === 'guest'} />
      </View>
      {both ? (
        <View style={styles.statusRow}>
          <CheckIcon />
          <Text style={styles.message}>そろいました</Text>
        </View>
      ) : (
        <View style={styles.statusRow}>
          <ActivityIndicator color="#fff" />
          <Text style={styles.message}>相手を待っています</Text>
        </View>
      )}
      <IconButton label="部屋を出る" color="rgba(160,60,20,0.85)" onPress={onLeave}>
        <LeaveIcon />
      </IconButton>
    </View>
  );
}

function IconButton({
  label,
  color,
  onPress,
  disabled = false,
  wide = false,
  children,
}: {
  label: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.iconButton, wide && styles.wide, { backgroundColor: color }, disabled && styles.disabled]}
    >
      {children}
      <Text style={styles.iconLabel}>{label}</Text>
    </Pressable>
  );
}

// ---- Icons: drawn, so they look the same on every device ---------------------------------------------------------

const STROKE = { stroke: '#fff', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;

const Icon = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    {children}
  </Svg>
);

function GlobeIcon({ crossed = false }: { crossed?: boolean }) {
  return (
    <Icon size={crossed ? 48 : 26}>
      <Circle cx={12} cy={12} r={9} {...STROKE} />
      <Path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" {...STROKE} strokeWidth={1.6} />
      {crossed && <Path d="M4 20 20 4" {...STROKE} stroke="#ff8a65" strokeWidth={2.8} />}
    </Icon>
  );
}
const CloseIcon = () => (
  <Icon>
    <Path d="M6 6l12 12M18 6 6 18" {...STROKE} />
  </Icon>
);
const PlusIcon = () => (
  <Icon size={30}>
    <Path d="M12 5v14M5 12h14" {...STROKE} strokeWidth={3} />
  </Icon>
);
const EnterIcon = () => (
  <Icon>
    <Path d="M14 4h5v16h-5M3 12h11M10 8l4 4-4 4" {...STROKE} />
  </Icon>
);
const BackIcon = () => (
  <Icon>
    <Path d="M15 5l-7 7 7 7" {...STROKE} />
  </Icon>
);
const CopyIcon = () => (
  <Icon>
    <Rect x={8} y={8} width={12} height={12} rx={2} {...STROKE} />
    <Path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" {...STROKE} />
  </Icon>
);
const CheckIcon = () => (
  <Icon>
    <Path d="M5 12.5l4.5 4.5L19 7" {...STROKE} stroke="#7ee08f" strokeWidth={3} />
  </Icon>
);
const ShareIcon = () => (
  <Icon>
    <Path d="M12 15V4M8 8l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" {...STROKE} />
  </Icon>
);
const LeaveIcon = () => (
  <Icon>
    <Path d="M10 4H5v16h5M21 12H10M17 8l4 4-4 4" {...STROKE} />
  </Icon>
);

function SeatIcon({ color, filled, you }: { color: string; filled: boolean; you: boolean }) {
  return (
    <View style={[styles.seat, { borderColor: color, backgroundColor: filled ? color : 'transparent' }]}>
      <Svg width={34} height={34} viewBox="0 0 24 24">
        <Circle cx={12} cy={8} r={4} fill={filled ? '#fff' : 'none'} stroke="#fff" strokeWidth={1.6} strokeDasharray={filled ? undefined : '2 2'} />
        <Path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill={filled ? '#fff' : 'none'} stroke="#fff" strokeWidth={1.6} strokeDasharray={filled ? undefined : '2 2'} />
      </Svg>
      {you && <Text style={styles.you}>YOU</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 14,
    width: 320,
    maxWidth: '92%',
  },
  header: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#fff', fontSize: 20, flex: 1 },
  close: { padding: 4 },
  section: { alignSelf: 'stretch', alignItems: 'center', gap: 12 },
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
  iconButton: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 2,
    minWidth: 72,
  },
  wide: { alignSelf: 'stretch', paddingVertical: 12 },
  iconLabel: { color: '#fff', fontSize: 12 },
  disabled: { opacity: 0.4 },
  busy: { marginVertical: 24 },
  notice: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  failIcon: {
    color: '#fff',
    fontSize: 28,
    width: 44,
    height: 44,
    lineHeight: 44,
    textAlign: 'center',
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: 'rgba(160,60,20,0.9)',
  },
  message: { color: '#fff', fontSize: 15, textAlign: 'center' },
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
  row: { flexDirection: 'row', gap: 10 },
  url: { color: 'rgba(255,255,255,0.6)', fontSize: 11, alignSelf: 'stretch', textAlign: 'center' },
  seats: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  seat: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  you: { position: 'absolute', bottom: -16, color: '#fff', fontSize: 10 },
  vs: { color: 'rgba(255,255,255,0.7)', fontSize: 16 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
});
