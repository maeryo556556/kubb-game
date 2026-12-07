// The alien, in the low-poly look (issue #179): a green head swelling to a tall cranium, two antennae with glowing tips,
// big black slanted eyes, a purple space suit with a silver collar ring and stripes, a ringed-planet emblem, a belt with a
// ray gun at the hip, a jetpack with two thrusters on the back, silver gloves and moon boots. Coordinates are as in the
// other thrower parts.

import { Vector3 } from 'three';

import { Character } from '../../game/characters';
import { PAINTED } from '../bake';
import { ArmRing, Band, NeckBand, OnBack, OnFront, TORSO_FACETS, TORSO_TURN } from './clothes';
import { Faceted, bend, tube } from './lowPoly';
import { ARM, HEAD, LEG, TORSO } from './rig';

const r = HEAD.radius;
const v = (x: number, y: number, z: number) => new Vector3(x * r, y * r, z * r);
const SILVER = '#c7ccd4';
const DARK = '#2a2236';
const EYE = '#0b0d10';
const PLANET = '#ffd54a';
const FLAME = '#ff9a3c';

/** Something that glows: unlit, so it keeps its color in shade, and painted on so it bakes with the eyes. */
function Glow({ color }: { color: string }) {
  return <meshBasicMaterial color={color} userData={PAINTED} />;
}

/** Each antenna: a stalk curving up and out from the cranium to its tip. */
const ANTENNAE = ([-1, 1] as const).map((side) => {
  const path = bend(v(side * 0.35, 1.25, 0.05), v(side * 0.5, 1.75, 0.0), v(side * 0.85, 2.05, -0.1), 4);
  return { stalk: tube(path, [r * 0.07, r * 0.06, r * 0.05, r * 0.045], 4), tip: path[path.length - 1] };
});

/** The cranium swelling up from the head, and two antennae on it with glowing tips. */
export function AlienAntennae({ character }: { character: Character }) {
  const { skin, headwear, trim } = character.colors;
  return (
    <>
      <mesh position={[0, r * 0.42, r * 0.08]} scale={[1.08, 0.95, 1.05]}>
        <sphereGeometry args={[r * 1.0, 9, 5]} />
        <Faceted color={skin} />
      </mesh>
      {ANTENNAE.map(({ stalk, tip }, i) => (
        <group key={i}>
          <mesh geometry={stalk}>
            <Faceted color={headwear} />
          </mesh>
          <mesh position={tip}>
            <sphereGeometry args={[r * 0.15, 5, 3]} />
            <Glow color={trim} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Big black almond eyes slanting up and out, each with a glint, and two slits for a nose. */
export function AlienEyes() {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * r * 0.4, r * 0.05, -r * 0.86]} rotation={[0, side * -0.45, side * 0.45]}>
          <mesh scale={[1.35, 0.8, 0.5]}>
            <sphereGeometry args={[r * 0.24, 8, 6]} />
            <Glow color={EYE} />
          </mesh>
          <mesh position={[side * -r * 0.08, r * 0.07, -r * 0.11]}>
            <sphereGeometry args={[r * 0.05, 5, 3]} />
            <Glow color="#ffffff" />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.06, -r * 0.18, -r * 0.985]}>
          <boxGeometry args={[r * 0.03, r * 0.06, r * 0.03]} />
          <Faceted color={DARK} />
        </mesh>
      ))}
    </>
  );
}

/** A ringed planet, the suit's emblem, flat to the front. */
function Planet() {
  return (
    <>
      <mesh>
        <sphereGeometry args={[0.035, 6, 4]} />
        <Faceted color={PLANET} />
      </mesh>
      <mesh rotation={[0, 0, 0.4]} scale={[1, 0.45, 1]}>
        <torusGeometry args={[0.055, 0.008, 3, 10]} />
        <Faceted color={SILVER} />
      </mesh>
    </>
  );
}

/**
 * The space suit: a silver ring at the neck, stripes down the chest, an emblem, a belt with a ray gun at the right hip,
 * and a jetpack with two thrusters on the back.
 */
export function AlienOutfit({ character }: { character: Character }) {
  const { trim } = character.colors;
  const top = TORSO.bottom + TORSO.height;
  const waist = TORSO.bottom + 0.09;
  return (
    <>
      <NeckBand color={SILVER} />
      <mesh position-y={top + 0.005}>
        <cylinderGeometry args={[0.13, 0.15, 0.03, TORSO_FACETS, 1, false, TORSO_TURN]} />
        <Faceted color={SILVER} />
      </mesh>
      {[-1, 1].map((side) => (
        <OnFront key={side} character={character} x={side * 0.08} y={TORSO.bottom + 0.3} lift={0.002}>
          <mesh>
            <boxGeometry args={[0.018, 0.36, 0.006]} />
            <Faceted color={SILVER} />
          </mesh>
        </OnFront>
      ))}
      <OnFront character={character} y={top - 0.16} lift={0.01}>
        <Planet />
      </OnFront>
      <Band character={character} y={waist} height={0.05} color={SILVER} out={0.008} />
      <OnFront character={character} y={waist} lift={0.014}>
        <mesh>
          <boxGeometry args={[0.05, 0.04, 0.012]} />
          <Faceted color={DARK} />
        </mesh>
        <mesh position-z={-0.008}>
          <boxGeometry args={[0.022, 0.018, 0.006]} />
          <Glow color={trim} />
        </mesh>
      </OnFront>
      {/* The ray gun in its holster on the right hip, its barrel pointing down. */}
      <group position={[0.165, waist - 0.07, -0.02]} rotation-z={0.12}>
        <mesh>
          <boxGeometry args={[0.03, 0.09, 0.06]} />
          <Faceted color={DARK} />
        </mesh>
        <mesh position={[0, -0.07, -0.005]}>
          <cylinderGeometry args={[0.012, 0.018, 0.06, 6]} />
          <Faceted color={SILVER} />
        </mesh>
        {[-0.055, -0.08].map((y) => (
          <mesh key={y} position={[0, y, -0.005]}>
            <cylinderGeometry args={[0.022, 0.022, 0.008, 6]} />
            <Faceted color={SILVER} />
          </mesh>
        ))}
        <mesh position={[0, -0.105, -0.005]}>
          <sphereGeometry args={[0.012, 4, 2]} />
          <Glow color={trim} />
        </mesh>
      </group>
      {/* The jetpack: a box with a dome, and a thruster either side with a flame under it. */}
      <OnBack character={character} y={TORSO.bottom + TORSO.height * 0.62} lift={0.05}>
        <mesh>
          <boxGeometry args={[0.16, 0.2, 0.08]} />
          <Faceted color={SILVER} />
        </mesh>
        <mesh position={[0, 0.02, 0.042]}>
          <boxGeometry args={[0.1, 0.1, 0.008]} />
          <Faceted color={DARK} />
        </mesh>
        <mesh position={[0, 0.03, 0.046]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.022, 0.022, 0.006, 6]} />
          <Glow color={trim} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.1, -0.02, 0.005]}>
            <mesh>
              <cylinderGeometry args={[0.035, 0.035, 0.2, 7]} />
              <Faceted color={DARK} />
            </mesh>
            <mesh position-y={-0.12}>
              <cylinderGeometry args={[0.03, 0.045, 0.04, 7]} />
              <Faceted color={SILVER} />
            </mesh>
            <mesh position-y={-0.17} rotation-x={Math.PI}>
              <coneGeometry args={[0.03, 0.06, 6]} />
              <Glow color={FLAME} />
            </mesh>
            <mesh position-y={0.11}>
              <sphereGeometry args={[0.035, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <Faceted color={DARK} />
            </mesh>
          </group>
        ))}
      </OnBack>
    </>
  );
}

/** A silver stripe at the shoulder, and a silver glove cuffed at the wrist. */
export function AlienArm() {
  return (
    <>
      <ArmRing along={0.12} color={SILVER} height={0.03} grow={1.18} />
      <mesh position-y={-ARM.length * 0.9}>
        <cylinderGeometry args={[ARM.radius * 1.3, ARM.radius * 1.05, 0.05, 7]} />
        <Faceted color={SILVER} />
      </mesh>
      <mesh position-y={-ARM.length}>
        <sphereGeometry args={[ARM.hand * 1.06, 6, 4]} />
        <Faceted color={SILVER} />
      </mesh>
    </>
  );
}

/** A moon boot's shaft up the shin, ringed at the top, and a kneepad. */
export function AlienLeg() {
  return (
    <>
      <mesh position-y={0.1}>
        <cylinderGeometry args={[LEG.radius * 1.3, LEG.radius * 1.4, 0.15, 7]} />
        <Faceted color={SILVER} />
      </mesh>
      <mesh position-y={0.18}>
        <cylinderGeometry args={[LEG.radius * 1.38, LEG.radius * 1.32, 0.022, 7]} />
        <Faceted color={DARK} />
      </mesh>
      <mesh position={[0, 0.3, -LEG.radius * 0.95]}>
        <boxGeometry args={[LEG.radius * 1.3, LEG.radius * 1.2, 0.016]} />
        <Faceted color={SILVER} />
      </mesh>
    </>
  );
}

/** A rounded moon boot on a thick dark sole. */
export function AlienShoe({ character }: { character: Character }) {
  return (
    <>
      <mesh position={[0, 0.018, -0.025]} scale={[1.05, 0.95, 1.35]}>
        <sphereGeometry args={[0.075, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Faceted color={character.colors.shoes} />
      </mesh>
      <mesh position={[0, 0.011, -0.025]}>
        <boxGeometry args={[0.15, 0.022, 0.21]} />
        <Faceted color={DARK} />
      </mesh>
    </>
  );
}
