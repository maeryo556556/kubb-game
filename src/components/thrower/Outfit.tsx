import { Character } from '../../game/characters';
import { AlienArm, AlienLeg, AlienOutfit } from './Alien';
import { AngelArm, AngelLeg, AngelOutfit } from './Angel';
import { ChefArm, ChefOutfit } from './Chef';
import { DoctorArm, DoctorLeg, DoctorOutfit } from './Doctor';
import { KidArm, KidLeg, KidOutfit } from './Kid';
import { LumberjackArm, LumberjackLeg, LumberjackOutfit } from './Lumberjack';
import { MachoArm, MachoLeg, MachoOutfit } from './Macho';
import { MamaArm, MamaOutfit } from './Mama';
import { NinjaArm, NinjaLeg, NinjaOutfit } from './Ninja';
import { PapaArm, PapaLeg, PapaOutfit } from './Papa';
import { RabbitArm, RabbitOutfit } from './Rabbit';
import { RobotArm, RobotLeg, RobotOutfit } from './Robot';
import { SluggerArm, SluggerLeg, SluggerOutfit } from './Slugger';
import { VikingBootShaft, VikingBracer, VikingOutfit } from './Viking';
import { WitchArm, WitchLeg, WitchOutfit } from './Witch';

/** Clothes and gear on the torso and back that tell the characters apart. */
export function Outfit({ character }: { character: Character }) {
  switch (character.id) {
    case 'viking':
      return <VikingOutfit character={character} />;
    case 'lumberjack':
      return <LumberjackOutfit character={character} />;
    case 'papa':
      return <PapaOutfit character={character} />;
    case 'mama':
      return <MamaOutfit character={character} />;
    case 'kid':
      return <KidOutfit character={character} />;
    case 'robot':
      return <RobotOutfit character={character} />;
    case 'witch':
      return <WitchOutfit character={character} />;
    case 'chef':
      return <ChefOutfit character={character} />;
    case 'ninja':
      return <NinjaOutfit character={character} />;
    case 'rabbit':
      return <RabbitOutfit character={character} />;
    case 'slugger':
      return <SluggerOutfit character={character} />;
    case 'angel':
      return <AngelOutfit character={character} />;
    case 'macho':
      return <MachoOutfit character={character} />;
    case 'doctor':
      return <DoctorOutfit character={character} />;
    case 'alien':
      return <AlienOutfit character={character} />;
  }
}

/** Gear on an arm, hanging from its shoulder pivot: -1 is the left arm, 1 the throwing arm. */
export function ArmGear({ character, side }: { character: Character; side: -1 | 1 }) {
  switch (character.id) {
    case 'papa':
      return <PapaArm character={character} side={side} />;
    case 'mama':
      return <MamaArm character={character} />;
    case 'kid':
      return <KidArm />;
    case 'lumberjack':
      return <LumberjackArm character={character} />;
    case 'viking':
      return <VikingBracer character={character} />;
    case 'robot':
      return <RobotArm character={character} />;
    case 'chef':
      return <ChefArm />;
    case 'witch':
      return <WitchArm character={character} />;
    case 'slugger':
      return <SluggerArm character={character} side={side} />;
    case 'rabbit':
      return <RabbitArm side={side} />;
    case 'ninja':
      return <NinjaArm />;
    case 'angel':
      return <AngelArm character={character} />;
    case 'macho':
      return <MachoArm character={character} />;
    case 'doctor':
      return <DoctorArm character={character} />;
    case 'alien':
      return <AlienArm />;
  }
}

/** Gear on a leg, centred on it, from the ground up. */
export function LegGear({ character }: { character: Character }) {
  switch (character.id) {
    case 'witch':
      return <WitchLeg />;
    case 'slugger':
      return <SluggerLeg character={character} />;
    case 'viking':
      return <VikingBootShaft character={character} />;
    case 'ninja':
      return <NinjaLeg />;
    case 'papa':
      return <PapaLeg />;
    case 'kid':
      return <KidLeg character={character} />;
    case 'lumberjack':
      return <LumberjackLeg character={character} />;
    case 'robot':
      return <RobotLeg character={character} />;
    case 'angel':
      return <AngelLeg />;
    case 'macho':
      return <MachoLeg character={character} />;
    case 'doctor':
      return <DoctorLeg character={character} />;
    case 'alien':
      return <AlienLeg />;
    case 'mama':
    case 'chef':
    case 'rabbit':
      return null;
  }
}
