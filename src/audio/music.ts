/**
 * Original chiptune themes, written as note strings. Each token is one
 * eighth-note step: a note (e.g. "D5", "C#4", "Bb2"), "-" to hold the
 * previous note, or "." for silence. "|" is only a bar marker.
 */
export interface Theme {
  bpm: number;
  lead: string;
  /** the second time round, over the same bass (the tune again if there is none) */
  verse?: string;
  /** never takes a quieter pass: boss music */
  driving?: boolean;
  bass: string;
  drums: string;
  /** Optional arpeggio voice built from the bass roots. */
  arp?: boolean;
  /** lead voice: 'square' (default) or a softer wave */
  wave?: 'square' | 'triangle' | 'sine' | 'sawtooth';
  /** plucked lead that fades away, like a koto, instead of a held tone */
  pluck?: boolean;
  /** a slow pitch wobble on the lead (cents), for an eerie feel */
  vibrato?: number;
}

export const THEMES: Record<'title' | 'outside' | 'dungeon' | 'boss' | 'space' | 'station' | 'alien' | 'sakura' | 'cave' | 'oni' | 'isle' | 'reef' | 'captain' | 'hollow' | 'dark' | 'river' | 'king' | 'camp', Theme> = {
  title: {
    bpm: 96,
    lead: 'G4 - - - D5 - - - C5 - B4 - A4 - - - | B4 - - - G4 - - - A4 - - - - - - - | G4 - - - D5 - - - E5 - D5 - C5 - B4 - | A4 - B4 - C5 - A4 - G4 - - - - - - -',
    verse: 'B4 - - - D5 - G5 - F#5 - E5 - D5 - B4 - | G4 - - - B4 - E5 - D5 - - - - - - - | D5 - - - G5 - F#5 - E5 - G5 - E5 - C5 - | F#4 - A4 - D5 - C5 - B4 - - - - - - -',
    bass: 'G2 - - - - - - - E2 - - - - - - - | C2 - - - - - - - D2 - - - - - - - | G2 - - - - - - - C2 - - - - - - - | D2 - - - - - - - G2 - - - - - - -',
    drums: 'k . . . h . . . s . . . h . . . | k . . . h . . . s . . . h . h .',
    arp: true,
  },
  outside: {
    bpm: 132,
    lead: 'D5 - A4 - D5 E5 F5 - E5 - D5 - C5 - A4 - | Bb4 - - - A4 - G4 - A4 - - - - - . . | D5 - A4 - D5 E5 F5 - G5 - A5 - G5 F5 E5 - | F5 - E5 - D5 - C#5 - D5 - - - - - . .',
    verse: 'F5 - - D5 A4 - D5 - E5 - - C5 G4 - C5 - | D5 - - Bb4 F4 - Bb4 - C#5 - - A4 E4 - A4 - | F5 - - D5 A4 - D5 - A5 - - F5 C5 - F5 - | D5 - Bb4 - C#5 - E5 - D5 - - - - - . .',
    bass: 'D3 - D3 - A2 - D3 - C3 - C3 - G2 - C3 - | Bb2 - Bb2 - F2 - Bb2 - A2 - A2 - E2 - A2 - | D3 - D3 - A2 - D3 - F3 - F3 - C3 - C3 - | Bb2 - Bb2 - A2 - A2 - D3 - D3 - A2 - D3 -',
    drums: 'k . h . s . h . k k h . s . h . | k . h . s . h . k . h k s . h h',
  },
  dungeon: {
    bpm: 100,
    lead: 'A4 - - - C5 - B4 - A4 - - - E4 - - - | F4 - - - G4 - E4 - A4 - - - - - . . | A4 - C5 - E5 - D5 - C5 - B4 - G#4 - - - | A4 - - - E4 - - - A4 - - - - - . .',
    verse: 'C5 - - - E5 - - - C5 - - - A4 - - - | D5 - - - F5 - D5 - B4 - - - G#4 - - - | C5 - E5 - A5 - E5 - F5 - C5 - A4 - - - | G#4 - B4 - E5 - D5 - C5 - - - - - . .',
    bass: 'A2 - - - - - - - F2 - - - - - - - | D2 - - - - - - - E2 - - - - - - - | A2 - - - - - - - F2 - - - - - - - | E2 - - - - - - - A2 - - - - - - -',
    drums: 'k . . . h . . . s . . . h . . . | k . . . h . . . s . . k h . . .',
    arp: true,
  },
  boss: {
    bpm: 152,
    lead: 'E5 E5 - E5 G5 - E5 - D5 - E5 - B4 - - - | E5 E5 - E5 G5 - A5 - B5 - A5 - G5 - F#5 - | C5 C5 - C5 E5 - C5 - B4 - C5 - D5 - - - | E5 - B4 - G4 - B4 - E5 - - - . . . .',
    verse: 'B4 - E5 - G5 - - F#5 E5 - B4 - G4 - - - | B4 - E5 - G5 - B5 - A5 - - G5 F#5 - D5 - | G5 - - E5 C5 - E5 - F#5 - - D5 A4 - D5 - | G5 - F#5 - D#5 - B4 - E5 - - - . . . .',
    driving: true,
    bass: 'E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 | E2 E3 E2 E3 E2 E3 E2 E3 D2 D3 D2 D3 D2 D3 D2 D3 | C2 C3 C2 C3 C2 C3 C2 C3 D2 D3 D2 D3 D2 D3 D2 D3 | E2 E3 E2 E3 B1 B2 B1 B2 E2 E3 E2 E3 E2 E3 E2 E3',
    drums: 'k h s h k k s h k h s h k k s s',
  },
  // ---- Level 2: The Star Citadel (slow and eerie: something is watching)
  space: {
    bpm: 92,
    lead: 'E5 - - - F5 - - - E5 - B4 - Bb4 - - - | A4 - - - G4 - F4 - E4 - - - - - . . | E5 - - - G5 - F5 - E5 - - - Bb4 - - - | C5 - B4 - Bb4 - B4 - E4 - - - - - . .',
    bass: 'E2 - - - - - - - F2 - - - - - - - | E2 - - - - - - - Bb1 - - - - - - - | E2 - - - - - - - G2 - - - - - - - | F2 - - - - - - - E2 - - - - - - -',
    drums: 'k . . . . . h . s . . . . . h . | k . . . . . h . s . . h . . . .',
    arp: true,
    wave: 'triangle',
    vibrato: 18,
  },
  station: {
    bpm: 70,
    lead: 'B4 - - - - - C5 - B4 - - - F4 - - - | . . . . G4 - F#4 - F4 - - - - - . . | D5 - - - C#5 - - - C5 - - - B4 - - - | F4 - - - - - - - B3 - - - - - . .',
    bass: 'B1 - - - - - - - C2 - - - - - - - | B1 - - - - - - - F2 - - - - - - - | B1 - - - - - - - C2 - - - - - - - | F1 - - - - - - - B1 - - - - - - -',
    drums: 'k . . . . . . . s . . . . . . . | k . . . . . k . s . . . . . h .',
    arp: true,
    vibrato: 25,
  },
  alien: {
    bpm: 144,
    lead: 'A4 A4 - C5 - A4 D#5 - E5 - - - G5 - E5 - | A4 A4 - C5 - A4 D#5 - E5 - D5 - C5 - B4 - | F5 F5 - E5 - D5 - C5 - D5 - E5 - - - - | A5 - G#5 - E5 - B4 - A4 - - - . . . .',
    driving: true,
    bass: 'A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 | A1 A2 A1 A2 A1 A2 A1 A2 G1 G2 G1 G2 G1 G2 G1 G2 | F1 F2 F1 F2 F1 F2 F1 F2 G1 G2 G1 G2 G1 G2 G1 G2 | A1 A2 A1 A2 E1 E2 E1 E2 A1 A2 A1 A2 A1 A2 A1 A2',
    drums: 'k h s h k k s h k h s k k k s s',
    vibrato: 12,
  },
  // ---- Level 3: Mount Fuji (the "in" scale: D Eb G A Bb, a plucked koto lead)
  sakura: {
    bpm: 100,
    lead: 'A4 - D5 - Eb5 - D5 - A4 - - - G4 - A4 - | Bb4 - A4 - G4 - D4 - Eb4 - - - D4 - - - | A4 - D5 - Eb5 - G5 - A5 - G5 - Eb5 - D5 - | Bb4 - A4 - G4 - A4 - D4 - - - - - . .',
    bass: 'D2 - - - A2 - - - D2 - - - G2 - - - | Bb1 - - - F2 - - - D2 - - - A1 - - - | D2 - - - A2 - - - G2 - - - D3 - - - | Eb2 - - - Bb1 - - - D2 - - - D2 - - -',
    drums: 'k . . h . . h . s . . h . . h . | k . . h . . h . s . h h . s . . .',
    wave: 'triangle',
    pluck: true,
  },
  cave: {
    bpm: 80,
    lead: 'D4 - - - Eb4 - - - - - A4 - G4 - - - | Eb4 - - - D4 - - - - - - - . . . . | A4 - - - Bb4 - - - A4 - Eb4 - D4 - - - | G3 - - - A3 - - - D4 - - - - - . .',
    bass: 'D2 - - - - - - - Eb2 - - - - - - - | D2 - - - - - - - A1 - - - - - - - | D2 - - - - - - - Bb1 - - - - - - - | G1 - - - A1 - - - D2 - - - - - - -',
    drums: 'k . . . . . . . s . . . . . . . | k . . . . . k . s . . . . . h .',
    arp: true,
    wave: 'triangle',
    pluck: true,
    vibrato: 15,
  },
  oni: {
    bpm: 150,
    lead: 'E5 - F5 - E5 - B4 - C5 - B4 - A4 - - - | E5 - F5 - A5 - B5 - C6 - B5 - A5 - F5 - | E5 E5 - F5 - E5 - C5 - B4 - A4 - B4 - - | C5 - B4 - F4 - B4 - E4 - - - . . . .',
    driving: true,
    bass: 'E2 E3 E2 E3 E2 E3 E2 E3 F2 F3 F2 F3 F2 F3 F2 F3 | E2 E3 E2 E3 E2 E3 E2 E3 A1 A2 A1 A2 B1 B2 B1 B2 | C2 C3 C2 C3 C2 C3 C2 C3 B1 B2 B1 B2 B1 B2 B1 B2 | A1 A2 A1 A2 F1 F2 F1 F2 E2 E3 E2 E3 E2 E3 E2 E3',
    drums: 'k . k . s . k k k . k . s s k .',
  },
  // ---- Level 4: The Sunken Isle (a steel-pan calypso, then the deep, then a shanty gone wrong)
  isle: {
    bpm: 116,
    lead: 'G4 - C5 E5 - G5 - E5 C5 - D5 E5 - C5 - - | A4 - C5 F5 - A5 - F5 G5 - F5 E5 - D5 - - | G4 - C5 E5 - G5 - E5 A5 - G5 E5 - C5 - - | D5 - F5 E5 - D5 - B4 C5 - - - . . . .',
    verse: 'E5 - G5 C6 - G5 - E5 G5 - E5 C5 - E5 - - | F5 - A5 C6 - A5 - F5 B4 - D5 G5 - D5 - - | E5 - G5 C6 - G5 - E5 C5 - E5 A5 - E5 - - | A4 - D5 F5 - D5 - B4 C5 - - - . . . .',
    bass: 'C2 - - G2 - - C3 - C2 - - G2 - - E2 - | F2 - - C3 - - F2 - G2 - - D3 - - G2 - | C2 - - G2 - - C3 - A2 - - E2 - - A2 - | D2 - - G2 - - B2 - C2 - - G2 - - C2 -',
    drums: 'k . h s . h k . k . h s . h s h',
    arp: true,
    wave: 'triangle',
    pluck: true,
  },
  reef: {
    bpm: 72,
    lead: 'E5 - - - - - B4 - C5 - - - A4 - - - | F4 - - - A4 - - - G4 - - - - - . . | E5 - - - - - G5 - A5 - - - E5 - - - | D5 - - - B4 - - - A4 - - - - - . .',
    bass: 'A1 - - - - - - - F2 - - - - - - - | D2 - - - - - - - E2 - - - - - - - | A1 - - - - - - - F2 - - - - - - - | E2 - - - - - - - A1 - - - - - - -',
    drums: 'k . . . . . . . . . h . . . . . | . . . . k . . . . . h . . . h .',
    arp: true,
    wave: 'sine',
    vibrato: 14,
  },
  captain: {
    bpm: 178,
    lead: 'D5 - D5 D5 - E5 F5 - D5 A4 - - | C5 - C5 C5 - D5 E5 - C5 G4 - - | D5 - D5 D5 - E5 F5 - G5 A5 - F5 | E5 - C5 A4 - C#5 D5 - - D5 - . | A5 - A5 G5 - F5 G5 - E5 C5 - - | F5 - F5 E5 - D5 E5 - C#5 A4 - - | D5 - F5 A5 - F5 Bb5 - A5 G5 - E5 | F5 - E5 C#5 - A4 D5 - - - - .',
    driving: true,
    bass: 'D2 - A2 D3 - A2 D2 - A2 D3 - A2 | C2 - G2 C3 - G2 C2 - G2 C3 - G2 | D2 - A2 D3 - A2 F2 - C3 F3 - C3 | A1 - E2 A2 - E2 D2 - A2 D3 - A2 | F2 - C3 F3 - C3 C2 - G2 C3 - G2 | D2 - A2 D3 - A2 A1 - E2 A2 - E2 | D2 - A2 D3 - A2 G2 - D3 G3 - D3 | A1 - E2 A2 - E2 D2 - A2 D2 - A2',
    drums: 'k . h s . h k . k s . h | k . h s . h k k k s s s',
  },
  // ---- the films: the morning gone, and supper by the fire
  hollow: {
    bpm: 84,
    lead: 'D4 - - - F4 - - - A4 - - - G#4 - - - | A4 - - - - - F4 - D4 - - - - - . . | C5 - - - Bb4 - A4 - G4 - - - F4 - - - | E4 - - - C#4 - - - D4 - - - - - . .',
    verse: 'A4 - - - D5 - - - F5 - - - E5 - C#5 - | D5 - - - - - A4 - F4 - - - - - . . | A4 - - - D5 - C5 - Bb4 - - - A4 - - - | G4 - - - E4 - - - D4 - - - - - . .',
    bass: 'D2 - - - - - - - Bb1 - - - - - - - | D2 - - - - - - - D2 - - - - - - - | F2 - - - - - - - G2 - - - - - - - | A1 - - - - - - - D2 - - - - - - -',
    drums: 'k . . . . . . . s . . . . . k . | k . . . . . . . s . . . . . h .',
    arp: true,
    wave: 'triangle',
    vibrato: 20,
  },
  // ---- Level 5: The Hollow Castle
  // a heartbeat, and not much else
  dark: {
    bpm: 66,
    lead: 'D4 - - - . . . . Eb4 - - - . . . . | D4 - - - . . . . A3 - - - - - . . | F4 - - - . . . . E4 - - - Eb4 - - - | D4 - - - - - . . . . . . . . . .',
    verse: 'A4 - - - . . . . Bb4 - - - . . . . | A4 - - - G#4 - - - A4 - - - - - . . | D5 - - - . . . . C#5 - - - A4 - - - | D4 - - - - - . . . . . . . . . .',
    bass: 'D2 - D2 - - - - - D2 - D2 - - - - - | D2 - D2 - - - - - D2 - D2 - - - - - | Bb1 - Bb1 - - - - - A1 - A1 - - - - - | D2 - D2 - - - - - D2 - D2 - - - - -',
    drums: 'k . k . . . . . . . . . . . . . | k . k . . . . . . . . . h . . .',
    wave: 'sine',
    vibrato: 26,
  },
  // five notes, plucked, over a slow river
  river: {
    bpm: 112,
    lead: 'G4 - A4 - C5 - D5 - E5 - D5 - C5 - A4 - | G4 - A4 - C5 - A4 - G4 - - - E4 - - - | G4 - A4 - C5 - E5 - G5 - E5 - D5 - C5 - | D5 - E5 - D5 - A4 - C5 - - - - - - -',
    verse: 'E5 - G5 - A5 - G5 - E5 - D5 - C5 - D5 - | E5 - - - D5 - C5 - A4 - - - G4 - - - | A4 - C5 - D5 - E5 - G5 - A5 - G5 - E5 - | D5 - C5 - A4 - D5 - C5 - - - - - - -',
    bass: 'C2 - - - G2 - C3 - A1 - - - E2 - A2 - | F1 - - - C2 - F2 - C2 - - - G2 - C3 - | C2 - - - G2 - C3 - E2 - - - B2 - E3 - | G1 - - - D2 - G2 - C2 - - - G2 - C3 -',
    drums: 'k . . h . . h . s . . h . . h . | k . . h . h . . s . . h . h h .',
    wave: 'triangle',
    pluck: true,
    arp: true,
  },
  // everything he took, thrown back at once; the verse is the title tune, gone dark
  king: {
    bpm: 164,
    lead: 'D5 - D5 F5 - E5 D5 - A4 - D5 - F5 - A5 - | Bb5 - A5 - F5 - D5 - C#5 - E5 - A4 - - - | D5 - D5 F5 - E5 D5 - A5 - G5 - F5 - E5 - | F5 - E5 - C#5 - A4 - D5 - - - - - . .',
    verse: 'D4 - - - A4 - - - G4 - F4 - E4 - - - | F4 - - - D4 - - - E4 - - - - - - - | D5 - - - A5 - - - Bb5 - A5 - G5 - F5 - | E5 - F5 - G5 - E5 - D5 - - - - - - -',
    driving: true,
    bass: 'D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 | Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 A1 A2 A1 A2 A1 A2 A1 A2 | D2 D3 D2 D3 D2 D3 D2 D3 F2 F3 F2 F3 C2 C3 C2 C3 | A1 A2 A1 A2 A1 A2 A1 A2 D2 D3 D2 D3 D2 D3 D2 D3',
    drums: 'k h s h k h s k k h s h k k s h | k h s h k h s k k k s h s s s s',
  },
  camp: {
    bpm: 92,
    lead: 'E4 - G4 - C5 - - - B4 - G4 - E4 - - - | F4 - A4 - C5 - D5 - C5 - - - A4 - - - | E4 - G4 - C5 - E5 - D5 - C5 - A4 - - - | G4 - A4 - B4 - D5 - C5 - - - - - . .',
    verse: 'G4 - C5 - E5 - - - D5 - B4 - G4 - - - | A4 - C5 - F5 - E5 - C5 - - - F4 - - - | C5 - E5 - G5 - E5 - F5 - E5 - D5 - - - | B4 - D5 - F5 - D5 - E5 - - - - - . .',
    bass: 'C2 - - - G2 - - - E2 - - - G2 - - - | F2 - - - C3 - - - F2 - - - C3 - - - | A2 - - - E2 - - - D2 - - - A2 - - - | G2 - - - D2 - - - C2 - - - G2 - - -',
    drums: 'k . . h . . h . s . . h . . h .',
    wave: 'triangle',
    pluck: true,
  },
};

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" -> 440 Hz. Returns null for rests and holds. */
export function noteFreq(tok: string): number | null {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(tok);
  if (!m) return null;
  let n = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const octave = Number(m[3]);
  n += (octave + 1) * 12;
  return 440 * Math.pow(2, (n - 69) / 12);
}

export interface NoteEvent {
  step: number;
  len: number;
  freq: number;
}

/** Turn a token string into note events with lengths (holds extend notes). */
export function parseLine(line: string): { events: NoteEvent[]; steps: number } {
  const toks = line.split(/\s+/).filter((t) => t && t !== '|');
  const events: NoteEvent[] = [];
  toks.forEach((t, i) => {
    const f = noteFreq(t);
    if (f !== null) events.push({ step: i, len: 1, freq: f });
    else if (t === '-' && events.length && events[events.length - 1].step + events[events.length - 1].len === i) {
      events[events.length - 1].len++;
    }
  });
  return { events, steps: toks.length };
}
