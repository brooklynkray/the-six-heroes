/**
 * The story, as plain data: a short film before and after each level, and
 * what the heroes say to each other on the way. StoryScene and the HUD play
 * it. Each boss guards one of the five Dawn Stones stolen by the Hollow King.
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
      { who: 'brooklyn', shot: 'march', text: 'He gave the first stone to a troll. So we start with the troll.' },
      { who: 'floyd', shot: 'march', text: 'I brought the big hammer.' },
      { who: 'alisha', shot: 'march', text: 'Floyd, you only have the one hammer.' },
      { who: 'mimi', shot: 'team', text: 'Six of us and one of him? Easy. I will be captain!' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'My lovely ice... You are too warm, all of you. Too warm!' },
      { who: 'sofia', shot: 'stone', text: 'The first Dawn Stone. It is like holding sunshine in your hands.' },
      { who: 'michael', shot: 'team', text: 'One home. Four more to go. We don\'t stop now.' },
      { who: 'alisha', shot: 'team', text: 'The next one is up there. And I do mean UP there.' },
    ],
    banter: [
      { who: 'brooklyn', text: 'Stay close, everyone. Swap with me whenever you like!' },
      { who: 'alisha', text: 'Mind the ice. I am NOT carrying Floyd.' },
      { who: 'mimi', text: 'Why is it always snakes?' },
      { who: 'sofia', text: 'I can feel a draught. One of these walls is not real.' },
      null,
    ],
    taunt: 'WHO LET THE WARM ONES IN?',
    tip: { who: 'floyd', text: 'His ice is cracking! My hammer will hurt him most!' },
  },
  {
    intro: [
      { who: 'story', shot: 'stone', text: 'The second Dawn Stone powers a castle that sails between the stars.' },
      { who: 'mimi', shot: 'march', text: 'We are in SPACE! Nobody at football is going to believe this.' },
      { who: 'floyd', shot: 'march', text: 'Don\'t look down. Is there a down?' },
      { who: 'boss', shot: 'boss', text: 'Tiny warm creatures. I have eaten suns bigger than you.' },
      { who: 'michael', shot: 'team', text: 'Then you never tried one from the Spice Isle.' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'Beaten... by six specks of dust? The King will be furious!' },
      { who: 'mimi', shot: 'stone', text: 'Two stones to us, none to him. That is what I call a result!' },
      { who: 'king', shot: 'king', text: 'Two stones. How sweet. My shogun will not be so careless.' },
      { who: 'brooklyn', shot: 'team', text: 'A shogun. On a mountain. Rest your legs while you can.' },
    ],
    banter: [
      { who: 'floyd', text: 'A glowing beam that floats you up. I love this place.' },
      { who: 'alisha', text: 'Great view. Terrible railings.' },
      { who: 'brooklyn', text: 'High road or low road, we end up in the same place.' },
      { who: 'sofia', text: 'The lasers flicker before they fire. Be patient.' },
      { who: 'michael', text: 'That engine is singing. We are close now.' },
      null,
    ],
    taunt: 'I WILL HAVE YOUR LITTLE SUN FOR SUPPER.',
    tip: { who: 'mimi', text: 'He has never seen a football! Swap to me, I can hurt him!' },
  },
  {
    intro: [
      { who: 'story', shot: 'stone', text: 'The third Dawn Stone sleeps in the fire at the top of Mount Fuji.' },
      { who: 'sofia', shot: 'march', text: 'Look at the blossom. It should be spring here for ever.' },
      { who: 'alisha', shot: 'march', text: 'And now it only falls. That is his doing.' },
      { who: 'boss', shot: 'boss', text: 'I guard the summit. None pass my blade from the front.' },
      { who: 'brooklyn', shot: 'team', text: 'He just told us how to beat him. How very polite.' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'I am free of him... Take the stone. Bring back the spring.' },
      { who: 'sofia', shot: 'stone', text: 'Three stones. Look, the blossom is opening again!' },
      { who: 'king', shot: 'king', text: 'Enough. Two stones are left, and you will not reach them.' },
      { who: 'michael', shot: 'team', text: 'That is what the last three said.' },
      { who: 'mimi', shot: 'team', text: 'Same team tomorrow? Same team tomorrow!' },
    ],
    banter: [
      { who: 'mimi', text: 'Giant drums you can BOUNCE on? Best mountain ever.' },
      { who: 'floyd', text: 'These stones don\'t like me standing still.' },
      { who: 'alisha', text: 'Watch the petals. They show you when the wind is coming.' },
      { who: 'michael', text: 'A bit of heat. Now it feels like home.' },
      { who: 'sofia', text: 'We are above the clouds. Breathe, then jump.' },
      null,
    ],
    taunt: 'TURN BACK. MY SWORD DOES NOT SLEEP.',
    tip: { who: 'sofia', text: 'A good spirit is trapped in there. My light can reach it!' },
  },
  {
    intro: [
      { who: 'story', shot: 'stone', text: 'The fourth Dawn Stone kept a spice island afloat. Now the sea wants it back.' },
      { who: 'michael', shot: 'march', text: 'Smell that? Nutmeg, salt and rain. That is home, and he is drowning it.' },
      { who: 'floyd', shot: 'march', text: 'Sun, sea and a rum shop. I may never fight again.' },
      { who: 'alisha', shot: 'march', text: 'You had one rum on our honeymoon and proposed to me. We were already married.' },
      { who: 'story', shot: 'ship', text: 'Out in the storm sails a ship that sank three hundred years ago.' },
      { who: 'mimi', shot: 'ship', text: 'Dad. That boat has holes in it. Big ones.' },
      { who: 'brooklyn', shot: 'ship', text: 'Seen worse in the army. Sailed in worse, too.' },
      { who: 'boss', shot: 'boss', text: 'Three hundred years at sea, and not one drop left in the barrel!' },
      { who: 'brooklyn', shot: 'boss', text: 'Dead, soaking wet and out of rum. No wonder he is in a mood.' },
      { who: 'michael', shot: 'team', text: 'Nobody sinks my island. Follow me, and mind the tide.' },
    ],
    outro: [
      { who: 'boss', shot: 'beaten', text: 'Sunk again... Tell me, lad. Is the rum shop still open?' },
      { who: 'michael', shot: 'beaten', text: 'For you, Captain? First one is on the house. Then you rest.' },
      { who: 'sofia', shot: 'stone', text: 'Four stones. Listen, the whole island is singing.' },
      { who: 'story', shot: 'rumshop', text: 'And so the oldest bar tab in the Caribbean was finally settled.' },
      { who: 'boss', shot: 'rumshop', text: 'It goes straight through me these days. But the THOUGHT is lovely.' },
      { who: 'floyd', shot: 'rumshop', text: 'I have made a decision. This barrel and I are getting married.' },
      { who: 'alisha', shot: 'rumshop', text: 'Good luck to it. It has not heard you snore yet.' },
      { who: 'mimi', shot: 'team', text: 'I swam further than Dad. Write that down, somebody.' },
      { who: 'brooklyn', shot: 'team', text: 'I was guarding the rear. My knees have retired without telling me.' },
      { who: 'king', shot: 'king', text: 'Four stones. Then bring them to me. I have waited for you in the dark.' },
      { who: 'floyd', shot: 'team', text: 'Creepy. So... one for the road?' },
      { who: 'alisha', shot: 'team', text: 'That is what you said four worlds ago, my love.' },
    ],
    banter: [
      { who: 'michael', text: 'Jump to swim, and keep on jumping. Floyd, that means legs.' },
      { who: 'floyd', text: 'A ship full of rum, and it is ALL sea water. This is a crime scene.' },
      { who: 'brooklyn', text: 'The tide goes out, the tide comes in. Like my hairline, minus the coming in.' },
      { who: 'sofia', text: 'Jellyfish. Beautiful, silent, and they sting. I respect that.' },
      { who: 'alisha', text: 'Wind, rain and wet boots. Lovely holiday, Michael. Five stars.' },
      null,
    ],
    taunt: 'WHO DRANK MY RUM?',
    tip: { who: 'michael', text: 'He fears the chains that he died in. Swap to me, I have plenty!' },
  },
];

export function storyFor(level: number): LevelStory {
  return STORY[Math.min(STORY.length, Math.max(1, level)) - 1];
}
