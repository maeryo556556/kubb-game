import { StyleSheet, View } from 'react-native';

import { Text } from './AppText';
import { CharacterIcon } from './CharacterIcon';
import { CHARACTERS, Character, Squad } from '../game/characters';
import { Team } from '../game/court';
import { MemberRef, lineup, sameMember } from '../game/formation';
import { InkastMark } from './HudIcons';
import { StatsBars } from './StatsBars';
import { Pressable } from './TapPressable';

const TEAMS: readonly Team[] = [0, 1];
const WOOD = '#d9b77a';
/**
 * Diameter of a member's face on the card, pixels; the touch area reaches further through hitSlop. The faces in the HUD
 * chip and the card's header are as tall as the text beside them, so neither row grows (issue #281).
 */
const ICON = 24;
const CHIP_ICON = 22;
/** The ring round the chip's face, which lights up while its card is open. */
const CHIP_RING = 1;
const HEADER_ICON = 22;
const CARD_WIDTH = 248;

/**
 * The thrower in the HUD (issue #225): their face, which a tap or a long press opens or closes their ratings card with.
 * No name, so the chip is as wide for every character and never pushes the turn labels about (issue #292); the card
 * names them. Just the face: a mark beside it read as signal bars (issue #294). It sits on the HUD, above the pull
 * layer, so pressing it never starts a throw.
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
      // The chip is 24 px across; the slop takes its touch area to 44.
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`${character.name}の能力値`}
      accessibilityState={{ expanded: open }}
      testID="thrower-chip"
    >
      <CharacterIcon id={character.id} size={CHIP_ICON} />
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
        <CharacterIcon id={character.id} size={HEADER_ICON} />
        <Text style={[styles.name, { color }]} numberOfLines={1}>
          {character.name}
        </Text>
        <Pressable
          style={styles.close}
          onPress={onClose}
          // The cross is 18 px across; the slop takes its touch area to 44.
          hitSlop={13}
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
                  // The face's ring is 32 px across; the slop takes its touch area to 44.
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`${teamName[team]} ${order}番手 ${c.name}`}
                  accessibilityState={{ selected }}
                >
                  <CharacterIcon id={c.id} size={ICON} />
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
    padding: CHIP_RING,
    borderRadius: CHIP_ICON / 2 + CHIP_RING,
    backgroundColor: 'rgba(255,255,255,0.12)',
    cursor: 'pointer',
  },
  chipOpen: { backgroundColor: 'rgba(255,255,255,0.3)' },
  card: {
    width: CARD_WIDTH,
    backgroundColor: 'rgba(16,22,30,0.82)',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 14, flex: 1 },
  close: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  cross: { position: 'absolute', width: 14, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.8)' },
  rosters: {
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.18)',
    paddingTop: 4,
  },
  roster: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  teamDot: { width: 8, height: 8, borderRadius: 4, marginRight: 2 },
  member: {
    width: ICON + 8,
    height: ICON + 8,
    borderRadius: (ICON + 8) / 2,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inkast: { position: 'absolute', top: -2, right: -2, transform: [{ scale: 0.75 }] },
  baton: { position: 'absolute', bottom: -3, width: 12, height: 3, borderRadius: 1.5, backgroundColor: WOOD },
});
