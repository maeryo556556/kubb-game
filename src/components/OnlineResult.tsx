// The end of an online match (issue #283, stage 4): who won is shown by the result card around this; here are the
// rematch and leaving. Both have to ask for a rematch: each side's wish shows on the other's screen, and the second
// starts the next match's team select in the same room (rematch.ts). Leaving closes the room for both.

import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { AwayIcon, CheckIcon, DIM_BUTTON, IconButton, LEAVE_BUTTON, LeaveIcon, RematchIcon, SEAT_COLOR, online, parts } from './OnlineParts';
import { Peer } from '../online/presence';
import { withRematch } from '../online/rematch';
import { Room, Seat, otherSeat } from '../online/room';

interface Props {
  room: Room;
  seat: Seat;
  peer: Peer;
  onLeave: () => void;
}

export function OnlineResult({ room, seat, peer, onLeave }: Props) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const mine = room.rematch[seat];
  const theirs = room.rematch[otherSeat(seat)];
  const gone = peer === 'left';

  function ask(want: boolean) {
    setBusy(true);
    online()
      .then(({ changeRoom }) => changeRoom(room.code, (r) => withRematch(r, seat, want)))
      .then(
        () => setFailed(false),
        () => setFailed(true),
      )
      .finally(() => setBusy(false));
  }

  return (
    <View style={parts.section}>
      <View style={styles.peer} testID={`rematch-them-${gone ? 'left' : peer === 'away' ? 'away' : theirs ? 'yes' : 'no'}`}>
        {gone || peer === 'away' ? (
          <AwayIcon size={18} />
        ) : theirs ? (
          <RematchIcon size={18} />
        ) : (
          <ActivityIndicator color="#687887" size="small" />
        )}
        <Text style={styles.small}>{gone ? '相手は退出しました' : peer === 'away' ? '相手の接続待ち' : theirs ? '相手：再戦OK' : '相手：考え中'}</Text>
      </View>
      <View style={parts.row}>
        {mine ? (
          <IconButton label="取消" color={DIM_BUTTON} onPress={() => ask(false)} disabled={busy || gone}>
            <CheckIcon />
          </IconButton>
        ) : (
          <IconButton label="再戦" color={SEAT_COLOR[seat]} onPress={() => ask(true)} disabled={busy || gone}>
            <RematchIcon />
          </IconButton>
        )}
        <IconButton label="メニュー" color={LEAVE_BUTTON} onPress={onLeave}>
          <LeaveIcon />
        </IconButton>
      </View>
      {failed && <Text style={styles.small}>! 接続できません</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  peer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { color: '#4a5a68', fontSize: 12 },
});
