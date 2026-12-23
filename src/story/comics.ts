/**
 * The comic page that slams down when a boss turns up. ComicScene draws it.
 * Panel by panel: where we are, whoever is playing giving him some lip, what
 * the Hollow King promised him, something enormous getting up, and the boss.
 */
import type { HeroId } from '../characters/definitions';

export interface BossComic {
  place: string;
  /** what the Hollow King did to him: the finale is about this */
  deal: string;
  wake: string;
  /** the noises, in very large letters */
  thud: string;
  sound: string;
  lip: Record<HeroId, string>;
}

/** longest line for a speech bubble, and for a caption */
export const MAX_LIP = 46;
export const MAX_CAPTION = 84;

export const COMICS: readonly BossComic[] = [
  {
    place: 'The throne room at the top of the ice castle. Bring a coat.',
    deal: 'Cold, and lonely. The King gave him a stone, and made it worse.',
    wake: 'Something very big gets out of its chair.',
    thud: 'THOOM!',
    sound: 'GRAAAH!',
    lip: {
      brooklyn: 'Yo, big man! You ever tried a hot curry?',
      floyd: 'Howzit, china! Nice fridge you live in.',
      alisha: 'Haibo. Somebody get this man a jersey.',
      sofia: 'You are not angry. You are only frozen.',
      michael: 'Cold? Dread, I come out in less than this.',
      mimi: 'Bro is built like a whole freezer aisle.',
    },
  },
  {
    place: 'The heart of the Star Citadel, where the stars are kept. In jars.',
    deal: 'The King promised him every sun. He never asked who would miss them.',
    wake: 'Two hearts start beating. Both of them are his.',
    thud: 'BA-DUM!',
    sound: 'SKREEE!',
    lip: {
      brooklyn: 'Three eyes and you never saw us coming, fam?',
      floyd: 'Yoh, bru. You look like a braai gone wrong.',
      alisha: 'Shame, hey. Three eyes and no mirror.',
      sofia: 'You eat the light, and you are still hungry.',
      michael: 'Green like callaloo, dread. I LOVE callaloo.',
      mimi: 'Minus ten thousand aura. Per eye.',
    },
  },
  {
    place: 'The top of Mount Fuji. Nobody comes up here twice.',
    deal: 'He swore to guard the spring. The King\'s mask made him forget.',
    wake: 'Under the falling blossom, a sword leaves its sheath.',
    thud: 'SHING!',
    sound: 'HAAAA!',
    lip: {
      brooklyn: 'Yo, sick armour. Where\'s the ramen, though?',
      floyd: 'That\'s not a knife, bru. THIS is a hammer.',
      alisha: 'Big sword. Slow feet. I see you, hey.',
      sofia: 'I know you are in there. I will find you.',
      michael: 'Horns? Dread, I wear them better.',
      mimi: 'The drip is INSANE. Still beating you, though.',
    },
  },
  {
    place: 'The harbour, at low tide. Something is still tied up here.',
    deal: 'He wanted to go home. The King gave him the whole sea instead.',
    wake: 'Chains. Wet boots. And the smell of old rum.',
    thud: 'CLANK!',
    sound: 'YARRRR!',
    lip: {
      brooklyn: 'Yo, captain. You\'re dripping on me, fam.',
      floyd: 'I woke up like that once, bru. Good party.',
      alisha: 'Eish, the SMELL. Did you die in a fish shop?',
      sofia: 'You are so far from home. Let us help you.',
      michael: 'You owe my shop for 300 years of rum, dread.',
      mimi: 'Not the calamari beard. I am DECEASED.',
    },
  },
  {
    place: 'The Hollow Throne. The longest table in the world, set for nobody.',
    deal: 'He gave everyone else a bad deal. He gave himself the worst one.',
    wake: 'The candles go out, one after another, all the way to you.',
    thud: 'DOOOOM!',
    sound: 'ENOUGH!',
    lip: {
      brooklyn: 'Yo. Nice table. When did you last use it?',
      floyd: 'Bru. Even my uncle has more mates than you.',
      alisha: 'Lekker crown. Shame about the everything, hey.',
      sofia: 'You are not empty. You are only hungry.',
      michael: 'Come out of the dark, dread. We not leaving.',
      mimi: 'Bro is a dressing gown with trust issues.',
    },
  },
];

export const comicFor = (level: number): BossComic | undefined => COMICS[level - 1];
