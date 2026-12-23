/** The opening movie, as words and an order of shots. MovieScene builds the sets. */
import type { HeroId } from '../characters/definitions';
import type { SfxName } from '../audio/Audio';

export interface MovieLine {
  /** nobody: the storyteller */
  who?: HeroId | 'king';
  text: string;
  /** how long it stays, if not worked out from its length */
  ms?: number;
  /** something for the set to do */
  cue?: string;
  sfx?: SfxName;
}

export interface MovieShot {
  set: 'morning' | 'worlds' | 'eclipse' | 'king' | 'monsters' | 'kitchen' | 'rollcall' | 'march';
  /** time before the first line (or the whole shot, if nobody speaks) */
  ms?: number;
  lines: MovieLine[];
}

/** longest line that fits the bar in two rows */
export const MAX_MOVIE_LINE = 112;

export const MOVIE: readonly MovieShot[] = [
  { set: 'morning', ms: 900, lines: [
    { text: 'Once, every world had a morning.' },
    { text: 'Five Dawn Stones saw to that. Nobody ever thought to say thank you.' },
  ] },
  { set: 'worlds', ms: 1500, lines: [
    { text: 'There was snow, and stars, and blossom, and a sea as warm as soup.', ms: 4200 },
  ] },
  { set: 'eclipse', ms: 2900, lines: [
    { text: 'Then one day, just before dinner, somebody put the sun out.', ms: 4000 },
  ] },
  { set: 'king', ms: 2500, lines: [
    { who: 'king', text: 'No more mornings.', ms: 2100, cue: 'roar' },
    { who: 'king', text: 'No more songs. Only me, and the quiet.', ms: 3200, cue: 'calm' },
  ] },
  { set: 'monsters', ms: 700, lines: [
    { text: 'The Hollow King gave four of the stones to four monsters. The last he kept for himself.', ms: 4800 },
  ] },
  { set: 'kitchen', ms: 700, lines: [
    { text: "Meanwhile, at Brooklyn's house...", ms: 2000 },
    { who: 'brooklyn', text: "Yo, what's good! Curry's up in five. Nobody touch the naga wings." },
    { who: 'floyd', text: 'Keep that naga shit off my braai, bru.' },
    { who: 'mimi', text: 'Bruh. Who turned off the SUN?', cue: 'dark' },
    { who: 'alisha', text: 'Floyd, my love. What did you touch?' },
    { who: 'sofia', text: 'It was not him. Look, up there. Somebody has stolen the morning.' },
    { who: 'michael', text: 'Then we go and take it back, dread. Who coming?', cue: 'hope' },
    { who: 'brooklyn', text: 'Say less. Let me turn the rice off. We eat when we get back.', cue: 'go' },
  ] },
  { set: 'rollcall', ms: 7500, lines: [] },
  { set: 'march', ms: 700, lines: [
    { text: 'Six friends. Five stones. And one curry, going cold.', ms: 4200 },
    { text: '', ms: 1500, cue: 'end' },
  ] },
];
