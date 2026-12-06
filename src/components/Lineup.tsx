import { StyleSheet, Text, View } from 'react-native';

import { CHARACTERS, Squad } from '../game/characters';
import { lineup } from '../game/formation';
import { Team } from '../game/rules';
import { Stage } from '../game/stages';
import { CountryFlag } from './CountryFlag';
import { InkastMark } from './HudIcons';
import { Pressable } from './TapPressable';

const TEAMS: readonly Team[] = [0, 1];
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
  return (
    <View style={styles.card}>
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
              {/* 2人対戦 already names the teams 先手 and 後手. */}
              {teamName[team] !== ORDER_NAME[team] && <Text style={styles.orderName}>{ORDER_NAME[team]}</Text>}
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
                  <View style={[styles.swatch, { backgroundColor: c.colors.body, borderColor: c.colors.headwear }]} />
                  {/* The longest name, やきゅうせんしゅ, takes a second line rather than being cut. */}
                  <Text style={styles.name} numberOfLines={2}>
                    {c.name}
                  </Text>
                  {inkaster && <InkastMark style={styles.mark} />}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <InkastMark />
        <Text style={styles.legendText}>インカスト担当（クッブを投げ入れる人）</Text>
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
  card: {
    backgroundColor: 'rgba(20,20,20,0.85)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    maxWidth: 380,
  },
  title: { color: '#fff', fontSize: 22, fontWeight: '900' },
  sub: { color: '#fff', fontSize: 13, textAlign: 'center' },
  place: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  placeName: { flexShrink: 1 },
  teams: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  team: { flex: 1, gap: 4, padding: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)' },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 4,
    paddingBottom: 4,
    marginBottom: 2,
    borderBottomWidth: 2,
  },
  teamName: { fontSize: 15, fontWeight: '900', flexShrink: 1 },
  orderName: { color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '700' },
  member: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  number: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    width: 18,
    height: 18,
    lineHeight: 18,
    borderRadius: 9,
    overflow: 'hidden',
    textAlign: 'center',
  },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: 3 },
  name: { color: '#fff', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  mark: { marginLeft: 'auto' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { color: 'rgba(255,255,255,0.72)', fontSize: 11 },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
