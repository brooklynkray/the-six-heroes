/**
 * The six heroes. Gameplay numbers, abilities and identity live here, art
 * lives in art/heroes.ts, behaviour in characters/Player.ts. Adding a sixth
 * hero means one entry here and one design in art/heroes.ts.
 */
export type HeroId = 'brooklyn' | 'floyd' | 'alisha' | 'sofia' | 'michael' | 'mimi';

export type AttackKind = 'melee' | 'arrow' | 'magic' | 'ball';

export type SpecialKind = 'shieldBash' | 'groundSmash' | 'arrowVolley' | 'lotusNova' | 'jabJabFury' | 'hatTrick';

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  /** Country shown on the select screen, with a small pixel flag. */
  homeland: 'uk' | 'za' | 'th' | 'gd';
  homelandName: string;
  blurb: string[];
  maxHealth: number;
  /** Top running speed in px/s. */
  speed: number;
  attack: {
    kind: AttackKind;
    damage: number;
    /** Melee reach in front of the body, or projectile speed for ranged. */
    reach: number;
    cooldownMs: number;
    knockback: number;
  };
  special: {
    kind: SpecialKind;
    name: string;
    description: string;
    cooldownMs: number;
  };
  /** Hero-only abilities. */
  perks?: {
    /** facing an enemy and not swinging, the shield blocks hits from the front */
    shield?: boolean;
    /** every third swing in a quick combo is a power slash for double damage */
    combo?: boolean;
  };
  /** 1 to 5 bars for the select screen. */
  bars: { power: number; speed: number; health: number; range: number };
  /** Physics body size inside the 48x48 frame. */
  body: { w: number; h: number };
}

export const HEROES: Record<HeroId, HeroDef> = {
  brooklyn: {
    id: 'brooklyn',
    name: 'Brooklyn',
    title: 'The Knight',
    homeland: 'uk',
    homelandName: 'United Kingdom',
    blurb: [
      'A tattooed knight from the',
      'misty isles. His shield BLOCKS',
      'hits from the front, and every',
      'third swing is a POWER SLASH.',
    ],
    maxHealth: 6,
    speed: 160,
    attack: { kind: 'melee', damage: 2, reach: 36, cooldownMs: 240, knockback: 170 },
    special: {
      kind: 'shieldBash',
      name: 'Shield Charge',
      description: 'Charge behind the shield. Blocks harm and bowls enemies over.',
      cooldownMs: 2600,
    },
    perks: { shield: true, combo: true },
    bars: { power: 4, speed: 4, health: 4, range: 2 },
    body: { w: 16, h: 36 },
  },
  floyd: {
    id: 'floyd',
    name: 'Floyd',
    title: 'The Heavyweight',
    homeland: 'za',
    homelandName: 'South Africa',
    blurb: [
      'A mountain of muscle with a',
      'ponytail and a war hammer.',
      'Slow to start, impossible',
      'to stop. Hits like a landslide.',
    ],
    maxHealth: 7,
    speed: 126,
    attack: { kind: 'melee', damage: 3, reach: 34, cooldownMs: 480, knockback: 220 },
    special: {
      kind: 'groundSmash',
      name: 'Ground Smash',
      description: 'Slam the hammer down. A shockwave hits everything on the ground nearby.',
      cooldownMs: 4500,
    },
    bars: { power: 5, speed: 2, health: 5, range: 2 },
    body: { w: 20, h: 37 },
  },
  alisha: {
    id: 'alisha',
    name: 'Alisha',
    title: 'The Agile Archer',
    homeland: 'za',
    homelandName: 'South Africa',
    blurb: [
      'Quick on her feet and quicker',
      'with a bow. Strikes from afar',
      'and is gone before the',
      'enemy knows she was there.',
    ],
    maxHealth: 4,
    speed: 178,
    attack: { kind: 'arrow', damage: 1, reach: 380, cooldownMs: 260, knockback: 60 },
    special: {
      kind: 'arrowVolley',
      name: 'Arrow Storm',
      description: 'Loose five arrows in a fan. Great against bats and crowds.',
      cooldownMs: 3800,
    },
    bars: { power: 2, speed: 5, health: 2, range: 5 },
    body: { w: 15, h: 35 },
  },
  sofia: {
    id: 'sofia',
    name: 'Sofia',
    title: 'The Lotus Mage',
    homeland: 'th',
    homelandName: 'Thailand',
    blurb: [
      'A graceful mage whose staff',
      'blooms with lotus light.',
      'Her magic bolts seek out',
      'enemies and pierce right',
      'through. She can heal herself.',
    ],
    maxHealth: 4,
    speed: 146,
    attack: { kind: 'magic', damage: 2, reach: 260, cooldownMs: 420, knockback: 90 },
    special: {
      kind: 'lotusNova',
      name: 'Lotus Nova',
      description: 'A ring of lotus light blasts nearby enemies and restores one heart.',
      cooldownMs: 6500,
    },
    bars: { power: 4, speed: 3, health: 2, range: 4 },
    body: { w: 15, h: 35 },
  },
  michael: {
    id: 'michael',
    name: 'Michael',
    title: 'The Jab Jab Warrior',
    homeland: 'gd',
    homelandName: 'Grenada',
    blurb: [
      'From the Spice Isle, painted',
      'for J\'ouvert and wrapped in',
      'chains. Jab Jab means freedom',
      'and nothing holds him back.',
    ],
    maxHealth: 6,
    speed: 138,
    attack: { kind: 'melee', damage: 2, reach: 46, cooldownMs: 380, knockback: 240 },
    special: {
      kind: 'jabJabFury',
      name: 'Jab Jab Fury',
      description: 'Whirl the chains in a storm around him, smashing everything close.',
      cooldownMs: 5000,
    },
    bars: { power: 4, speed: 3, health: 4, range: 3 },
    body: { w: 16, h: 36 },
  },
  mimi: {
    id: 'mimi',
    name: 'Mimi',
    title: 'The Top Baller',
    homeland: 'uk',
    homelandName: 'England',
    blurb: [
      'Captain, top baller and true',
      'English football kid. Kicks a',
      'ball that seeks out enemies,',
      'bounces back, and scores GOALS!',
    ],
    maxHealth: 5,
    speed: 172,
    attack: { kind: 'ball', damage: 2, reach: 290, cooldownMs: 380, knockback: 130 },
    special: {
      kind: 'hatTrick',
      name: 'Hat-Trick',
      description: 'Three blazing power shots, each one chasing down a different enemy.',
      cooldownMs: 4200,
    },
    bars: { power: 3, speed: 5, health: 3, range: 4 },
    body: { w: 14, h: 32 },
  },
};

export const HERO_ORDER: HeroId[] = ['brooklyn', 'floyd', 'alisha', 'sofia', 'michael', 'mimi'];

export function isHeroId(v: unknown): v is HeroId {
  return typeof v === 'string' && (HERO_ORDER as string[]).includes(v);
}
