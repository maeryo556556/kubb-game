import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Text } from './AppText';
import { CharacterIcon } from './CharacterIcon';
import { CharacterName } from './CharacterName';
import { CHARACTERS, Squad } from '../game/characters';
import { lineup } from '../game/formation';
import { Team } from '../game/rules';
import { Stage } from '../game/stages';
import { CountryFlag } from './CountryFlag';
import { InkastMark } from './HudIcons';
import { Pressable } from './TapPressable';

const TEAMS: readonly Team[] = [0, 1];
/** Diameter of a member's face, ring included, pixels (issue #281). */
const MEMBER_ICON = 30;
/**
 * The widest the card gets, pixels: held to about a phone's width even on a wide screen, so the two teams stay
 * one glance apart instead of spreading to its edges; a little wider in landscape, where the height is short.
 * And the room around it on the screen (the screen's scroll padding), pixels.
 */
export const CARD_MAX_WIDTH = 480;
export const CARD_MAX_WIDTH_LANDSCAPE = 560;
const SCREEN_PADDING = 12;
/** The card's side padding, the gap between the teams, a team's padding, and the gap between a member's parts. */
const CARD_PADDING = 16;
const TEAM_GAP = 10;
const TEAM_PADDING = 8;
const MEMBER_GAP = 6;
/** Width of a member's throwing-order number, and of the inkast mark, pixels. */
const NUMBER = 18;
const MARK = 24;
/** A member's name on one line is never smaller than this, pixels: below it, it takes two lines (issue #286). */
const NAME_ONE_LINE_MIN = 10;

/**
 * The width a member's name has on a screen `screenWidth` pixels wide: a team's half of the card (no wider than
 * the card itself gets, landscape included), less the number, the face and room for the inkast mark, so every
 * name gets the same room whoever throws the inkasts (issue #286). At the card's widest that is 129 pixels
 * upright and 169 in landscape, room for the longest name on one line; narrower, it takes two.
 */
export function nameWidth(screenWidth: number, landscape = false): number {
  const card = Math.min(landscape ? CARD_MAX_WIDTH_LANDSCAPE : CARD_MAX_WIDTH, screenWidth - SCREEN_PADDING * 2);
  const team = (card - CARD_PADDING * 2 - TEAM_GAP) / 2;
  return team - TEAM_PADDING * 2 - NUMBER - MEMBER_ICON - MARK - MEMBER_GAP * 3;
}
/** Team 0 always throws first. */
const ORDER_NAME: Record<Team, string> = { 0: '先手', 1: '後手' };

interface Props {
  squads: Record<Team, Squad>;
  teamName: Record<Team, string>;
  teamColor: Record<Team, string>;
  /** Where the match is played, shown under the title: the place, then its country's flag. */
  stage: Stage;
  onStart: () => void;
  onBack: () => void;
}

/**
 * Both teams side by side before the match (issue #96): each one's members in throwing order, with who
 * throws every kubb in marked. The match starts from here.
 */
export function Lineup({ squads, teamName, teamColor, stage, onStart, onBack }: Props) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const compact = screenWidth > screenHeight;
  const width = nameWidth(screenWidth, compact);
  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <Text style={styles.title}>対戦メンバー</Text>
      <View style={styles.place}>
        <Text style={[styles.sub, styles.placeName]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {stage.place}
        </Text>
        <CountryFlag country={stage.country} />
      </View>
      <View style={styles.teams}>
        {TEAMS.map((team) => (
          <View key={team} style={styles.team} testID={`lineup-${team}`}>
            <View style={[styles.header, { borderBottomColor: teamColor[team] }]}>
              <Text style={[styles.teamName, { color: teamColor[team] }]} numberOfLines={1}>
                {teamName[team]}
              </Text>
              <Text style={styles.orderName}>{ORDER_NAME[team]}</Text>
            </View>
            {lineup(squads[team]).map(({ order, id, inkaster }) => {
              const c = CHARACTERS[id];
              return (
                <View
                  key={id}
                  style={styles.member}
                  accessibilityLabel={`${teamName[team]} ${order}番手 ${c.name}${inkaster ? ' インカスト担当' : ''}`}
                >
                  <Text style={[styles.number, { backgroundColor: teamColor[team] }]}>{order}</Text>
                  <CharacterIcon id={c.id} size={MEMBER_ICON} ring={{ color: c.colors.headwear, width: 2 }} />
                  <CharacterName
                    name={c.name}
                    width={width}
                    height={MEMBER_ICON}
                    max={12}
                    min={NAME_ONE_LINE_MIN}
                    style={[styles.name, { width }]}
                  />
                  {inkaster && <InkastMark style={styles.mark} />}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <InkastMark />
        <Text style={styles.legendText}>インカスト担当</Text>
      </View>
      <View style={styles.row}>
        <Pressable style={styles.button} onPress={onBack}>
          <Text style={styles.buttonText}>メンバーを変える</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.primary]} onPress={onStart}>
          <Text style={styles.buttonText}>試合開始</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardCompact: { paddingVertical: 8, gap: 5, maxWidth: CARD_MAX_WIDTH_LANDSCAPE },
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: CARD_PADDING,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 8,
    // As wide as the screen allows, so each team's names have the room nameWidth gives them.
    width: '100%',
    maxWidth: CARD_MAX_WIDTH,
  },
  title: { color: '#fff', fontSize: 22 },
  sub: { color: '#fff', fontSize: 13, textAlign: 'center' },
  place: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  placeName: { flexShrink: 1 },
  teams: { flexDirection: 'row', gap: TEAM_GAP, alignSelf: 'stretch' },
  team: { flex: 1, gap: 2, padding: TEAM_PADDING, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)' },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 4,
    paddingBottom: 2,
    borderBottomWidth: 2,
  },
  teamName: { fontSize: 15, flexShrink: 1 },
  orderName: { color: 'rgba(255,255,255,0.72)', fontSize: 11 },
  member: { flexDirection: 'row', alignItems: 'center', gap: MEMBER_GAP, minHeight: MEMBER_ICON },
  number: {
    color: '#fff',
    fontSize: 11,
    width: NUMBER,
    height: NUMBER,
    lineHeight: 18,
    borderRadius: 9,
    overflow: 'hidden',
    textAlign: 'center',
  },
  name: { color: '#fff' },
  mark: { marginLeft: 'auto' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { color: 'rgba(255,255,255,0.72)', fontSize: 11 },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16 },
});
