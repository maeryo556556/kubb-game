// The slugger, in the low-poly look (issue #161's colors, remade for issue #179): a royal blue cap with a curved peak
// and no emblem, eye black, a white jersey with blue piping and a number front and back, a navy belt, a blue undershirt
// under short sleeves, a glove on the free hand, blue socks under white trousers, and navy spikes. Coordinates are as
// in the other thrower parts.

import { Character } from '../../game/characters';
import { ArmRing, Band, Ears, NeckBand, OnBack, OnFront, Shoe, TORSO_TURN } from './clothes';
import { Faceted } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const EYE = { x: r * 0.36, y: -r * 0.12 } as const;
const EYE_BLACK = '#1a1a1a';
const BUTTON = '#e0e0e0';
const GLOVE = '#8b4a1e';
const LACE = '#5a2e12';
const SOLE = '#f4f4f4';

/** Eye black under each eye. */
export function SluggerEyeBlack() {
  return (
    <>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * EYE.x, EYE.y, -Math.sqrt(r * r - EYE.x * EYE.x - EYE.y * EYE.y) - 0.002]}>
          <boxGeometry args={[r * 0.3, r * 0.08, r * 0.04]} />
          <Faceted color={EYE_BLACK} />
        </mesh>
      ))}
    </>
  );
}

/** A cap of six panels with a button on top and a curved peak, plain at the front, over short hair. */
export function SluggerCap({ character }: { character: Character }) {
  const { headwear, hair } = character.colors;
  return (
    <>
      <mesh>
        <sphereGeometry args={[r * 1.04, 8, 4, 0, Math.PI, Math.PI * 0.3, Math.PI * 0.42]} />
        <Faceted color={hair} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.93, r * 0.12, -r * 0.16]} rotation-y={side * 0.3}>
          <boxGeometry args={[r * 0.14, r * 0.34, r * 0.3]} />
          <Faceted color={hair} />
        </mesh>
      ))}
      <Ears character={character} />
      <mesh position-y={r * 0.26}>
        <sphereGeometry args={[r * 1.12, 8, 3, TORSO_TURN, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={headwear} />
      </mesh>
      <mesh position-y={r * 1.32}>
        <cylinderGeometry args={[r * 0.12, r * 0.14, r * 0.07, 6]} />
        <Faceted color={headwear} />
      </mesh>
      {/* The peak: half a disc out in front, curved down at its sides in three pieces. */}
      <group position={[0, r * 0.4, -r * 0.62]} rotation-x={-0.12}>
        <mesh>
          <cylinderGeometry args={[r * 0.82, r * 0.82, r * 0.07, 6, 1, false, Math.PI * 0.75, Math.PI / 2]} />
          <Faceted color={headwear} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} rotation-z={-side * 0.22}>
            <cylinderGeometry args={[r * 0.8, r * 0.8, r * 0.07, 3, 1, false, side > 0 ? Math.PI * 0.5 : Math.PI * 1.25, Math.PI / 4]} />
            <Faceted color={headwear} />
          </mesh>
        ))}
      </group>
    </>
  );
}

/** A "1" in blue piping, `size` m tall. */
function JerseyNumber({ size, color }: { size: number; color: string }) {
  return (
    <>
      <mesh>
        <boxGeometry args={[size * 0.2, size, 0.008]} />
        <Faceted color={color} />
      </mesh>
      <mesh position={[-size * 0.14, size * 0.36, 0]} rotation-z={-0.7}>
        <boxGeometry args={[size * 0.18, size * 0.3, 0.008]} />
        <Faceted color={color} />
      </mesh>
      <mesh position-y={-size * 0.45}>
        <boxGeometry args={[size * 0.55, size * 0.12, 0.008]} />
        <Faceted color={color} />
      </mesh>
    </>
  );
}

/** A buttoned jersey with blue piping down the front and round the collar, a number front and back, and a navy belt. */
export function SluggerOutfit({ character }: { character: Character }) {
  const { trim, legs, shoes } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  const chest = TORSO.bottom + TORSO.height * 0.62;
  return (
    <>
      <NeckBand color={trim} />
      <OnFront character={character} y={chest - 0.02} lift={0.002}>
        <mesh>
          <boxGeometry args={[0.02, 0.26, 0.008]} />
          <Faceted color={trim} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0.022, 0.08 - i * 0.08, -0.002]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.01, 0.01, 0.008, 5]} />
            <Faceted color={BUTTON} />
          </mesh>
        ))}
      </OnFront>
      {/* The front's piping opens in a short V under the collar. */}
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.025} y={top - 0.06} lift={0.002}>
          <mesh rotation-z={side * 0.45}>
            <boxGeometry args={[0.018, 0.08, 0.008]} />
            <Faceted color={trim} />
          </mesh>
        </OnFront>
      ))}
      <OnFront character={character} x={-0.12} y={chest + 0.02} lift={0.004}>
        <JerseyNumber size={0.1} color={trim} />
      </OnFront>
      <OnBack character={character} y={chest} lift={0.004}>
        <group rotation-y={Math.PI}>
          <JerseyNumber size={0.18} color={trim} />
        </group>
      </OnBack>
      {/* White trousers up to a navy belt, with a silver buckle. */}
      <mesh position-y={TORSO.bottom + 0.015} scale={[1, 1, 0.85]}>
        <cylinderGeometry args={[0.215, 0.2, 0.08, 8, 1, false, TORSO_TURN]} />
        <Faceted color={legs} />
      </mesh>
      <Band character={character} y={TORSO.bottom + 0.07} height={0.045} color={shoes} />
      <OnFront character={character} y={TORSO.bottom + 0.07} lift={0.012}>
        <mesh>
          <boxGeometry args={[0.045, 0.035, 0.008]} />
          <Faceted color={BUTTON} />
        </mesh>
      </OnFront>
    </>
  );
}

/** A short sleeve piped in blue over a blue undershirt, and a glove on the free hand. */
export function SluggerArm({ character, side }: { character: Character; side: -1 | 1 }) {
  const { body, trim } = character.colors;
  const sleeve = ARM.length * 0.4;
  return (
    <>
      <mesh position-y={-sleeve / 2}>
        <cylinderGeometry args={[ARM.radius * 1.18, ARM.radius * 1.25, sleeve, 6]} />
        <Faceted color={body} />
      </mesh>
      <ArmRing along={0.4} color={trim} height={0.022} grow={1.3} />
      <mesh position-y={-(sleeve + ARM.length * 0.92) / 2}>
        <cylinderGeometry args={[ARM.radius * 1.02, ARM.radius * 0.92, ARM.length * 0.92 - sleeve, 6]} />
        <Faceted color={trim} />
      </mesh>
      {side === -1 && (
        <group position={[0, -ARM.length - 0.01, -0.01]}>
          <mesh scale={[0.75, 1.1, 1]}>
            <sphereGeometry args={[ARM.hand * 1.5, 7, 5]} />
            <Faceted color={GLOVE} />
          </mesh>
          {/* The webbing between thumb and fingers, the thumb, and laces round the rim. */}
          <mesh position={[0, -0.05, -0.06]} rotation-x={0.4}>
            <boxGeometry args={[0.06, 0.06, 0.012]} />
            <Faceted color={LACE} />
          </mesh>
          <mesh position={[0, 0.02, -0.08]} rotation-x={0.5} scale={[0.7, 1.4, 0.7]}>
            <sphereGeometry args={[0.03, 5, 3]} />
            <Faceted color={GLOVE} />
          </mesh>
          <mesh position-y={0.07}>
            <cylinderGeometry args={[ARM.hand * 0.95, ARM.hand * 1.05, 0.02, 6]} />
            <Faceted color={LACE} />
          </mesh>
        </group>
      )}
    </>
  );
}

/** Blue socks pulled up to below the knee, under the white trousers. */
export function SluggerLeg({ character }: { character: Character }) {
  return (
    <mesh position-y={0.14}>
      <cylinderGeometry args={[LEG.radius * 1.04, LEG.radius * 1.0, 0.18, 6]} />
      <Faceted color={character.colors.trim} />
    </mesh>
  );
}

export const SluggerShoe = ({ character }: { character: Character }) => <Shoe color={character.colors.shoes} sole={SOLE} />;
