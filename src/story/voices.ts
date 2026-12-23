/**
 * What the heroes shout while you play, each in their own way of talking:
 *
 *  - Brooklyn: northern, ex British Army, with a bit of London on top.
 *  - Floyd and Alisha: South African.
 *  - Michael: Grenadian.
 *  - Mimi: a British teenager, fluent in internet.
 *  - Sofia: calm, kind, and drier than she looks.
 *
 * Short on purpose: you have to read them in the middle of a fight.
 */
import type { HeroId } from '../characters/definitions';

/** When somebody might say something. */
export type Moment = 'swap' | 'kill' | 'hurt' | 'low' | 'treasure' | 'team' | 'idle' | 'back';
export const MOMENTS: readonly Moment[] = ['swap', 'kill', 'hurt', 'low', 'treasure', 'team', 'idle', 'back'];

/** How often each moment gets a line. The big ones always do. */
export const CHATTINESS: Record<Moment, number> = { swap: 0.55, kill: 0.22, hurt: 0.3, low: 1, treasure: 0.6, team: 1, idle: 1, back: 1 };

/** Longest line that is comfortable to read at a glance. */
export const MAX_BARK = 34;

export const VOICES: Record<HeroId, Record<Moment, readonly string[]>> = {
  brooklyn: {
    swap: ['Yo!', 'Yo yo yo!', 'Ey up!', 'Right, crack on.', 'Stand to!', 'On me, lads and lasses!', 'Say less.'],
    kill: ['Have that!', 'Jog on, pal.', 'Allow it, bruv.', 'Target down.', 'Sit down, son.', 'Too easy, innit.', 'Absolute doughnut.'],
    hurt: ['Oi!', 'Cheeky sod!', 'Yo, allow it, man!', 'Ow! Flipping heck!', "That's bang out of order!"],
    low: ['Hanging out here, fam!', "I've had better days, me.", 'Medic! Or a brew. Either.'],
    treasure: ['Get in!', 'Yo, happy days!', "That's peng, that.", 'Finders keepers, innit.'],
    team: ['Yo! Whole squad, on me!', 'Section, ATTACK!', 'Up and at em!'],
    idle: ['Brew, anyone?', "I'm not on stag all night, pal.", 'Hurry up and wait. Classic.', 'Yo. You still there, fam?', "Is it scoff time yet?"],
    back: ['Right. That never happened.', 'Yo, I meant to do that.', 'Dust off. Crack on.'],
  },
  floyd: {
    swap: ['Howzit, bru!', 'Sharp sharp!', 'Hammer time, my bru.', "Ja, I'm here, I'm here.", 'Lekker, my turn!'],
    kill: ['Lekker!', 'Voetsek!', 'Shame, man. Sleep tight.', 'Flat like a pancake, bru.', 'Next!', 'Sorry, my bru. Not sorry.'],
    hurt: ['Eish!', 'Yoh!', 'Haibo! Not the ponytail!', 'Ag, no man!', 'Yoh, that was rude!'],
    low: ['Eish, I need a braai, bru.', 'Ja, no, this is not lekker.', 'Yoh. Tell Alisha I was brave.'],
    treasure: ['Lekker, bru!', 'Ja! Braai money!', 'Yoh, look at this!'],
    team: ['Come, my bru, come!', 'Now we klap them!', 'All together! Lekker!'],
    idle: ["I'll move just now, bru.", 'Now now. Not NOW now.', 'Who has the braai tongs?', 'My arms are tired of being big.'],
    back: ['Ja, no, I am fine.', 'Eish. Nobody saw that, hey?', 'Again, bru. Harder.'],
  },
  alisha: {
    swap: ['Howzit!', 'Step aside, my bru.', 'Sharp, I have got this.', 'Ja, let me fix it.', 'Watch and learn, hey.'],
    kill: ['Bullseye, bru!', 'Shame, hey.', 'Lekker shot, Alisha.', 'Voetsek, man!', 'Did you SEE that, Floyd?', 'Sharp sharp. Bye now.'],
    hurt: ['Haibo!', 'Yoh! Mind the hair!', 'Eish, man!', 'Hey! Who raised you?', 'Is it? Is it, hey?'],
    low: ['Eish, this is not lekker.', 'Yoh, I need five minutes.', 'Floyd! Do something, man!'],
    treasure: ['Ooh, lekker!', 'Ja, that is mine.', 'Shiny! Sharp sharp!'],
    team: ['Everybody, NOW now!', 'Come, come, come!', 'Klap them, my bru!'],
    idle: ['He said "just now". An hour ago.', 'Are we going, or is it?', 'I could be at a braai, hey.', 'Yoh, my feet.'],
    back: ['Haibo. Never again.', 'Ja, laugh. Go on.', 'Shame, that was me, hey.'],
  },
  sofia: {
    swap: ['My turn.', 'Gently now.', 'I am ready.', 'Sabai sabai.'],
    kill: ['Rest now.', 'Too slow.', 'That was the polite version.', 'Goodnight.', 'Mai pen rai.'],
    hurt: ['Rude.', 'Ow. Noted.', 'I felt that.', 'I will remember you.'],
    low: ['A little help, please.', 'I am calm. I am VERY calm.', 'Breathe. Then run.'],
    treasure: ['How pretty.', 'For the wedding fund.', 'I knew it was there.'],
    team: ['All of us, together!', 'Now you have done it.', 'Light the way!'],
    idle: ['Take your time. I will not.', 'Listen. Quiet is nice.', 'Is anybody else hungry?', 'I could nap here.'],
    back: ['Mai pen rai. Again.', 'We do not speak of that.', 'Breathe. Once more.'],
  },
  michael: {
    swap: ["Wha' happenin', dread?", 'You good, dread?', 'Jab Jab in the place!', 'Leave this one to me, dread.', 'Spice Isle, stand up!'],
    kill: ['Rest yourself, dread.', 'Is so we do it!', 'Too easy, dread.', 'Go home, nuh!', 'Tell them who send you.', 'Respect. But no.'],
    hurt: ['Eh! Easy, dread!', "Wha' wrong with you, man?", 'Oh, is so?', 'You mad or what, dread?'],
    low: ['Pressure, dread. Pressure.', 'Not today. Not me, dread.', 'I need a rum for this one.'],
    treasure: ['Blessings, dread!', 'Drinks on me tonight!', 'Sweet like nutmeg!'],
    team: ['One people! Come, dread!', 'Jump up! JUMP UP!', 'All ah we, together!'],
    idle: ['We liming, or we fighting?', "What's the scene, dread?", 'Take time, dread. No rush.', 'Any oil down in this place?'],
    back: ['We go again, dread.', 'You good? I good. Come.', 'Jab Jab does not stay down.'],
  },
  mimi: {
    swap: ['Six seven!', 'Main character is here.', 'Bruh, finally.', "Let me cook.", 'Hiii besties!'],
    kill: ['Cooked!', 'No cap, too easy.', 'Skill issue.', 'Bro got sent to the lobby.', 'Six SEVEN!', 'L plus ratio.', 'And that is a W.'],
    hurt: ['Bruh.', 'Ref! REF!', 'Not cool, bro!', 'Ow! Minus aura!', 'Lowkey that hurt.'],
    low: ["I'm so cooked.", 'Chat, are we cooked?', 'One heart. Clutch time.', 'Dad! DAD!'],
    treasure: ['W loot!', 'Slay!', 'No way. No WAY!', 'Plus a thousand aura!'],
    team: ['Squad! Squad! SQUAD!', "We're so back!", 'Everyone lock in!'],
    idle: ['Chat, is this real?', 'Bro is AFK.', "It's giving loading screen.", 'Hello? Lag?', 'Six... seven...'],
    back: ['That was lag. No cap.', 'Nobody clip that.', "We're so back."],
  },
};

/** Something for `who` to say at this moment, never the same line twice running. */
export function pickBark(who: HeroId, moment: Moment, last: string, roll = Math.random()): string {
  const lines = VOICES[who][moment].filter((l) => l !== last);
  return lines[Math.min(lines.length - 1, Math.floor(roll * lines.length))];
}
