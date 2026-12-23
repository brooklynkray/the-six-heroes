import { describe, it, expect } from 'vitest';
import { STORY } from '../src/story/story';
import { MOVIE, MAX_MOVIE_LINE } from '../src/story/movie';
import { LEVELS } from '../src/levels';
import { FONT_CHARS } from '../src/art/font';
import { HERO_ORDER } from '../src/characters/definitions';

describe('the story', () => {
  it('has a film before and after every level, and a word for every section', () => {
    expect(STORY.length).toBe(LEVELS.length);
    STORY.forEach((s, i) => {
      expect(s.intro.length).toBeGreaterThan(2);
      expect(s.outro.length).toBeGreaterThan(2);
      expect(s.banter.length).toBe(LEVELS[i].build().sections.length);
    });
  });
  it('gives all six heroes something to say in every level', () => {
    for (const s of STORY) {
      const who = new Set([...s.intro, ...s.outro, ...s.banter, s.tip].map((l) => l?.who));
      for (const id of HERO_ORDER) expect(who, id).toContain(id);
    }
  });
  it('fits the speech box and only uses letters the font has', () => {
    for (const s of STORY) {
      for (const l of [...s.intro, ...s.outro]) expect(l.text.length, l.text).toBeLessThanOrEqual(96);
      const all = [...s.intro, ...s.outro, s.tip].map((l) => l.text).concat(s.taunt, s.banter.map((b) => b?.text ?? ''));
      for (const ch of all.join('').toUpperCase()) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
    }
  });
  it('the hero who gives the tip is the one the boss is weak to', () => {
    STORY.forEach((s, i) => expect(s.tip.who).toBe(LEVELS[i].theme.boss.weakTo));
  });
});

describe('the opening movie', () => {
  const lines = MOVIE.flatMap((s) => s.lines);
  it('fits its captions, in letters the font has', () => {
    for (const l of lines) {
      // the storyteller gets narrower lines than the heroes
      expect(l.text.length, l.text).toBeLessThanOrEqual(l.who && l.who !== 'king' ? MAX_MOVIE_LINE : 92);
      for (const ch of l.text.toUpperCase()) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
    }
  });
  it('gives all six heroes a line, and is over in about a minute', () => {
    for (const id of HERO_ORDER) expect(lines.some((l) => l.who === id), id).toBe(true);
    const ms = MOVIE.reduce((t, s) => t + (s.ms ?? 500) + s.lines.reduce((n, l) => n + (l.ms ?? 1500 + l.text.length * 48), 0), 0);
    expect(ms).toBeGreaterThan(45000);
    expect(ms).toBeLessThan(80000);
  });
});
