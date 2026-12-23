/**
 * The story, as plain data: a short film before and after each level, and
 * what the heroes say to each other on the way. StoryScene and the HUD play
 * it. What they shout in the middle of a fight is in voices.ts. Each boss guards one of the five Dawn Stones stolen by the Hollow King.
 */
import type { HeroId } from '../characters/definitions';
import type { ThaiPhrase } from '../art/thai';

/** guest1 to guest4: the bosses of levels 1 to 4, round for dinner */
export type Speaker = HeroId | 'boss' | 'king' | 'story' | 'guest1' | 'guest2' | 'guest3' | 'guest4';

/** What is on stage: the heroes marching, standing together, facing the boss, the stone, the Hollow King, the ghost ship in a storm, the rum shop, the road on the map, supper round the fire, the castle gate in the dark, the sunrise, or the biggest dinner in the world. */
export type Shot = 'march' | 'team' | 'boss' | 'beaten' | 'stone' | 'king' | 'ship' | 'rumshop' | 'map' | 'camp' | 'gate' | 'dawn' | 'feast';

export interface Line {
  who: Speaker;
  text: string;
  shot: Shot;
  /** Sofia's own words, shown over the top in Thai with how to say them and what they mean */
  thai?: ThaiPhrase;
  /** what the speaker does while they say it */
  act?: 'cheer' | 'hurt' | 'special' | 'attack' | 'jump';
}

export interface LevelStory {
  intro: Line[];
  outro: Line[];
  /** one line for each section of the level, in order (null: nobody speaks) */
  banter: ({ who: HeroId; text: string } | null)[];
  /** what the boss says as he appears */
  taunt: string;
  /** said when the boss is half beaten, by the hero he is weak to */
  tip: { who: HeroId; text: string };
}

export const DAWN_STONES = 5;

export const STORY: readonly LevelStory[] = [
  {
    intro: [
      { who: 'story', shot: 'map', text: 'First stop, the Frozen Kingdom. Population: penguins, mostly.' },
      { who: 'floyd', shot: 'march', text: 'Howzit, bru! I brought the big hammer.', act: 'attack' },
      { who: 'alisha', shot: 'march', text: 'Floyd, my bru, you only HAVE the one hammer.' },
      { who: 'brooklyn', shot: 'march', text: 'Yo, it\'s FREEZING. Good job I brought the naga. That\'s basically a coat.' },
      { who: 'boss', shot: 'boss', text: 'WARM ONES! In MY kingdom! Get out, before you drip on something!' },
      { who: 'sofia', shot: 'team', text: 'He has the first Dawn Stone. I can feel it, under all that ice.' },
      { who: 'michael', shot: 'team', text: 'Big fella, dread. Big fella fall hard.' },
      { who: 'mimi', shot: 'team', text: 'Six of us, one of him? No cap, he is cooked. I call captain!', act: 'cheer' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'My lovely ice... You are too warm, all of you. Too warm!' },
      { who: 'sofia', shot: 'stone', text: 'The first Dawn Stone. It is like holding sunshine in your hands.' },
      { who: 'brooklyn', shot: 'camp', text: 'Right, supper. Red curry, extra naga. That\'ll sort the cold out.' },
      { who: 'mimi', shot: 'camp', text: 'I can see through TIME. Is it meant to do that?', act: 'hurt' },
      { who: 'floyd', shot: 'camp', text: 'Yoh! I licked the spoon, bru! I need the snow! Give me ALL the snow!', act: 'jump' },
      { who: 'king', shot: 'king', text: 'One stone. One little candle. Enjoy it while it lasts.' },
      { who: 'michael', shot: 'camp', text: 'Bless up, dread. One home, four to go. We not stopping now.' },
      { who: 'alisha', shot: 'camp', text: 'Yoh. The next one is up there, hey. And I do mean UP there.' },
    ],
    banter: [
      { who: 'brooklyn', text: 'Yo, stay close, yeah? Swap me out whenever, I\'m not proud.' },
      { who: 'alisha', text: 'Thin ice, hey. Floyd, my bru, you might want to go LAST.' },
      { who: 'floyd', text: 'Eish. Nobody sneeze.' },
      { who: 'sofia', text: 'I can feel a draught. One of these walls is not real.' },
      { who: 'michael', text: 'Penguins in helmets, dread. And people say MY outfit is a bit much.' },
      null,
    ],
    taunt: 'WHO LET THE WARM ONES IN?',
    tip: { who: 'floyd', text: 'Yoh, his ice is cracking! Swap to me, bru, I will klap him!' },
  },
  {
    intro: [
      { who: 'story', shot: 'map', text: 'The second Dawn Stone powers a castle that sails between the stars.' },
      { who: 'mimi', shot: 'march', text: 'We are in SPACE! Bruh. Nobody at football is going to believe this.', act: 'jump' },
      { who: 'floyd', shot: 'march', text: 'Yoh, don\'t look down, bru. Wait. Is there a down?' },
      { who: 'brooklyn', shot: 'march', text: 'Yo, what\'s good, space! Anywhere up here do a decent biryani?' },
      { who: 'boss', shot: 'boss', text: 'Tiny warm creatures. I have eaten suns bigger than you.' },
      { who: 'alisha', shot: 'team', text: 'Shame, hey. And not ONE of them stayed down, by the look of you.' },
      { who: 'michael', shot: 'team', text: 'You never taste one from the Spice Isle, dread. Come, try.', act: 'cheer' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'Beaten... by six specks of dust? The King will be furious!' },
      { who: 'mimi', shot: 'stone', text: 'Two nil! Massive W for us, minus aura for him!' },
      { who: 'brooklyn', shot: 'camp', text: 'Biryani, in zero gravity. Just open your mouth and wait, fam.' },
      { who: 'alisha', shot: 'camp', text: 'Haibo! There is rice in my HAIR. It came from above!', act: 'hurt' },
      { who: 'sofia', shot: 'camp', text: 'It is very good. Mine keeps leaving, but it is very good.' },
      { who: 'king', shot: 'king', text: 'Two stones. How sweet. My shogun will not be so careless.' },
      { who: 'brooklyn', shot: 'camp', text: 'A shogun? Japan? Yo. They\'ve got RAMEN in Japan. Get your coats.', act: 'cheer' },
    ],
    banter: [
      { who: 'floyd', text: 'A beam that floats you up? Lekker, bru. I am getting one for the house.' },
      { who: 'alisha', text: 'Lekker view, hey. Terrible railings.' },
      { who: 'brooklyn', text: 'High road or low road, both go the same way. I\'m going where the coins are.' },
      { who: 'sofia', text: 'The lasers flicker before they fire. Be patient.' },
      { who: 'michael', text: 'You hear that engine, dread? She singing. We close now.' },
      null,
    ],
    taunt: 'I WILL HAVE YOUR LITTLE SUN FOR SUPPER.',
    tip: { who: 'mimi', text: 'Bro has never seen a football! Swap to me and let me cook!' },
  },
  {
    intro: [
      { who: 'story', shot: 'map', text: 'The third Dawn Stone sleeps in the fire at the top of Mount Fuji.' },
      { who: 'sofia', shot: 'march', text: 'Look at the blossom. It should be spring here for ever.' },
      { who: 'alisha', shot: 'march', text: 'And now it only falls. Shame, hey. That is his doing.' },
      { who: 'boss', shot: 'boss', text: 'I guard the summit. None pass my blade from the front.' },
      { who: 'brooklyn', shot: 'team', text: 'Yo, did he just tell us how to beat him? What a guy.' },
      { who: 'michael', shot: 'team', text: 'Sword that long, dread, he must be making up for something.' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'I am free of him... Take the stone. Bring back the spring.' },
      { who: 'sofia', shot: 'stone', text: 'Three stones. Look, the blossom is opening again!' },
      { who: 'brooklyn', shot: 'camp', text: 'Real ramen. Twelve hours, that broth. Nobody talk to me for a minute.' },
      { who: 'mimi', shot: 'camp', text: 'Dad is crying into the noodles. He is ACTUALLY crying.' },
      { who: 'brooklyn', shot: 'camp', text: 'It\'s the naga, innit. I put a bit of naga in. It\'s the naga.', act: 'hurt' },
      { who: 'king', shot: 'king', text: 'Enough. Two stones are left, and you will not reach them.' },
      { who: 'michael', shot: 'camp', text: 'Easy, dread. That is what the last three said.' },
      { who: 'mimi', shot: 'camp', text: 'Same squad tomorrow? Same squad tomorrow! Six SEVEN!', act: 'cheer' },
    ],
    banter: [
      { who: 'mimi', text: 'Giant drums you can BOUNCE on? This mountain has so much aura.' },
      { who: 'floyd', text: 'Eish, bru, these stones don\'t like me standing still.' },
      { who: 'alisha', text: 'Watch the petals, hey. They show you when the wind is coming.' },
      { who: 'michael', text: 'A little heat at last, dread. Now it feel like home.' },
      { who: 'sofia', text: 'We are above the clouds. Breathe, then jump.' },
      null,
    ],
    taunt: 'TURN BACK. MY SWORD DOES NOT SLEEP.',
    tip: { who: 'sofia', text: 'A good spirit is trapped in there. My light can reach it!' },
  },
  {
    intro: [
      { who: 'story', shot: 'map', text: 'The fourth Dawn Stone kept a spice island afloat. Now the sea wants it back.' },
      { who: 'michael', shot: 'march', text: 'Smell that, dread? Nutmeg, salt and rain. That is home, and he drowning it.' },
      { who: 'floyd', shot: 'march', text: 'Sun, sea and a rum shop? Lekker, bru. I may never fight again.' },
      { who: 'alisha', shot: 'march', text: 'You had one rum on our honeymoon and proposed to me. We were already married.' },
      { who: 'story', shot: 'ship', text: 'Out in the storm sails a ship that sank three hundred years ago.' },
      { who: 'mimi', shot: 'ship', text: 'Dad. That boat is cooked. Look at the HOLES in it.' },
      { who: 'brooklyn', shot: 'ship', text: 'Yo, that\'s got more holes in it than my old trainers.' },
      { who: 'boss', shot: 'boss', text: 'Three hundred years at sea, and not one drop left in the barrel!' },
      { who: 'brooklyn', shot: 'boss', text: 'Dead, soaking wet and out of rum. I\'d be fuming and all, fam.' },
      { who: 'michael', shot: 'team', text: 'Nobody sinking my island, dread. Follow me, and mind the tide.' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'Sunk again... Tell me, lad. Is the rum shop still open?' },
      { who: 'michael', shot: 'beaten', text: 'For you, Captain? First one on the house, dread. Then you rest.' },
      { who: 'sofia', shot: 'stone', text: 'Four stones. Listen, the whole island is singing.' },
      { who: 'story', shot: 'rumshop', text: 'And so the oldest bar tab in the Caribbean was finally settled.' },
      { who: 'boss', shot: 'rumshop', text: 'It goes straight through me these days. But the THOUGHT is lovely.' },
      { who: 'brooklyn', shot: 'rumshop', text: 'Michael. This oil down. I need the recipe. I\'m not even joking, fam.' },
      { who: 'michael', shot: 'rumshop', text: 'Breadfruit, coconut milk, and minding your business, dread.' },
      { who: 'floyd', shot: 'rumshop', text: 'I have made a decision, bru. This barrel and I are getting married.' },
      { who: 'alisha', shot: 'rumshop', text: 'Shame, good luck to it. It has not heard you snore yet.' },
      { who: 'mimi', shot: 'team', text: 'I swam further than Dad. No cap. Somebody clip that.' },
      { who: 'brooklyn', shot: 'team', text: 'You can\'t swim on a full belly, Mimi. That\'s science. And I was VERY full.' },
      { who: 'king', shot: 'king', text: 'Four stones. Then bring them to me. I have waited for you in the dark.' },
      { who: 'floyd', shot: 'team', text: 'Yoh, creepy. So... one for the road, bru?' },
      { who: 'alisha', shot: 'team', text: 'Haibo. That is what you said four worlds ago, my love.' },
    ],
    banter: [
      { who: 'michael', text: 'Jump to swim, dread, and keep jumping. Floyd, that mean LEGS.' },
      { who: 'floyd', text: 'Eish, a ship full of rum and it is ALL sea water? This is a crime scene, bru.' },
      { who: 'brooklyn', text: 'Yo, the tide goes out and comes back in. Like my hairline, minus the coming back in.' },
      { who: 'sofia', text: 'Jellyfish. Beautiful, silent, and they sting. I respect that.' },
      { who: 'alisha', text: 'Yoh. Wind, rain and wet boots. Lekker holiday, Michael. Five stars.' },
      null,
    ],
    taunt: 'WHO DRANK MY RUM?',
    tip: { who: 'michael', text: 'He \'fraid the chains he died in, dread! Swap to me, I have plenty!' },
  },
  {
    intro: [
      { who: 'story', shot: 'map', text: 'The last Dawn Stone. The road stops here, and so does everything else.' },
      { who: 'mimi', shot: 'gate', text: 'It is SO dark. Dad, are you holding my hand?' },
      { who: 'brooklyn', shot: 'gate', text: 'No.' },
      { who: 'mimi', shot: 'gate', text: '...Then who is?', act: 'jump' },
      { who: 'floyd', shot: 'gate', text: 'Sorry. That is me. I got scared, bru.' },
      { who: 'king', shot: 'king', text: 'You came all this way for one more light. I put out the others myself.' },
      { who: 'king', shot: 'king', text: 'I had a hall full of friends once. They went home. So I turned off the sun.' },
      { who: 'alisha', shot: 'team', text: 'Eish. Some people just leave a bad review.' },
      { who: 'michael', shot: 'team', text: 'A man that lonely is dangerous, dread. Mind yourself in there.' },
      { who: 'brooklyn', shot: 'team', text: 'Yo. My curry has been on the side for FOUR WORLDS. Let\'s finish this.', act: 'attack' },
      { who: 'sofia', shot: 'team', thai: 'pai', text: 'Everybody ready? Together, then. Let\'s go!', act: 'cheer' },
    ],
    outro: [
      { who: 'king', shot: 'beaten', text: 'Do it, then. Put me out. There is nobody left to mind.' },
      { who: 'brooklyn', shot: 'beaten', text: 'Hang on. When did you last have your dinner, fam?' },
      { who: 'king', shot: 'beaten', text: 'My... what?' },
      { who: 'sofia', shot: 'beaten', thai: 'kin', text: 'Where I am from, that is how we say hello. Have you eaten yet?' },
      { who: 'king', shot: 'beaten', text: 'Nobody has asked me that in four hundred years.' },
      { who: 'sofia', shot: 'stone', text: 'Five stones. Put them back where they belong. All of us, together.' },
      { who: 'story', shot: 'dawn', text: 'And the sun came up. It was a bit embarrassed about being so late.' },
      { who: 'mimi', shot: 'dawn', text: 'Okay. That is actually beautiful. Nobody say anything cringe.' },
      { who: 'floyd', shot: 'dawn', text: 'I love you all so much, bru.', act: 'hurt' },
      { who: 'mimi', shot: 'dawn', text: 'FLOYD.' },
      { who: 'story', shot: 'feast', text: 'That night there was a light in every window, and one very long table.' },
      { who: 'brooklyn', shot: 'feast', text: 'Green curry, extra naga. Get that down you, your majesty.' },
      { who: 'king', shot: 'feast', text: 'It BURNS! It burns! I can feel my FACE!' },
      { who: 'brooklyn', shot: 'feast', text: 'Yeah. That\'s how you know you\'re alive, fam.', act: 'cheer' },
      { who: 'king', shot: 'feast', text: '...Is there any more?' },
      { who: 'guest1', shot: 'feast', text: 'Who is minding my ice? Never mind. Pass the rice.' },
      { who: 'guest2', shot: 'feast', text: 'THE PLATES ARE DELICIOUS. NOBODY MENTIONED THE PLATES.' },
      { who: 'guest3', shot: 'feast', text: 'I swore to guard this pot with my life. Nobody touches the prawns.' },
      { who: 'guest4', shot: 'feast', text: 'Rum! Straight through me and onto the chair. Sorry about the chair.' },
      { who: 'michael', shot: 'feast', text: 'See it there, dread. Nobody hollow with a full belly.' },
      { who: 'alisha', shot: 'feast', text: 'Floyd, my love. You have not touched your food. What is wrong?' },
      { who: 'floyd', shot: 'feast', text: 'Somebody put that naga shit on my braai, bru.' },
      { who: 'sofia', shot: 'feast', thai: 'baa', text: 'That was the salad, Floyd.' },
      { who: 'sofia', shot: 'feast', thai: 'geng', text: 'And you, Brooklyn. You cooked for the whole world. Brilliant.' },
      { who: 'brooklyn', shot: 'feast', text: 'Stop it. I\'ve got chilli in my eye. That\'s all that is.' },
      { who: 'story', shot: 'feast', text: 'And nobody at that table was ever lonely again. Somebody still had to wash up.' },
      { who: 'mimi', shot: 'feast', text: 'Not me. No cap. Six SEVEN, bye!', act: 'cheer' },
    ],
    banter: [
      { who: 'brooklyn', text: 'Yo, this place is grim. One star. Would not haunt again.' },
      { who: 'floyd', text: 'Snow? INSIDE? He stole a piece of every place we fixed, bru!' },
      { who: 'mimi', text: 'He has just got space. In a cupboard. That is actually so extra.' },
      { who: 'alisha', text: 'Blossom in the dark, shame. Somebody here misses the spring, hey.' },
      { who: 'michael', text: 'He put my SEA in a corridor. My sea, dread! In a CORRIDOR!' },
      { who: 'sofia', text: 'Stay by the lamps. The shades only come when your light is low.' },
      null,
      { who: 'michael', text: 'One door left, dread. Whatever is in there, we go in as six.' },
    ],
    taunt: 'EVERY LIGHT GOES OUT IN THE END.',
    tip: { who: 'sofia', text: 'Those are MY blossoms he is throwing. Swap to me. I am not calm any more.' },
  },
];

export function storyFor(level: number): LevelStory {
  return STORY[Math.min(STORY.length, Math.max(1, level)) - 1];
}
