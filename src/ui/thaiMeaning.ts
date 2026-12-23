import type { ThaiPhrase } from '../art/thai';

/** How each phrase is said, and what it means: Sofia's Thai never appears without both. */
export const THAI_MEANING: Record<ThaiPhrase, { say: string; means: string }> = {
  geng: { say: 'Geng mak!', means: "You're brilliant!" },
  susu: { say: 'Su su!', means: 'Keep going!' },
  pai: { say: 'Pai gan thoe!', means: "Let's go!" },
  jai: { say: 'Jai yen yen.', means: 'Calm down. Cool heart.' },
  aroi: { say: 'Aroi mak!', means: 'So tasty!' },
  baa: { say: 'Ai baa!', means: 'You idiot!' },
  kin: { say: 'Kin khao rue yang?', means: 'Have you eaten yet?' },
  kob: { say: 'Khop khun kha.', means: 'Thank you.' },
  naga: { say: 'Phaya Naga', means: 'King of the river serpents' },
  river: { say: 'Sai nam haeng khom fai', means: 'The River of Lanterns' },
};
