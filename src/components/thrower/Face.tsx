import { Color, DoubleSide, FrontSide } from 'three';

import { Character, CharacterId } from '../../game/characters';
import { AlienEyes } from './Alien';
import { Surface, isLowPoly, isSmooth, paintedIn, segments } from './lowPoly';
import { KidPlaster } from './Kid';
import { LumberjackBeard } from './Lumberjack';
import { MamaLashes } from './Mama';
import { ChefMoustache } from './Chef';
import { DoctorMoustache } from './Doctor';
import { MachoGrin } from './Macho';
import { PapaGlasses } from './Papa';
import { RabbitMuzzle } from './Rabbit';
import { RobotFace } from './Robot';
import { SluggerEyeBlack } from './Slugger';
import { HEAD } from './rig';
import { VikingBeard } from './Viking';

const r = HEAD.radius;
const EYE = { x: r * 0.36, y: r * 0.1 } as const;

/** Where a point on the head's front surface is, given its height and sideways offset. */
const onFace = (x: number, y: number, lift = 0) => -Math.sqrt(Math.max(0, r * r - x * x - y * y)) - lift;

/** Characters whose face hides the mouth or nose behind a beard, a mask or a grille, or draws its own. */
const NO_MOUTH: readonly CharacterId[] = ['viking', 'lumberjack', 'ninja', 'robot', 'rabbit', 'macho'];
const NO_NOSE: readonly CharacterId[] = ['ninja', 'robot', 'rabbit', 'alien'];
/** Characters with eyes of their own in place of the usual ones. */
const OWN_EYES: readonly CharacterId[] = ['alien'];
/** Characters with no rosy cheeks: a robot, a masked face, a green one. */
const NO_CHEEKS: readonly CharacterId[] = ['robot', 'ninja', 'alien'];
/**
 * Characters drawn with no brows: the viking's would show through its helmet, so it has bushy ones of its own under
 * the helmet's band, and the lumberjack has bushy ones of its own under the beanie.
 */
const NO_BROWS: readonly CharacterId[] = ['robot', 'rabbit', 'viking', 'lumberjack', 'alien'];
/** Rosy cheeks' color, and how much of it shows over the skin. */
const BLUSH = { color: '#f08c8c', opacity: 0.55 } as const;
/**
 * Characters whose hair shows below their headwear at the back of the head. Those remade in the low-poly look for
 * issue #179 have hair of their own, with their headwear.
 */
const HAIR_AT_BACK: readonly CharacterId[] = ['viking'];

/** Hair at the back of the head. */
export function Hair({ character }: { character: Character }) {
  const { hair } = character.colors;
  if (!HAIR_AT_BACK.includes(character.id)) return null;
  return (
    <>
      <mesh>
        {/* The back half of the head, from the crown to below the ears. */}
        <sphereGeometry
          args={[r * 1.04, segments(character, 20, 8), segments(character, 12, 5), 0, Math.PI, 0, Math.PI * 0.72]}
        />
        {/* Smooth, it is one-sided, to be drawn with the rest of the head; the head fills it. */}
        <Surface character={character} color={hair} side={isSmooth(character) ? FrontSide : DoubleSide} />
      </mesh>
    </>
  );
}

export function Face({ character }: { character: Character }) {
  const { id } = character;
  const { hair, skin, trim } = character.colors;
  const robot = id === 'robot';
  const lowPoly = isLowPoly(character);
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* Eyes: a dark oval with a glint, or a glowing lamp for the robot. */}
          {!OWN_EYES.includes(id) && (
            <>
              <mesh position={[side * EYE.x, EYE.y, onFace(EYE.x, EYE.y, robot ? -0.008 : 0.004)]} scale={[1, 1.3, 0.7]}>
                <sphereGeometry args={[r * (robot ? 0.15 : 0.12), 10, 8]} />
                <meshBasicMaterial color={robot ? trim : '#241a14'} {...paintedIn(character)} />
              </mesh>
              {!robot && (
                <mesh position={[side * EYE.x + r * 0.04, EYE.y + r * 0.05, onFace(EYE.x, EYE.y, 0.018)]}>
                  <sphereGeometry args={[r * 0.035, 6, 4]} />
                  <meshBasicMaterial color="#ffffff" {...paintedIn(character)} />
                </mesh>
              )}
            </>
          )}
          {!NO_BROWS.includes(id) && (
            <mesh
              position={[side * EYE.x, EYE.y + r * 0.32, onFace(EYE.x, EYE.y + r * 0.32, 0.006)]}
              rotation-z={side * (id === 'witch' ? 0.25 : -0.12)}
            >
              <boxGeometry args={[r * 0.32, r * 0.07, r * 0.06]} />
              {/*
                Double-sided like the hair, which it then merges with once baked: a closed box looks the same. In the
                low-poly look the hair is one-sided, and so are the brows.
              */}
              <Surface character={character} color={hair} side={lowPoly ? FrontSide : DoubleSide} />
            </mesh>
          )}
          {/* Rosy cheeks: see-through, or in the low-poly look solid in the skin and blush mixed. */}
          {!NO_CHEEKS.includes(id) && (
            <mesh position={[side * r * 0.58, -r * 0.18, onFace(r * 0.58, -r * 0.18, -0.006)]} scale={[1, 0.7, 0.4]}>
              <sphereGeometry args={[r * 0.17, segments(character, 10, 6), segments(character, 8, 4)]} />
              {lowPoly ? (
                <Surface
                  character={character}
                  color={`#${new Color(skin).lerp(new Color(BLUSH.color), BLUSH.opacity).getHexString()}`}
                />
              ) : (
                <meshStandardMaterial color={BLUSH.color} transparent opacity={BLUSH.opacity} />
              )}
            </mesh>
          )}
        </group>
      ))}
      {!NO_NOSE.includes(id) && (
        <mesh position={[0, -r * 0.08, onFace(0, -r * 0.08, -0.01)]} scale={id === 'witch' ? [0.9, 0.9, 1.6] : 1}>
          <sphereGeometry args={[r * 0.14, segments(character, 10, 6), segments(character, 8, 4)]} />
          <Surface character={character} color={skin} />
        </mesh>
      )}
      {!NO_MOUTH.includes(id) && (
        // A smile: the lower half of a ring, tilted back to follow the chin.
        <mesh position={[0, -r * 0.35, onFace(0, -r * 0.35, 0.004)]} rotation={[-0.35, 0, Math.PI]}>
          <torusGeometry args={[r * 0.2, r * 0.035, 6, 12, Math.PI]} />
          <meshBasicMaterial color="#7a2e2e" {...paintedIn(character)} />
        </mesh>
      )}
      <FaceExtras character={character} />
    </>
  );
}

/** What sets one face apart: beards, moustaches, a grille, buck teeth and whiskers, eye black, a grin, an alien's eyes. */
function FaceExtras({ character }: { character: Character }) {
  switch (character.id) {
    case 'viking':
      return <VikingBeard character={character} />;
    case 'lumberjack':
      return <LumberjackBeard character={character} />;
    case 'papa':
      return <PapaGlasses />;
    case 'mama':
      return <MamaLashes />;
    case 'kid':
      return <KidPlaster />;
    case 'chef':
      return <ChefMoustache character={character} />;
    case 'robot':
      return <RobotFace />;
    case 'rabbit':
      return <RabbitMuzzle character={character} />;
    case 'slugger':
      return <SluggerEyeBlack />;
    case 'doctor':
      return <DoctorMoustache character={character} />;
    case 'macho':
      return <MachoGrin character={character} />;
    case 'alien':
      return <AlienEyes />;
    case 'witch':
    case 'ninja':
    case 'angel':
      return null;
  }
}
