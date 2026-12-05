import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BATON, BATONS_PER_TURN, COURT, PIECES } from '../game/court';

/** A spot on the court in metres, seen from the player: -Z is the opponent's half, at the top. */
interface Spot {
  x: number;
  z: number;
}

/** A top-down sketch of the court. */
interface CourtSketch {
  kind: 'court';
  /** Whether the opponent's baseline kubbs are still standing. */
  opponentBase: boolean;
  /** Field kubbs thrown into the opponent's half. */
  field?: readonly Spot[];
  /** Field kubbs left standing in the player's own half, which move the throwing line up. */
  ownField?: readonly Spot[];
  king: 'standing' | 'target' | 'foul';
  /** Batons flying from the player's line to these spots. */
  throws?: readonly Spot[];
}
type Figure = CourtSketch | { kind: 'pieces' };

interface Page {
  title: string;
  lines: readonly string[];
  figure?: Figure;
}

const PAGES: readonly Page[] = [
  {
    title: 'Kubb の目的',
    lines: [
      'Kubb（クッブ）はスウェーデン生まれの、木の棒を投げて木の駒を倒すゲームです。',
      '2チームが向かい合い、相手の陣地に立っている「クッブ」をバトンで倒していきます。',
      '相手陣地のクッブを全部倒したあとに、真ん中の「キング」を倒したチームの勝ちです。',
    ],
    figure: { kind: 'court', opponentBase: true, king: 'standing', throws: [{ x: -1, z: -4 }] },
  },
  {
    title: '駒の説明',
    lines: [
      'クッブ：倒す的。両チームのベースライン（いちばん奥の線）に5本ずつ並んでいます。',
      'キング：コートの真ん中に1本だけある、王冠つきの大きな駒。最後に倒します。',
      `バトン：投げる棒。1ターンに${BATONS_PER_TURN}本投げます。このゲームでは${BATONS_PER_TURN}人のチームが1人1本ずつ投げます。`,
      'バトンは縦に回るように、下から（アンダースローで）投げます。',
    ],
    figure: { kind: 'pieces' },
  },
  {
    title: 'ターンの流れ',
    lines: [
      '① インカスト：前のターンに自分のクッブが倒されていたら、まずそれを相手の陣地へ投げ入れます。',
      `② バトンを投げる：自陣のベースラインの後ろから、相手陣地のクッブを狙って${BATONS_PER_TURN}本投げます。`,
      '③ 倒したクッブは、ターンが終わるまでそのまま置いておきます。',
      '④ バトンを投げ終わったら、相手のターンになります。これを交互にくり返します。',
    ],
    figure: {
      kind: 'court',
      opponentBase: true,
      king: 'standing',
      throws: [
        { x: -2, z: -4 },
        { x: 0, z: -4 },
        { x: 1, z: -4 },
      ],
    },
  },
  {
    title: 'インカストとフィールドクッブ',
    lines: [
      '自分のクッブが倒されたら、次の自分のターンのはじめに、そのクッブを相手陣地（センターラインから相手のベースラインまで）へ投げ入れます。これが「インカスト」です。',
      '投げ入れたクッブは止まった場所に立てられ、「フィールドクッブ」になります。外れたら1回だけ投げ直し。2回とも外れると、センターラインからバトン1本分の所に置かれます。',
      'フィールドクッブが立っている間は、ベースラインのクッブを倒しても数えられず、立て直されます。先にフィールドクッブを倒しましょう。',
      '相手が自分の陣地のフィールドクッブを倒しきれなかったら、次のターンはそのうちセンターラインにいちばん近いクッブの位置（アドバンテージライン）から投げられます。',
    ],
    figure: {
      kind: 'court',
      opponentBase: true,
      field: [
        { x: -1.2, z: -1.4 },
        { x: 0.8, z: -2.2 },
      ],
      ownField: [{ x: 1.5, z: 2.2 }],
      king: 'standing',
      throws: [{ x: -1.2, z: -1.4 }],
    },
  },
  {
    title: 'キングと反則',
    lines: [
      'キングを狙えるのは、相手陣地のクッブ（フィールドクッブもベースラインのクッブも）を全部倒したあとだけです。',
      'クッブが1本でも残っているのにキングを倒してしまうと反則。その場で相手チームの勝ちになります。',
      'クッブの近くを狙うときは、バトンがキングに当たらないように気をつけましょう。',
    ],
    figure: { kind: 'court', opponentBase: true, field: [{ x: 1, z: -1.8 }], king: 'foul', throws: [{ x: 0, z: 0 }] },
  },
  {
    title: '勝ち方',
    lines: [
      '相手陣地のクッブを全部倒したら、残りのバトンでキングを倒しましょう。倒せたら勝ちです！',
      'コツ：バトンを残したまま全部のクッブを倒せるよう、フィールドクッブはなるべく1か所に固めて投げ入れ、1本で何本もまとめて倒しましょう。',
    ],
    figure: { kind: 'court', opponentBase: false, king: 'target', throws: [{ x: 0, z: 0 }] },
  },
  {
    title: 'このゲームでの操作',
    lines: [
      '画面を上へ引っ張ると、引っ張った長さでパワー、左右の傾きで向きが決まります。指を離すと投げます。',
      '投げる人を左右にドラッグすると、ベースライン沿いに立ち位置を変えられます。',
      '射角ボタンで、低く転がすか高く山なりに投げるかを決められます。',
      'インカストも同じ操作で、クッブを相手陣地へ投げ入れます。',
    ],
  },
];

interface Props {
  onClose: () => void;
}

/** "ルールを学ぶ": the rules of Kubb, one page at a time. Closing returns to the screen it was opened from. */
export function RulesTutorial({ onClose }: Props) {
  const [index, setIndex] = useState(0);
  const page = PAGES[index];
  const last = index === PAGES.length - 1;
  return (
    <View style={styles.card}>
      <Text style={styles.step}>
        ルールを学ぶ {index + 1} / {PAGES.length}
      </Text>
      <Text style={styles.title}>{page.title}</Text>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {page.figure && (
          <View style={styles.figure}>
            {page.figure.kind === 'pieces' ? <PiecesFigure /> : <CourtFigure sketch={page.figure} />}
          </View>
        )}
        {page.lines.map((line) => (
          <Text key={line} style={styles.line}>
            {line}
          </Text>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {PAGES.map((p, i) => (
          <Pressable key={p.title} onPress={() => setIndex(i)} hitSlop={6}>
            <View style={[styles.dot, i === index && styles.dotOn]} />
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        {index === 0 ? (
          <Pressable style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>閉じる</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.button} onPress={() => setIndex(index - 1)}>
            <Text style={styles.buttonText}>前へ</Text>
          </Pressable>
        )}
        <Pressable style={[styles.button, styles.primary]} onPress={last ? onClose : () => setIndex(index + 1)}>
          <Text style={styles.buttonText}>{last ? 'おわり' : '次へ'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Pixels per metre in the court sketch. */
const PX = 19;
const COURT_W = COURT.width * PX;
const COURT_H = COURT.length * PX;
const KUBB_PX = 9;
const KING_PX = 13;
const COLORS = {
  grass: '#5d9b45',
  line: '#ffffff',
  kubb: '#d9b77a',
  field: '#f08a3c',
  king: '#ffd54a',
  baton: '#8a5a32',
  foul: '#e53935',
} as const;

const toPx = ({ x, z }: Spot) => ({ left: (x + COURT.width / 2) * PX, top: (z + COURT.length / 2) * PX });

function Piece({ at, size, color, ring }: { at: Spot; size: number; color: string; ring?: string }) {
  const { left, top } = toPx(at);
  return (
    <View
      style={[
        styles.piece,
        { left: left - size / 2, top: top - size / 2, width: size, height: size, backgroundColor: color },
        ring !== undefined && { borderColor: ring, borderWidth: 2 },
      ]}
    />
  );
}

/** A dotted path from the middle of the player's baseline to `to`. */
function Throw({ to }: { to: Spot }) {
  const from = { x: 0, z: COURT.length / 2 + 0.6 };
  const a = toPx(from);
  const b = toPx(to);
  const length = Math.hypot(b.left - a.left, b.top - a.top);
  const angle = Math.atan2(b.top - a.top, b.left - a.left);
  return (
    <View
      style={[
        styles.throw,
        {
          left: (a.left + b.left) / 2 - length / 2,
          top: (a.top + b.top) / 2 - 1,
          width: length,
          transform: [{ rotate: `${angle}rad` }],
        },
      ]}
    />
  );
}

function CourtFigure({ sketch }: { sketch: CourtSketch }) {
  const base = PIECES.filter((p) => p.kind === 'kubb');
  const throwLineZ = sketch.ownField ? Math.min(...sketch.ownField.map((s) => s.z)) : null;
  return (
    <View style={styles.courtRow}>
      <View style={{ width: COURT_W, height: COURT_H + 22 }}>
        <View style={[styles.court, { width: COURT_W, height: COURT_H }]}>
          <View style={[styles.centreLine, { top: COURT_H / 2 }]} />
          {throwLineZ !== null && <View style={[styles.advantage, { top: toPx({ x: 0, z: throwLineZ }).top }]} />}
        </View>
        {sketch.throws?.map((to, i) => <Throw key={i} to={to} />)}
        {base.map((p) =>
          p.team === 1 && !sketch.opponentBase ? null : (
            <Piece key={p.id} at={{ x: p.x, z: p.z }} size={KUBB_PX} color={COLORS.kubb} />
          ),
        )}
        {sketch.field?.map((at, i) => <Piece key={`f${i}`} at={at} size={KUBB_PX} color={COLORS.field} />)}
        {sketch.ownField?.map((at, i) => <Piece key={`o${i}`} at={at} size={KUBB_PX} color={COLORS.field} />)}
        <Piece
          at={{ x: 0, z: 0 }}
          size={KING_PX}
          color={COLORS.king}
          ring={sketch.king === 'standing' ? undefined : sketch.king === 'foul' ? COLORS.foul : '#ffffff'}
        />
        <View style={[styles.thrower, { left: COURT_W / 2 - 6, top: COURT_H + 6 }]} />
      </View>
      <View style={styles.legend}>
        <Text style={styles.legendHead}>相手陣地</Text>
        <Legend color={COLORS.kubb} label="クッブ" />
        {(sketch.field || sketch.ownField) && <Legend color={COLORS.field} label="フィールドクッブ" />}
        <Legend color={COLORS.king} label="キング" size={KING_PX} />
        {sketch.throws && <Legend color={COLORS.baton} label="バトンの狙い" line />}
        {throwLineZ !== null && <Legend color={COLORS.king} label="アドバンテージライン" line />}
        {sketch.king === 'foul' && <Text style={[styles.legendText, { color: '#ff8a80' }]}>× クッブが残っているので反則</Text>}
        {sketch.king === 'target' && <Text style={[styles.legendText, { color: '#ffe082' }]}>◎ クッブがないので狙える</Text>}
        <Text style={[styles.legendHead, styles.legendFoot]}>自陣（ここから投げる）</Text>
      </View>
    </View>
  );
}

function Legend({ color, label, size = KUBB_PX, line = false }: { color: string; label: string; size?: number; line?: boolean }) {
  return (
    <View style={styles.legendRow}>
      <View style={line ? [styles.legendLine, { backgroundColor: color }] : { width: size, height: size, backgroundColor: color }} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

/** The three kinds of piece side by side, at the same scale. */
function PiecesFigure() {
  const scale = 260;
  return (
    <View style={styles.pieces}>
      <View style={styles.pieceCol}>
        <View style={{ width: 0.07 * scale, height: 0.15 * scale, backgroundColor: COLORS.kubb }} />
        <Text style={styles.legendText}>クッブ ×10</Text>
      </View>
      <View style={styles.pieceCol}>
        <View style={styles.crown}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.crownPoint} />
          ))}
        </View>
        <View style={{ width: 0.09 * scale, height: 0.27 * scale, backgroundColor: COLORS.king }} />
        <Text style={styles.legendText}>キング ×1</Text>
      </View>
      <View style={styles.pieceCol}>
        <View
          style={{
            width: BATON.radius * 2 * scale,
            height: BATON.length * scale,
            borderRadius: BATON.radius * scale,
            backgroundColor: COLORS.baton,
          }}
        />
        <Text style={styles.legendText}>バトン ×{BATONS_PER_TURN}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,20,20,0.9)',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 8,
    width: '92%',
    maxWidth: 420,
    maxHeight: '88%',
  },
  step: { color: '#ffb48a', fontSize: 12, fontWeight: '700' },
  title: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'center' },
  body: { alignSelf: 'stretch', flexGrow: 0 },
  bodyContent: { gap: 8 },
  line: { color: '#fff', fontSize: 14, lineHeight: 21 },
  figure: { alignItems: 'center', paddingVertical: 4 },
  courtRow: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  court: { backgroundColor: COLORS.grass, borderWidth: 2, borderColor: COLORS.line },
  centreLine: { position: 'absolute', left: 0, right: 0, height: 0, borderTopWidth: 1, borderColor: COLORS.line, borderStyle: 'dashed' },
  advantage: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: COLORS.king },
  piece: { position: 'absolute', borderRadius: 2 },
  throw: { position: 'absolute', height: 0, borderTopWidth: 2, borderColor: COLORS.baton, borderStyle: 'dashed' },
  thrower: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: '#e0662f' },
  legend: { justifyContent: 'flex-start', gap: 6, paddingVertical: 2, flexShrink: 1 },
  legendHead: { color: '#ccc', fontSize: 12, fontWeight: '700' },
  legendFoot: { marginTop: 'auto' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendLine: { width: 14, height: 3 },
  legendText: { color: '#fff', fontSize: 12 },
  pieces: { flexDirection: 'row', alignItems: 'flex-end', gap: 28, paddingVertical: 6 },
  pieceCol: { alignItems: 'center', gap: 6 },
  crown: { flexDirection: 'row', gap: 2, marginBottom: -1 },
  crownPoint: { width: 6, height: 6, backgroundColor: COLORS.king, transform: [{ rotate: '45deg' }] },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotOn: { backgroundColor: '#e0662f' },
  row: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  primary: { backgroundColor: '#e0662f' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
