import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { CHARACTERS, Character, Squad } from '../game/characters';
import { Team } from '../game/court';
import { MemberRef, lineup, sameMember } from '../game/formation';
import { InkastMark } from './HudIcons';
import { StatsBars } from './StatsBars';
import { Pressable } from './TapPressable';

const TEAMS: readonly Team[] = [0, 1];
const WOOD = '#d9b77a';
/** Diameter of a member's icon on the card, pixels; the touch area reaches further through hitSlop. */
const ICON = 22;
const CARD_WIDTH = 248;

/** A character as a round chip of their colors: their clothes, ringed in their headwear's color. */
export function MemberSwatch({ character, size }: { character: Character; size: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: Math.max(2, size / 5),
        backgroundColor: character.colors.body,
        borderColor: character.colors.headwear,
      }}
    />
  );
}

/** Three rising bars: the sign on the thrower's HUD chip that it opens their ratings. */
function RatingsGlyph() {
  return (
    <View style={styles.glyph}>
      {[5, 8, 11].map((h) => (
        <View key={h} style={[styles.glyphBar, { height: h }]} />
      ))}
    </View>
  );
}

/**
 * The thrower in the HUD (issue #225): their colors and name, which a tap or a long press opens or closes their ratings
 * card with. It sits on the HUD, above the pull layer, so pressing it never starts a throw.
 */
export function ThrowerChip({
  character,
  open,
  onToggle,
}: {
  character: Character;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      style={[styles.chip, open && styles.chipOpen]}
      onPress={onToggle}
      onLongPress={onToggle}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`${character.name}の能力値`}
      accessibilityState={{ expanded: open }}
      testID="thrower-chip"
    >
      <MemberSwatch character={character} size={14} />
      <Text style={styles.chipName} numberOfLines={1}>
        {character.name}
      </Text>
      <RatingsGlyph />
    </Pressable>
  );
}

interface Props {
  teams: Record<Team, Squad>;
  teamName: Record<Team, string>;
  teamColor: Record<Team, string>;
  /** The member whose ratings are shown. */
  shown: MemberRef;
  /** Whoever is throwing, marked with a baton under their icon. */
  thrower: MemberRef;
  onPick: (member: MemberRef) => void;
  onClose: () => void;
}

/**
 * A member's ratings during a match (issue #225), as the team select shows them: six bars without numbers, their range
 * and their favorite ground. Above them, a row of icons per team in throwing order picks whose ratings are shown; the
 * thrower's has a baton under it and the inkaster's the inkast mark. It does not pause the match: pulling anywhere off
 * it still throws.
 */
export function MatchRatings({ teams, teamName, teamColor, shown, thrower, onPick, onClose }: Props) {
  const character = CHARACTERS[teams[shown.team][shown.member]];
  const color = teamColor[shown.team];
  return (
    <View style={styles.card} testID="match-ratings">
      <View style={styles.header}>
        <MemberSwatch character={character} size={16} />
        <Text style={[styles.name, { color }]} numberOfLines={1}>
          {character.name}
        </Text>
        <Pressable
          style={styles.close}
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="閉じる"
        >
          <View style={[styles.cross, { transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.cross, { transform: [{ rotate: '-45deg' }] }]} />
        </Pressable>
      </View>
      <StatsBars name={character.name} stats={character.stats} color={color} />
      <View style={styles.rosters}>
        {TEAMS.map((team) => (
          <View key={team} style={styles.roster} accessibilityLabel={teamName[team]}>
            <View style={[styles.teamDot, { backgroundColor: teamColor[team] }]} />
            {lineup(teams[team]).map(({ id, order, inkaster }, member) => {
              const c = CHARACTERS[id];
              const at = { team, member };
              const selected = sameMember(at, shown);
              return (
                <Pressable
                  key={order}
                  style={[styles.member, selected && { borderColor: teamColor[team] }]}
                  onPress={() => onPick(at)}
                  hitSlop={3}
                  accessibilityRole="button"
                  accessibilityLabel={`${teamName[team]} ${order}番手 ${c.name}`}
                  accessibilityState={{ selected }}
                >
                  <MemberSwatch character={c} size={ICON - 8} />
                  {inkaster && <InkastMark style={styles.inkast} />}
                  {sameMember(at, thrower) && <View style={styles.baton} />}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 5,
    paddingRight: 6,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    cursor: 'pointer',
  },
  chipOpen: { backgroundColor: 'rgba(255,255,255,0.3)' },
  chipName: { color: 'rgba(255,255,255,0.85)', fontSize: 13, flexShrink: 1 },
  glyph: { flexDirection: 'row', alignItems: 'flex-end', gap: 1.5, height: 11 },
  glyphBar: { width: 2.5, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.85)' },
  card: {
    width: CARD_WIDTH,
    backgroundColor: 'rgba(16,22,30,0.82)',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 14, flex: 1 },
  close: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  cross: { position: 'absolute', width: 14, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.8)' },
  rosters: {
    gap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.18)',
    paddingTop: 6,
  },
  roster: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  teamDot: { width: 8, height: 8, borderRadius: 4, marginRight: 2 },
  member: {
    width: ICON + 4,
    height: ICON + 4,
    borderRadius: (ICON + 4) / 2,
    borderWidth: 2,
    borderColor: 'transparent',
    // A faint disc behind each icon, so members dressed in dark colors still show on the dark card.
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inkast: { position: 'absolute', top: -2, right: -2, transform: [{ scale: 0.75 }] },
  baton: { position: 'absolute', bottom: -3, width: 12, height: 3, borderRadius: 1.5, backgroundColor: WOOD },
});
