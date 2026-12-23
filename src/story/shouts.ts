/**
 * Four quick things to call out to a friend when you play together, each hero
 * in their own way of talking (see voices.ts). Short: they are read on the run.
 */
import type { HeroId } from '../characters/definitions';

export const SHOUT_KINDS = ['come', 'wait', 'help', 'nice'] as const;
export type ShoutKind = (typeof SHOUT_KINDS)[number];

/** What the button says. */
export const SHOUT_LABELS: Record<ShoutKind, string> = { come: 'COME ON!', wait: 'WAIT FOR ME!', help: 'HELP!', nice: 'NICE ONE!' };

export const SHOUTS: Record<HeroId, Record<ShoutKind, readonly string[]>> = {
  brooklyn: {
    come: ['Come on then, keep up!', "Move, fam! Curry's getting cold!"],
    wait: ['Yo, hold up, man!', 'Wait there, yeah?'],
    help: ['Yo! Bit of help, fam!', "It's getting peak over here!"],
    nice: ['Yo, that was cold!', 'Big up yourself, fam!'],
  },
  floyd: {
    come: ['Come, my bru, come!', 'Hurry up, hey! Braai is waiting!'],
    wait: ['Yoh, wait for me, bru!', "I'm coming just now! Now now!"],
    help: ['Eish! Help, my bru!', 'Haibo! There are too many!'],
    nice: ['Lekker, bru! Lekker!', 'Sharp sharp! Too good, hey!'],
  },
  alisha: {
    come: ['Come, come, come!', 'Today still, hey?'],
    wait: ['Yoh, wait for me, man!', 'Hey! Not so fast, my bru!'],
    help: ['Haibo! Somebody help, man!', 'Eish, a hand here, please!'],
    nice: ['Lekker shot, hey!', 'Ja, now THAT was sharp!'],
  },
  sofia: {
    come: ['This way. Quickly, please.', 'I am already there. Come.'],
    wait: ['One moment. I am coming.', 'Do not leave without me.'],
    help: ['A little help. Now, please.', 'I am calm. Come anyway.'],
    nice: ['Beautiful. Again, please.', 'Very good. I saw that.'],
  },
  michael: {
    come: ['Come nuh, dread!', 'Leh we go, leh we go!'],
    wait: ['Hold on, dread, hold on!', 'Easy, man! Wait for me!'],
    help: ['Dread! Reach over here, quick!', 'Pressure here, man! Come!'],
    nice: ['Respect, dread! Respect!', 'Is so you do it, man!'],
  },
  mimi: {
    come: ['Hurry up, you NPC!', 'Bro is walking. RUN!'],
    wait: ['Bruh, WAIT!', 'Hello?? Wait for me??'],
    help: ['Help! I am so cooked!', 'SOS! Not a drill!'],
    nice: ['W! Massive W!', 'Okay, that was fire!'],
  },
};
