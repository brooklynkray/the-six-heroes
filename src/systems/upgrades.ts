/**
 * What Michael keeps behind the bar: new moves for every hero, paid for with
 * the coins the team brings home. The sums are pure, so tests can load them;
 * what each upgrade does lives with the move it changes (Player, GameScene).
 */
import { HEROES, type HeroId } from '../characters/definitions';
import { settings, saveSettings } from './settings';

export type UpgradeId =
  | 'riposte' | 'beam' | 'aftershock' | 'quake' | 'pierce' | 'double' | 'twin' | 'bloom'
  | 'longchain' | 'carnival' | 'blazer' | 'fivestar' | 'breakfast' | 'magnet';

export interface Upgrade {
  id: UpgradeId;
  who: HeroId | 'team';
  name: string;
  text: string;
  price: number;
}

/** Two for each hero, and two for everybody. The dearer of each pair needs the first. */
export const UPGRADES: readonly Upgrade[] = [
  { id: 'riposte', who: 'brooklyn', name: 'Return to Sender', price: 80, text: 'Block a hit and the shield bashes everyone in front of it.' },
  { id: 'beam', who: 'brooklyn', name: 'Sunday Best', price: 160, text: 'The power slash throws a blade of light right across the room.' },
  { id: 'aftershock', who: 'floyd', name: 'Aftershock', price: 80, text: 'Ground Smash sends a wave along the floor in both directions.' },
  { id: 'quake', who: 'floyd', name: 'Three is Lekker', price: 160, text: 'Every third quick swing hits twice as hard and shakes the ground.' },
  { id: 'pierce', who: 'alisha', name: 'Braai Skewers', price: 80, text: 'Arrows go straight through. One arrow, as many guests as you like.' },
  { id: 'double', who: 'alisha', name: 'Two at a Time', price: 160, text: 'Every shot is two arrows, one just behind the other.' },
  { id: 'twin', who: 'sofia', name: 'Twin Lotus', price: 80, text: 'A second, smaller bolt follows every one she casts.' },
  { id: 'bloom', who: 'sofia', name: 'Full Bloom', price: 160, text: 'Lotus Nova reaches half as far again and heals two hearts.' },
  { id: 'longchain', who: 'michael', name: 'More Chain', price: 80, text: 'His chains reach a good deal further than anyone expects.' },
  { id: 'carnival', who: 'michael', name: 'All Night Carnival', price: 160, text: 'Jab Jab Fury goes on for longer, and hits heal him a heart.' },
  { id: 'blazer', who: 'mimi', name: 'Top Bins', price: 80, text: 'Every third kick is on fire and does double damage.' },
  { id: 'fivestar', who: 'mimi', name: 'Five Star Finish', price: 160, text: 'The Hat-Trick is five shots now. Nobody has the heart to tell her.' },
  { id: 'breakfast', who: 'team', name: 'Full English', price: 200, text: 'One more heart for every hero. Beans are not up for debate.' },
  { id: 'magnet', who: 'team', name: 'Sticky Fingers', price: 120, text: 'Coins and hearts nearby come to you.' },
];

/** A gem is worth this many coins over the bar. */
export const GEM_VALUE = 10;

export const upgrade = (id: UpgradeId): Upgrade => UPGRADES.find((u) => u.id === id)!;

/** The one to buy first, if there is one. */
export function needs(id: UpgradeId): UpgradeId | null {
  const u = upgrade(id);
  if (u.who === 'team') return null;
  const first = UPGRADES.find((o) => o.who === u.who)!;
  return first.id === id ? null : first.id;
}

export type Verdict = 'ok' | 'owned' | 'poor' | 'locked';

export function canBuy(id: UpgradeId, purse: number, have: readonly string[]): Verdict {
  if (have.includes(id)) return 'owned';
  const first = needs(id);
  if (first && !have.includes(first)) return 'locked';
  return purse >= upgrade(id).price ? 'ok' : 'poor';
}

// ------------------------------------------------------------- the save file
export function has(id: UpgradeId): boolean {
  return settings().upgrades.includes(id);
}

export function buy(id: UpgradeId): Verdict {
  const s = settings();
  const v = canBuy(id, s.purse, s.upgrades);
  if (v === 'ok') saveSettings({ purse: s.purse - upgrade(id).price, upgrades: [...s.upgrades, id] });
  return v;
}

export function bank(coins: number): void {
  if (coins > 0) saveSettings({ purse: settings().purse + coins });
}

/** Full health for this hero, breakfast included. */
export function maxHearts(id: HeroId): number {
  return HEROES[id].maxHealth + (has('breakfast') ? 1 : 0);
}
