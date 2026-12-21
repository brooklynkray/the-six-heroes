/**
 * Original chiptune themes, written as note strings. Each token is one
 * eighth-note step: a note (e.g. "D5", "C#4", "Bb2"), "-" to hold the
 * previous note, or "." for silence. "|" is only a bar marker.
 */
export interface Theme {
  bpm: number;
  lead: string;
  bass: string;
  drums: string;
  /** Optional arpeggio voice built from the bass roots. */
  arp?: boolean;
}

export const THEMES: Record<'title' | 'outside' | 'dungeon' | 'boss' | 'space' | 'station' | 'alien', Theme> = {
  title: {
    bpm: 96,
    lead: 'G4 - - - D5 - - - C5 - B4 - A4 - - - | B4 - - - G4 - - - A4 - - - - - - - | G4 - - - D5 - - - E5 - D5 - C5 - B4 - | A4 - B4 - C5 - A4 - G4 - - - - - - -',
    bass: 'G2 - - - - - - - E2 - - - - - - - | C2 - - - - - - - D2 - - - - - - - | G2 - - - - - - - C2 - - - - - - - | D2 - - - - - - - G2 - - - - - - -',
    drums: 'k . . . h . . . s . . . h . . . | k . . . h . . . s . . . h . h .',
    arp: true,
  },
  outside: {
    bpm: 132,
    lead: 'D5 - A4 - D5 E5 F5 - E5 - D5 - C5 - A4 - | Bb4 - - - A4 - G4 - A4 - - - - - . . | D5 - A4 - D5 E5 F5 - G5 - A5 - G5 F5 E5 - | F5 - E5 - D5 - C#5 - D5 - - - - - . .',
    bass: 'D3 - D3 - A2 - D3 - C3 - C3 - G2 - C3 - | Bb2 - Bb2 - F2 - Bb2 - A2 - A2 - E2 - A2 - | D3 - D3 - A2 - D3 - F3 - F3 - C3 - C3 - | Bb2 - Bb2 - A2 - A2 - D3 - D3 - A2 - D3 -',
    drums: 'k . h . s . h . k k h . s . h . | k . h . s . h . k . h k s . h h',
  },
  dungeon: {
    bpm: 100,
    lead: 'A4 - - - C5 - B4 - A4 - - - E4 - - - | F4 - - - G4 - E4 - A4 - - - - - . . | A4 - C5 - E5 - D5 - C5 - B4 - G#4 - - - | A4 - - - E4 - - - A4 - - - - - . .',
    bass: 'A2 - - - - - - - F2 - - - - - - - | D2 - - - - - - - E2 - - - - - - - | A2 - - - - - - - F2 - - - - - - - | E2 - - - - - - - A2 - - - - - - -',
    drums: 'k . . . h . . . s . . . h . . . | k . . . h . . . s . . k h . . .',
    arp: true,
  },
  boss: {
    bpm: 152,
    lead: 'E5 E5 - E5 G5 - E5 - D5 - E5 - B4 - - - | E5 E5 - E5 G5 - A5 - B5 - A5 - G5 - F#5 - | C5 C5 - C5 E5 - C5 - B4 - C5 - D5 - - - | E5 - B4 - G4 - B4 - E5 - - - . . . .',
    bass: 'E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 | E2 E3 E2 E3 E2 E3 E2 E3 D2 D3 D2 D3 D2 D3 D2 D3 | C2 C3 C2 C3 C2 C3 C2 C3 D2 D3 D2 D3 D2 D3 D2 D3 | E2 E3 E2 E3 B1 B2 B1 B2 E2 E3 E2 E3 E2 E3 E2 E3',
    drums: 'k h s h k k s h k h s h k k s s',
  },
  // ---- Level 2: The Star Citadel
  space: {
    bpm: 120,
    lead: 'E5 - B4 - G5 - F#5 - E5 - - - B4 - D5 - | C5 - - - B4 - G4 - A4 - - - - - . . | E5 - B4 - G5 - A5 - B5 - - - A5 - G5 - | F#5 - E5 - D#5 - F#5 - E5 - - - - - . .',
    bass: 'E2 - - - E3 - - - E2 - - - B2 - - - | C3 - - - C3 - - - D3 - - - D3 - - - | E2 - - - E3 - - - G2 - - - G3 - - - | B2 - - - B2 - - - E2 - - - E3 - - -',
    drums: 'k . h h s . h . k . h k s . h h',
    arp: true,
  },
  station: {
    bpm: 92,
    lead: 'B4 - F#4 - B4 - D5 - C#5 - - - A4 - - - | B4 - G4 - E4 - G4 - F#4 - - - - - . . | B4 - D5 - F#5 - - - E5 - D5 - C#5 - - - | D5 - C#5 - A#4 - C#5 - B4 - - - - - . .',
    bass: 'B2 - - - - - - - G2 - - - - - - - | E2 - - - - - - - F#2 - - - - - - - | B2 - - - - - - - G2 - - - - - - - | F#2 - - - - - - - B2 - - - - - - -',
    drums: 'k . . h h . . . s . . . h . h . | k . . . h . . . s . h k h . . .',
    arp: true,
  },
  alien: {
    bpm: 160,
    lead: 'A4 A4 - C5 - A4 D#5 - E5 - - - G5 - E5 - | A4 A4 - C5 - A4 D#5 - E5 - D5 - C5 - B4 - | F5 F5 - E5 - D5 - C5 - D5 - E5 - - - - | A5 - G#5 - E5 - B4 - A4 - - - . . . .',
    bass: 'A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 | A1 A2 A1 A2 A1 A2 A1 A2 G1 G2 G1 G2 G1 G2 G1 G2 | F1 F2 F1 F2 F1 F2 F1 F2 G1 G2 G1 G2 G1 G2 G1 G2 | A1 A2 A1 A2 E1 E2 E1 E2 A1 A2 A1 A2 A1 A2 A1 A2',
    drums: 'k h s h k k s h k h s k k k s s',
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
