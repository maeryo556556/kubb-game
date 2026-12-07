import { Color, DoubleSide, FrontSide } from 'three';

import { Character, CharacterId } from '../../game/characters';
import { Faceted, Surface, isLowPoly, paintedIn, segments } from './lowPoly';
import { KidPlaster } from './Kid';
import { LumberjackBeard } from './Lumberjack';
import { MamaLashes } from './Mama';
import { PapaGlasses } from './Papa';
import { HEAD } from './rig';
import { VikingBeard } from './Viking';

const r = HEAD.radius;
const EYE = { x: r * 0.36, y: r * 0.1 } as const;

/** Where a point on the head's front surface is, given its height and sideways offset. */
const onFace = (x: number, y: number, lift = 0) => -Math.sqrt(Math.max(0, r * r - x * x - y * y)) - lift;

/** Characters whose face hides the mouth or nose behind a beard, a mask or a grille. */
const NO_MOUTH: readonly CharacterId[] = ['viking', 'lumberjack', 'ninja', 'robot', 'rabbit'];
const NO_NOSE: readonly CharacterId[] = ['ninja', 'robot', 'rabbit'];
/**
 * Characters drawn with no brows: the viking's would show through its helmet, so it has bushy ones of its own under
 * the helmet's band, and the lumberjack has bushy ones of its own under the beanie.
 */
const NO_BROWS: readonly CharacterId[] = ['robot', 'rabbit', 'viking', 'lumberjack'];
/** Rosy cheeks' color, and how much of it shows over the skin. */
const BLUSH = { color: '#f08c8c', opacity: 0.55 } as const;
/**
 * Characters whose hair shows below their headwear at the back of the head. Those remade in the low-poly look for
 * issue #179 have hair of their own, with their headwear.
 */
const HAIR_AT_BACK: readonly CharacterId[] = ['viking', 'witch', 'chef', 'slugger'];

/** Hair at the back of the head, and the witch's long locks. */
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
        <Surface character={character} color={hair} side={DoubleSide} />
      </mesh>
      {character.id === 'witch' && (
        <>
          <mesh position={[0, -r * 0.75, r * 0.55]} scale={[1, 1, 0.45]}>
            <capsuleGeometry args={[r * 0.75, r * 0.9, 6, 14]} />
            <meshStandardMaterial color={hair} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * r * 0.88, -r * 0.55, -r * 0.15]} rotation-z={side * 0.12}>
              <capsuleGeometry args={[r * 0.16, r * 0.8, 4, 8]} />
              <meshStandardMaterial color={hair} />
            </mesh>
          ))}
        </>
      )}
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
          {/* Rosy cheeks: see-through, or in the low-poly look solid in the skin and blush mixed, faceted. */}
          {!robot && id !== 'ninja' && (
            <mesh position={[side * r * 0.58, -r * 0.18, onFace(r * 0.58, -r * 0.18, -0.006)]} scale={[1, 0.7, 0.4]}>
              <sphereGeometry args={[r * 0.17, segments(character, 10, 6), segments(character, 8, 4)]} />
              {lowPoly ? (
                <Faceted color={`#${new Color(skin).lerp(new Color(BLUSH.color), BLUSH.opacity).getHexString()}`} />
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

/** What sets one face apart: beards, a moustache, a grille, buck teeth and whiskers, eye black. */
function FaceExtras({ character }: { character: Character }) {
  const { hair } = character.colors;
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
      return <Moustache color={hair} width={1.4} curl />;
    case 'robot':
      return (
        <>
          {/* A speaker grille for a mouth and bolts for ears. */}
          {[-1, 0, 1].map((row) => (
            <mesh key={row} position={[0, -r * 0.4 + row * r * 0.12, -r * 0.87]}>
              <boxGeometry args={[r * 0.8, r * 0.05, r * 0.04]} />
              <meshStandardMaterial color="#3d464f" />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={side} position-x={side * r * 0.95} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[r * 0.28, r * 0.28, r * 0.16, 12]} />
              <meshStandardMaterial color="#5d6873" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
        </>
      );
    case 'rabbit':
      return (
        <>
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[side * r * 0.07, -r * 0.42, onFace(r * 0.07, -r * 0.42, 0.002)]}>
                <boxGeometry args={[r * 0.13, r * 0.18, r * 0.05]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
              {[-1, 1].map((tilt) => (
                <mesh
                  key={tilt}
                  position={[side * r * 0.42, -r * 0.18 + tilt * r * 0.06, onFace(r * 0.3, -r * 0.18, 0.004)]}
                  rotation-z={tilt * side * 0.18}
                >
                  <boxGeometry args={[r * 0.42, r * 0.015, r * 0.015]} />
                  <meshBasicMaterial color="#8a7a72" />
                </mesh>
              ))}
            </group>
          ))}
          <mesh position={[0, -r * 0.3, onFace(0, -r * 0.3, 0.002)]}>
            <boxGeometry args={[r * 0.03, r * 0.2, r * 0.03]} />
            <meshBasicMaterial color="#c97a8a" />
          </mesh>
        </>
      );
    case 'slugger':
      return (
        <>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * EYE.x, -r * 0.12, onFace(EYE.x, -r * 0.12, 0.002)]}>
              <boxGeometry args={[r * 0.3, r * 0.08, r * 0.04]} />
              <meshBasicMaterial color="#1a1a1a" />
            </mesh>
          ))}
        </>
      );
    default:
      return null;
  }
}

/** Two tufts under the nose, curled up at the ends for the chef. */
function Moustache({ color, width, curl = false }: { color: string; width: number; curl?: boolean }) {
  return (
    <>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * r * 0.2 * width, -r * 0.27, onFace(r * 0.2, -r * 0.27, 0.01)]}
          rotation-z={side * (curl ? -0.35 : 0.25) + Math.PI / 2}
        >
          <capsuleGeometry args={[r * 0.09, r * 0.28 * width, 4, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </>
  );
}
