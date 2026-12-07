// The macho man, in the low-poly look (issue #179): a flat-top haircut under a red sweatband, a wide toothy grin, a bare
// tanned torso with pecs, a six-pack and a broad neck, a gold champion's belt over red trunks, big shoulders and biceps,
// wristbands, calves, and high-top sneakers. Coordinates are as in the other thrower parts.

import { Color } from 'three';

import { Character } from '../../game/characters';
import { ArmRing, Band, Ears, OnBack, OnFront } from './clothes';
import { Faceted } from './lowPoly';
import { ARM, HALF_WIDTH, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const TRUNKS = '#c62828';
const TRUNKS_EDGE = '#ffffff';
const GEM = '#d93a3a';
const TEETH = '#ffffff';
const MOUTH = '#5a1e1e';
const SOCK = '#ffffff';
const SOLE = '#f2f2f2';

/** The skin a shade darker, for the muscles' edges, so they read against the skin round them. */
const shaded = (skin: string) => `#${new Color(skin).multiplyScalar(0.88).getHexString()}`;

/** A flat-topped crew cut, short at the sides and back, with a sweatband round the forehead. */
export function MachoFlatTop({ character }: { character: Character }) {
  const { hair, headwear } = character.colors;
  return (
    <>
      {/* The flat top: hair standing straight up from the crown, cut level. */}
      <mesh position-y={r * 0.84}>
        <cylinderGeometry args={[r * 0.88, r * 1.0, r * 0.56, 8, 1, false, Math.PI / 8]} />
        <Faceted color={hair} />
      </mesh>
      <mesh>
        <sphereGeometry args={[r * 1.04, 8, 4, 0, Math.PI, 0, Math.PI * 0.62]} />
        <Faceted color={hair} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.93, r * 0.3, -r * 0.18]} rotation-y={side * 0.3}>
          <boxGeometry args={[r * 0.14, r * 0.6, r * 0.38]} />
          <Faceted color={hair} />
        </mesh>
      ))}
      <mesh position-y={r * 0.5}>
        <cylinderGeometry args={[r * 1.03, r * 1.06, r * 0.22, 8, 1, false, Math.PI / 8]} />
        <Faceted color={headwear} />
      </mesh>
      <Ears character={character} />
    </>
  );
}

/** A wide grin showing the teeth, and a cleft in the chin. */
export function MachoGrin({ character }: { character: Character }) {
  const y = -r * 0.36;
  const z = -Math.sqrt(r * r - y * y);
  return (
    <>
      <mesh position={[0, y, z + 0.004]} rotation-x={-0.35}>
        <boxGeometry args={[r * 0.56, r * 0.2, r * 0.06]} />
        <Faceted color={MOUTH} />
      </mesh>
      <mesh position={[0, y + r * 0.03, z - 0.002]} rotation-x={-0.35}>
        <boxGeometry args={[r * 0.5, r * 0.09, r * 0.04]} />
        <Faceted color={TEETH} />
      </mesh>
      <mesh position={[0, -r * 0.7, -Math.sqrt(r * r - (r * 0.7) ** 2) - 0.001]} rotation-x={-0.8}>
        <boxGeometry args={[r * 0.04, r * 0.12, r * 0.03]} />
        <Faceted color={shaded(character.colors.skin)} />
      </mesh>
    </>
  );
}

/**
 * A bare chest: pecs, a six-pack and a broad neck sloping to the shoulders; red trunks under a gold champion's belt with
 * a jewel in its plate; and shoulder blades on the back.
 */
export function MachoOutfit({ character }: { character: Character }) {
  const { skin, trim } = character.colors;
  const muscle = shaded(skin);
  const top = TORSO.bottom + TORSO.height;
  const belt = TORSO.bottom + 0.1;
  return (
    <>
      {/* The pecs, each a wide slab with a darker line under it. */}
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.085} y={top - 0.15} lift={0.012}>
          <mesh rotation-z={side * -0.08}>
            <boxGeometry args={[0.15, 0.1, 0.03]} />
            <Faceted color={skin} />
          </mesh>
          <mesh position={[0, -0.055, 0.004]} rotation-z={side * -0.08}>
            <boxGeometry args={[0.15, 0.012, 0.02]} />
            <Faceted color={muscle} />
          </mesh>
        </OnFront>
      ))}
      {/* The six-pack: three rows of two. */}
      {[0, 1, 2].flatMap((row) =>
        [-1, 1].map((side) => (
          <OnFront key={`${row}${side}`} character={character} x={side * 0.037} y={top - 0.28 - row * 0.055} lift={0.006}>
            <mesh>
              <boxGeometry args={[0.06, 0.044, 0.016]} />
              <Faceted color={row % 2 === 0 ? skin : muscle} />
            </mesh>
          </OnFront>
        )),
      )}
      {/* A thick neck, and the muscles from it sloping down to each shoulder. */}
      <mesh position-y={top + 0.02}>
        <cylinderGeometry args={[0.085, 0.11, 0.07, 8]} />
        <Faceted color={skin} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.11, top - 0.005, 0.01]} rotation-z={side * -0.45}>
          <boxGeometry args={[0.14, 0.06, 0.16]} />
          <Faceted color={skin} />
        </mesh>
      ))}
      {/* Shoulder blades. */}
      {[-1, 1].map((side) => (
        <OnBack key={side} character={character} x={side * 0.09} y={top - 0.17} lift={0.008}>
          <mesh rotation-z={side * 0.3}>
            <boxGeometry args={[0.13, 0.15, 0.02]} />
            <Faceted color={muscle} />
          </mesh>
        </OnBack>
      ))}
      {/* Trunks over the hips, edged in white, and the belt over them. */}
      <mesh position-y={TORSO.bottom + 0.015}>
        <boxGeometry args={[HALF_WIDTH.block * 2 + 0.012, 0.13, 0.26 + 0.012]} />
        <Faceted color={TRUNKS} />
      </mesh>
      <Band character={character} y={TORSO.bottom - 0.045} height={0.016} color={TRUNKS_EDGE} out={0.008} />
      <Band character={character} y={belt} height={0.07} color={trim} out={0.01} />
      <OnFront character={character} y={belt} lift={0.018}>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.07, 0.07, 0.016, 8]} />
          <Faceted color={trim} />
        </mesh>
        <mesh position-z={-0.012} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.05, 0.05, 0.01, 8]} />
          <Faceted color={shaded(trim)} />
        </mesh>
        <mesh position-z={-0.02}>
          <sphereGeometry args={[0.02, 4, 2]} />
          <Faceted color={GEM} />
        </mesh>
      </OnFront>
    </>
  );
}

/** Big shoulders, a bulging bicep and forearm, and a wristband in the sweatband's red. */
export function MachoArm({ character }: { character: Character }) {
  const { skin, headwear } = character.colors;
  return (
    <>
      <mesh position-y={-0.02} scale={[1, 1, 1.05]}>
        <sphereGeometry args={[ARM.radius * 1.75, 7, 4]} />
        <Faceted color={skin} />
      </mesh>
      <mesh position={[0, -ARM.length * 0.32, -ARM.radius * 0.45]} scale={[1, 1.5, 1]}>
        <sphereGeometry args={[ARM.radius * 1.2, 6, 4]} />
        <Faceted color={skin} />
      </mesh>
      <mesh position={[0, -ARM.length * 0.68, 0]} scale={[1, 1.6, 1]}>
        <sphereGeometry args={[ARM.radius * 1.1, 6, 4]} />
        <Faceted color={skin} />
      </mesh>
      <ArmRing along={0.88} color={headwear} height={0.045} grow={1.25} />
    </>
  );
}

/** Bulging calves, a high-top's ankle, and a white sock above it with a stripe. */
export function MachoLeg({ character }: { character: Character }) {
  const { skin, headwear, shoes } = character.colors;
  return (
    <>
      <mesh position={[0, 0.24, LEG.radius * 0.35]} scale={[1, 1.6, 1]}>
        <sphereGeometry args={[LEG.radius * 1.15, 6, 4]} />
        <Faceted color={skin} />
      </mesh>
      <mesh position-y={0.06}>
        <cylinderGeometry args={[LEG.radius * 1.12, LEG.radius * 1.2, 0.07, 6]} />
        <Faceted color={shoes} />
      </mesh>
      <mesh position-y={0.12}>
        <cylinderGeometry args={[LEG.radius * 1.0, LEG.radius * 1.04, 0.05, 6]} />
        <Faceted color={SOCK} />
      </mesh>
      <mesh position-y={0.135}>
        <cylinderGeometry args={[LEG.radius * 1.02, LEG.radius * 1.02, 0.012, 6]} />
        <Faceted color={headwear} />
      </mesh>
    </>
  );
}

/** A sneaker on a thick white sole; its high top is on the leg. */
export function MachoShoe({ character }: { character: Character }) {
  const { shoes } = character.colors;
  return (
    <>
      <mesh position={[0, 0.02, -0.03]} scale={[1, 1, 1.45]}>
        <sphereGeometry args={[0.072, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={shoes} />
      </mesh>
      <mesh position={[0, 0.012, -0.03]}>
        <boxGeometry args={[0.14, 0.024, 0.21]} />
        <Faceted color={SOLE} />
      </mesh>
    </>
  );
}
