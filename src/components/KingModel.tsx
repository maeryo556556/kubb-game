import { KING_SIZE } from '../game/court';

const { w, h } = KING_SIZE;
const BOTTOM = -h / 2;

/**
 * Bands of the king from the ground up, as [width, height]: a plinth, the long body, a collar, the
 * narrow neck and the head. Each is a square post centred on the king's axis.
 */
const BANDS: readonly [number, number][] = [
  [w, 0.025],
  [w * 0.86, 0.185],
  [w, 0.012],
  [w * 0.66, 0.02],
  [w, 0.033],
];
const BANDS_HEIGHT = BANDS.reduce((sum, [, bh]) => sum + bh, 0);
/** The crown's points stand on the four corners of the head; the notches between them are cut away. */
const POINT = { size: w * 0.3, height: h - BANDS_HEIGHT };
/** Each band stacked on the one below it, from the base up. */
const bands: { bw: number; bh: number; centre: number }[] = [];
let y = BOTTOM;
for (const [bw, bh] of BANDS) {
  bands.push({ bw, bh, centre: y + bh / 2 });
  y += bh;
}

/**
 * A Kubb king: a square post with a plinth, a waist below the head and a crown of four corner points.
 * Drawn about its centre to fit the KING_SIZE box the physics uses.
 */
export function KingModel({ color }: { color: string }) {
  const corner = (w - POINT.size) / 2;
  return (
    <>
      {bands.map(({ bw, bh, centre }) => (
        <mesh key={centre} position-y={centre}>
          <boxGeometry args={[bw, bh, bw]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * corner, y + POINT.height / 2, sz * corner]}>
            <boxGeometry args={[POINT.size, POINT.height, POINT.size]} />
            <meshStandardMaterial color={color} />
          </mesh>
        )),
      )}
    </>
  );
}
