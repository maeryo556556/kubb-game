import { Character } from '../../game/characters';
import { ChefToque } from './Chef';
import { KidHat } from './Kid';
import { LumberjackBeanie } from './Lumberjack';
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
  }
}
