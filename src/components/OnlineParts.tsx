// What the online lobby and the online room share (issue #283): the card, its header, the icon buttons and the
// drawn icons. Icons first, few words.

import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Text } from './AppText';
import { Pressable } from './TapPressable';
import { Seat } from '../online/room';

export const HOST_COLOR = '#e0662f';
export const GUEST_COLOR = '#2f7fe0';
export const SEAT_COLOR: Record<Seat, string> = { host: HOST_COLOR, guest: GUEST_COLOR };
export const DIM_BUTTON = 'rgba(255,255,255,0.18)';
export const LEAVE_BUTTON = 'rgba(160,60,20,0.85)';

/** The Firebase side, fetched the first time online play needs it: the game starts without downloading it. */
export const online = () => import('../online/firebase');

export function Header({ onClose }: { onClose: () => void }) {
  return (
    <View style={parts.header}>
      <GlobeIcon />
      <Text style={parts.title}>オンライン対戦</Text>
      <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="閉じる" style={parts.close}>
        <CloseIcon />
      </Pressable>
    </View>
  );
}

export function IconButton({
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
      style={[parts.iconButton, wide && parts.wide, { backgroundColor: color }, disabled && parts.disabled]}
    >
      {children}
      <Text style={parts.iconLabel}>{label}</Text>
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

export function GlobeIcon({ crossed = false }: { crossed?: boolean }) {
  return (
    <Icon size={crossed ? 48 : 26}>
      <Circle cx={12} cy={12} r={9} {...STROKE} />
      <Path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" {...STROKE} strokeWidth={1.6} />
      {crossed && <Path d="M4 20 20 4" {...STROKE} stroke="#ff8a65" strokeWidth={2.8} />}
    </Icon>
  );
}
export const CloseIcon = () => (
  <Icon>
    <Path d="M6 6l12 12M18 6 6 18" {...STROKE} />
  </Icon>
);
export const PlusIcon = () => (
  <Icon size={30}>
    <Path d="M12 5v14M5 12h14" {...STROKE} strokeWidth={3} />
  </Icon>
);
export const EnterIcon = () => (
  <Icon>
    <Path d="M14 4h5v16h-5M3 12h11M10 8l4 4-4 4" {...STROKE} />
  </Icon>
);
export const BackIcon = () => (
  <Icon>
    <Path d="M15 5l-7 7 7 7" {...STROKE} />
  </Icon>
);
export const CopyIcon = () => (
  <Icon>
    <Rect x={8} y={8} width={12} height={12} rx={2} {...STROKE} />
    <Path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" {...STROKE} />
  </Icon>
);
export const CheckIcon = ({ size = 24 }: { size?: number }) => (
  <Icon size={size}>
    <Path d="M5 12.5l4.5 4.5L19 7" {...STROKE} stroke="#7ee08f" strokeWidth={3} />
  </Icon>
);
export const ShareIcon = () => (
  <Icon>
    <Path d="M12 15V4M8 8l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" {...STROKE} />
  </Icon>
);
export const LeaveIcon = () => (
  <Icon>
    <Path d="M10 4H5v16h5M21 12H10M17 8l4 4-4 4" {...STROKE} />
  </Icon>
);
/** Picking a squad. */
export const PencilIcon = ({ size = 24 }: { size?: number }) => (
  <Icon size={size}>
    <Path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3" {...STROKE} />
  </Icon>
);
/** Ready. */
export const FlagIcon = ({ size = 24, color = '#fff' }: { size?: number; color?: string }) => (
  <Icon size={size}>
    <Path d="M6 21V4" {...STROKE} stroke={color} />
    <Path d="M6 4h11l-2.5 4L17 12H6z" {...STROKE} stroke={color} fill={color} />
  </Icon>
);
/** The match is on. */
export const PlayIcon = ({ size = 24 }: { size?: number }) => (
  <Icon size={size}>
    <Path d="M8 5l11 7-11 7z" {...STROKE} fill="#fff" />
  </Icon>
);
/** The other device has stopped answering. */
export const AwayIcon = ({ size = 24 }: { size?: number }) => (
  <Icon size={size}>
    <Path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0" {...STROKE} strokeWidth={2} />
    <Circle cx={12} cy={19.5} r={1.2} fill="#fff" />
    <Path d="M4 4l16 16" {...STROKE} stroke="#ff8a65" strokeWidth={2.6} />
  </Icon>
);
/** Another match in the same room. */
export const RematchIcon = ({ size = 24 }: { size?: number }) => (
  <Icon size={size}>
    <Path d="M20 11a8 8 0 0 0-14.5-4.5M4 13a8 8 0 0 0 14.5 4.5" {...STROKE} />
    <Path d="M5 3v4h4M19 21v-4h-4" {...STROKE} />
  </Icon>
);
/** Getting back in step with the room. */
export const SyncIcon = ({ size = 24 }: { size?: number }) => (
  <Icon size={size}>
    <Path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3" {...STROKE} strokeWidth={2} />
    <Path d="M18 3v4h-4M6 21v-4h4" {...STROKE} strokeWidth={2} />
  </Icon>
);

export function SeatIcon({ color, filled, you, size = 56 }: { color: string; filled: boolean; you: boolean; size?: number }) {
  return (
    <View
      style={[
        parts.seat,
        { width: size, height: size, borderRadius: size / 2, borderColor: color, backgroundColor: filled ? color : 'transparent' },
      ]}
    >
      <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24">
        <Circle cx={12} cy={8} r={4} fill={filled ? '#fff' : 'none'} stroke="#fff" strokeWidth={1.6} strokeDasharray={filled ? undefined : '2 2'} />
        <Path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill={filled ? '#fff' : 'none'} stroke="#fff" strokeWidth={1.6} strokeDasharray={filled ? undefined : '2 2'} />
      </Svg>
      {you && (
        <Text style={parts.you} numberOfLines={1}>
          あなた
        </Text>
      )}
    </View>
  );
}

export const parts = StyleSheet.create({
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
  row: { flexDirection: 'row', gap: 10 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  seat: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  you: { position: 'absolute', bottom: -16, color: '#fff', fontSize: 10, width: 48, textAlign: 'center' },
});
