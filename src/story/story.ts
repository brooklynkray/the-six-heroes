/**
 * The story, as plain data: a short film before and after each level, and
 * what the heroes say to each other on the way. StoryScene and the HUD play
 * it. What they shout in the middle of a fight is in voices.ts. Each boss guards one of the five Dawn Stones stolen by the Hollow King.
 */
import type { HeroId } from '../characters/definitions';

export type Speaker = HeroId | 'boss' | 'king' | 'story';

/** What is on stage: the heroes marching, standing together, facing the boss, the stone, the Hollow King, the ghost ship in a storm, or the rum shop. */
export type Shot = 'march' | 'team' | 'boss' | 'beaten' | 'stone' | 'king' | 'ship' | 'rumshop';

export interface Line {
  who: Speaker;
  text: string;
  shot: Shot;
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
      { who: 'story', shot: 'stone', text: 'Five Dawn Stones once kept every world warm and bright.' },
      { who: 'story', shot: 'king', text: 'Then, in a single night, the Hollow King stole them all.' },
      { who: 'king', shot: 'king', text: 'No more mornings. No more songs. Only me, and the quiet.' },
      { who: 'brooklyn', shot: 'march', text: 'Yo. First stone\'s gone to a troll. So first job is the troll, innit. Crack on.' },
      { who: 'floyd', shot: 'march', text: 'Howzit, bru! I brought the big hammer.' },
      { who: 'alisha', shot: 'march', text: 'Floyd, my bru, you only HAVE the one hammer.' },
      { who: 'mimi', shot: 'team', text: 'Six of us, one of him? No cap, he is cooked. I call captain!' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'My lovely ice... You are too warm, all of you. Too warm!' },
      { who: 'sofia', shot: 'stone', text: 'The first Dawn Stone. It is like holding sunshine in your hands.' },
      { who: 'michael', shot: 'team', text: 'Bless up, dread! One home, four to go. We not stopping now.' },
      { who: 'alisha', shot: 'team', text: 'Yoh. The next one is up there, hey. And I do mean UP there.' },
    ],
    banter: [
      { who: 'brooklyn', text: 'Yo, stay close, you lot. Swap me out whenever, I\'m not proud.' },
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
      { who: 'story', shot: 'stone', text: 'The second Dawn Stone powers a castle that sails between the stars.' },
      { who: 'mimi', shot: 'march', text: 'We are in SPACE! Bruh. Nobody at football is going to believe this.' },
      { who: 'floyd', shot: 'march', text: 'Yoh, don\'t look down, bru. Wait. Is there a down?' },
      { who: 'boss', shot: 'boss', text: 'Tiny warm creatures. I have eaten suns bigger than you.' },
      { who: 'michael', shot: 'team', text: 'Then you never taste one from the Spice Isle, dread.' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'Beaten... by six specks of dust? The King will be furious!' },
      { who: 'mimi', shot: 'stone', text: 'Two nil! Massive W for us, minus aura for him!' },
      { who: 'king', shot: 'king', text: 'Two stones. How sweet. My shogun will not be so careless.' },
      { who: 'brooklyn', shot: 'team', text: 'A shogun. Up a mountain. Get a brew on, fam, tomorrow is going to be long.' },
    ],
    banter: [
      { who: 'floyd', text: 'A beam that floats you up? Lekker, bru. I am getting one for the house.' },
      { who: 'alisha', text: 'Lekker view, hey. Terrible railings.' },
      { who: 'brooklyn', text: 'High road or low road, same RV. That\'s army for same place, innit.' },
      { who: 'sofia', text: 'The lasers flicker before they fire. Be patient.' },
      { who: 'michael', text: 'You hear that engine, dread? She singing. We close now.' },
      null,
    ],
    taunt: 'I WILL HAVE YOUR LITTLE SUN FOR SUPPER.',
    tip: { who: 'mimi', text: 'Bro has never seen a football! Swap to me and let me cook!' },
  },
  {
    intro: [
      { who: 'story', shot: 'stone', text: 'The third Dawn Stone sleeps in the fire at the top of Mount Fuji.' },
      { who: 'sofia', shot: 'march', text: 'Look at the blossom. It should be spring here for ever.' },
      { who: 'alisha', shot: 'march', text: 'And now it only falls. Shame, hey. That is his doing.' },
      { who: 'boss', shot: 'boss', text: 'I guard the summit. None pass my blade from the front.' },
      { who: 'brooklyn', shot: 'team', text: 'Yo, did he just tell us how to beat him? What a top lad.' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'I am free of him... Take the stone. Bring back the spring.' },
      { who: 'sofia', shot: 'stone', text: 'Three stones. Look, the blossom is opening again!' },
      { who: 'king', shot: 'king', text: 'Enough. Two stones are left, and you will not reach them.' },
      { who: 'michael', shot: 'team', text: 'Easy, dread. That is what the last three said.' },
      { who: 'mimi', shot: 'team', text: 'Same squad tomorrow? Same squad tomorrow! Six SEVEN!' },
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
      { who: 'story', shot: 'stone', text: 'The fourth Dawn Stone kept a spice island afloat. Now the sea wants it back.' },
      { who: 'michael', shot: 'march', text: 'Smell that, dread? Nutmeg, salt and rain. That is home, and he drowning it.' },
      { who: 'floyd', shot: 'march', text: 'Sun, sea and a rum shop? Lekker, bru. I may never fight again.' },
      { who: 'alisha', shot: 'march', text: 'You had one rum on our honeymoon and proposed to me. We were already married.' },
      { who: 'story', shot: 'ship', text: 'Out in the storm sails a ship that sank three hundred years ago.' },
      { who: 'mimi', shot: 'ship', text: 'Dad. That boat is cooked. Look at the HOLES in it.' },
      { who: 'brooklyn', shot: 'ship', text: 'Seen worse in the army, me. Sailed in worse, and all.' },
      { who: 'boss', shot: 'boss', text: 'Three hundred years at sea, and not one drop left in the barrel!' },
      { who: 'brooklyn', shot: 'boss', text: 'Dead, soaking wet and out of rum. No wonder he\'s threaders, fam.' },
      { who: 'michael', shot: 'team', text: 'Nobody sinking my island, dread. Follow me, and mind the tide.' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'Sunk again... Tell me, lad. Is the rum shop still open?' },
      { who: 'michael', shot: 'beaten', text: 'For you, Captain? First one on the house, dread. Then you rest.' },
      { who: 'sofia', shot: 'stone', text: 'Four stones. Listen, the whole island is singing.' },
      { who: 'story', shot: 'rumshop', text: 'And so the oldest bar tab in the Caribbean was finally settled.' },
      { who: 'boss', shot: 'rumshop', text: 'It goes straight through me these days. But the THOUGHT is lovely.' },
      { who: 'floyd', shot: 'rumshop', text: 'I have made a decision, bru. This barrel and I are getting married.' },
      { who: 'alisha', shot: 'rumshop', text: 'Shame, good luck to it. It has not heard you snore yet.' },
      { who: 'mimi', shot: 'team', text: 'I swam further than Dad. No cap. Somebody clip that.' },
      { who: 'brooklyn', shot: 'team', text: 'I was guarding the rear, innit. My knees have retired without telling me.' },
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
];

export function storyFor(level: number): LevelStory {
  return STORY[Math.min(STORY.length, Math.max(1, level)) - 1];
}
