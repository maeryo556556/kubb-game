import { Character } from '../../game/characters';
import { AlienAntennae } from './Alien';
import { AngelHalo } from './Angel';
import { ChefToque } from './Chef';
import { DoctorGoggles } from './Doctor';
import { KidHat } from './Kid';
import { LumberjackBeanie } from './Lumberjack';
import { MachoFlatTop } from './Macho';
import { MamaHair } from './Mama';
import { NinjaHood } from './Ninja';
import { PapaHair } from './Papa';
import { RabbitEars } from './Rabbit';
import { RobotAntenna } from './Robot';
import { SluggerCap } from './Slugger';
import { VikingHelmet } from './Viking';
import { WitchHat } from './Witch';

/** What sits on (or is) the head, centred on the head. */
export function Headwear({ character }: { character: Character }) {
  switch (character.headwear) {
    case 'horns':
      return <VikingHelmet character={character} />;
    case 'parted':
      return <PapaHair character={character} />;
    case 'bun':
      return <MamaHair character={character} />;
    case 'school':
      return <KidHat character={character} />;
    case 'beanie':
      return <LumberjackBeanie character={character} />;
    case 'antenna':
      return <RobotAntenna character={character} />;
    case 'witch':
      return <WitchHat character={character} />;
    case 'chef':
      return <ChefToque character={character} />;
    case 'hood':
      return <NinjaHood character={character} />;
    case 'ears':
      return <RabbitEars character={character} />;
    case 'cap':
      return <SluggerCap character={character} />;
    case 'halo':
      return <AngelHalo character={character} />;
    case 'flattop':
      return <MachoFlatTop character={character} />;
    case 'goggles':
      return <DoctorGoggles character={character} />;
    case 'antennae':
      return <AlienAntennae character={character} />;
  }
}
