/**
 * Level 2: The Star Citadel.
 *
 * A castle floating in space. It has the same shape as the Frozen Kingdom (moon
 * surface, a shaft down, the vaults underneath, the throne room at the end)
 * and the same enemies, so players use what they learned. It is a step
 * harder: more enemies, longer crossings, and treasure up high that needs a
 * double jump. The boss is Vorlax, the Star Devourer, a giant alien.
 *
 * Same rules as level 1 (tests/level.test.ts): every required jump is at
 * most 3 tiles up and 4 across; only secret treasure needs a double jump.
 */
import { LevelBuilder } from './builder';
import type { LevelData } from './types';

const SURFACE = 19;
const FLOOR = 44;
const DUNGEON_TOP = 27;

export function buildStarCitadel(): LevelData {
  const W = 446;
  const H = 48;
  const b = new LevelBuilder(W, H);
  const S = SURFACE - 1; // feet row on the surface
  const F = FLOOR - 1; // feet row in the vaults

  // ------------------------------------------------------------------ shape
  b.ground(0, 175, SURFACE, '#');
  b.fill(0, 0, 0, SURFACE - 1, '#');
  b.fill(168, SURFACE + 1, W - 1, H - 1, 'D');
  b.fill(176, 0, W - 1, SURFACE, 'D');
  b.air(172, DUNGEON_TOP + 1, W - 3, FLOOR - 1);
  b.air(172, SURFACE, 175, DUNGEON_TOP); // the shaft down

  // ================================================== 1. THE MOON GATE
  b.section('The Moon Gate', 0, 71, 'outside');
  b.add('start', 3, S);
  b.add('banner', 2, S - 3);
  b.add('torch', 5, S);
  b.add('sign', 8, S, { text: 'WELCOME TO THE STAR CITADEL!' });
  b.add('sign', 13, S, { text: '@jump' });
  b.block(16, 17, 3, 2);
  b.coins(16, 18, 15);
  b.plank(21, 14, 3);
  b.coins(21, 23, 12);
  b.add('gem', 22, 9);
  b.add('torch', 25, S);
  b.air(27, SURFACE, 29, SURFACE + 1).spikes(27, 29, SURFACE + 2);
  b.coinArc(26, 16, 5, 2);
  b.add('snake', 33, S);
  b.add('sign', 36, S, { text: 'SKELETONS RAISE THEIR SWORD BEFORE THEY SWING. HIT FIRST!' });
  b.add('skeleton', 40, S);
  b.plank(43, 16, 4);
  b.plank(48, 13, 4);
  b.coins(48, 51, 12);
  b.add('bat', 50, 9, { range: 5 });
  b.block(54, 17, 2, 2);
  b.add('chest', 58, S);
  b.add('banner', 60, S - 3);
  // a high ledge only a double jump reaches
  b.add('sign', 62, S, { text: 'DOUBLE JUMP UP TO THE STARS!' });
  b.plank(64, 13, 3);
  b.coins(64, 66, 12, true);
  b.add('gem', 65, 10, { secret: true });
  b.add('checkpoint', 68, S);
  b.add('torch', 70, S);

  // ============================================= 2. THE CRYSTAL RAMPARTS
  b.section('The Crystal Ramparts', 72, 171, 'outside');
  b.fill(74, SURFACE, 88, SURFACE, 'I');
  b.add('sign', 73, S, { text: 'STAR CRYSTAL IS SLIPPERY!' });
  b.coins(75, 86, 16);
  b.add('bat', 80, 13, { range: 6 });
  b.add('skeleton', 86, S);
  // a wide pit of spikes with one crystal stepping stone
  b.air(92, SURFACE, 99, SURFACE + 1).spikes(92, 99, SURFACE + 2);
  b.block(95, 17, 2, 1, 'I');
  b.coins(95, 96, 15);
  // a bridge overhead with crystals hanging under it
  b.add('sign', 101, S, { text: 'FALLING CRYSTALS! KEEP MOVING' });
  b.block(103, 10, 14, 2);
  for (const x of [106, 109, 112, 115]) b.add('icicle', x, 12);
  b.coins(104, 115, 17);
  b.add('snake', 111, S);
  // stairs up and over a spiked trench
  b.add('skeleton', 119, S);
  b.block(122, 16, 3, 3);
  b.block(126, 13, 4, 6);
  b.coins(126, 128, 11);
  b.spikes(130, 132, S);
  b.block(133, 14, 4, 5);
  b.add('bat', 131, 9, { range: 5 });
  // a floating cache for double jumpers
  b.plank(137, 9, 3);
  b.coins(137, 139, 8, true);
  b.add('gem', 138, 6, { secret: true });
  b.add('frostSnake', 144, S);
  b.add('torch', 148, S);
  b.add('skeleton', 152, S);
  b.add('skeleton', 157, S);
  b.add('checkpoint', 161, S);
  b.add('bat', 164, 12, { range: 6 });
  b.add('banner', 166, S - 3);
  b.add('sign', 169, S, { text: 'THE GRAVITY VAULTS LIE BELOW' });

  // ============================================= 3. THE GRAVITY VAULTS
  b.section('The Gravity Vaults', 172, 276, 'dungeon');
  b.add('torch', 178, F - 2);
  b.add('snake', 182, F);
  b.coins(180, 188, F - 2);
  b.add('skeleton', 190, F);
  // spike pit with a plank in the middle
  b.air(195, FLOOR, 200, FLOOR + 1).spikes(195, 200, FLOOR + 2);
  b.plank(197, 41, 2);
  b.add('torch', 193, F - 2);
  // stepping stones over a spiked floor, with a bat guarding them
  b.spikes(205, 224, FLOOR);
  b.block(205, 41, 2, 1, 'D');
  b.block(209, 39, 2, 1, 'D');
  b.block(213, 40, 2, 1, 'D');
  b.block(217, 38, 3, 1, 'D');
  b.block(221, 40, 2, 1, 'D');
  b.coins(209, 210, 37);
  b.coins(217, 219, 36);
  b.add('bat', 214, 34, { range: 5 });
  b.add('skeleton', 230, F);
  b.add('potion', 233, F);
  b.add('checkpoint', 237, F);
  b.add('torch', 240, F - 2);
  b.add('spider', 243, DUNGEON_TOP + 1, { range: 10 });
  b.add('skeleton', 247, F);
  b.add('chest', 251, F);
  b.add('spider', 255, DUNGEON_TOP + 1, { range: 8 });
  b.add('snake', 257, F);
  b.add('bat', 261, 36, { range: 5 });
  b.block(264, 41, 8, 3, 'D');
  b.add('skeleton', 268, 40);
  b.coins(265, 270, 38);

  // ============================================ 4. THE STARLIGHT ENGINE
  b.section('The Starlight Engine', 277, 398, 'dungeon');
  // chamber A: the spike hall, the key sits high above it
  b.spikes(278, 310, FLOOR);
  b.plank(278, 41, 3);
  b.add('sign', 279, 40, { text: 'FIND THE KEY TO OPEN THE GATE' });
  b.block(283, 39, 2, 1, 'D');
  b.plank(287, 37, 3);
  b.block(292, 39, 2, 1, 'D');
  b.plank(296, 36, 4);
  b.add('key', 298, 35);
  b.block(302, 39, 2, 1, 'D');
  b.plank(306, 41, 3);
  b.add('bat', 290, 33, { range: 6 });
  b.add('bat', 304, 34, { range: 5 });
  b.add('spider', 294, DUNGEON_TOP + 1, { range: 6 });
  b.add('torch', 300, 33);
  // chamber B: a shelf, and a secret room behind a fake wall
  b.add('frostSnake', 316, F);
  b.add('skeleton', 322, F);
  b.plank(328, 41, 3);
  b.plank(332, 38, 3);
  b.block(337, 35, 15, 1, 'D');
  b.coins(338, 350, 34);
  b.add('snake', 344, 34);
  b.fill(352, DUNGEON_TOP + 1, 364, 34, 'D');
  b.air(354, DUNGEON_TOP + 2, 363, 34);
  b.fill(352, DUNGEON_TOP + 2, 353, 34, 'G');
  b.block(352, 35, 13, 1, 'D');
  b.coins(355, 362, 31, true);
  b.add('chest', 360, 34, { secret: true });
  b.add('potion', 356, 34, { secret: true });
  b.add('gem', 358, 32, { secret: true });
  b.add('torch', 362, 33);
  b.add('skeleton', 340, F);
  b.add('skeleton', 348, F);
  b.add('frostSnake', 358, F);
  // chamber C: checkpoint and the locked gate
  b.add('checkpoint', 369, F);
  b.add('torch', 372, F - 2);
  b.add('spider', 376, DUNGEON_TOP + 1, { range: 9 });
  b.add('frostSnake', 380, F);
  b.add('skeleton', 386, F);
  b.add('torch', 390, F - 2);
  b.add('gate', 395, F);

  // ============================================ 5. VORLAX'S THRONE
  b.section("Vorlax's Throne", 399, W - 1, 'dungeon');
  b.add('gate', 400, F, { text: 'boss' });
  b.add('bossTrigger', 406, F);
  b.plank(409, 39, 4);
  b.plank(419, 36, 4);
  b.plank(430, 39, 4);
  b.add('torch', 403, F - 3);
  b.add('torch', 441, F - 3);
  b.add('boss', 432, F);
  b.add('exit', 439, F);

  return b.build('star-citadel', 'The Star Citadel', { surface: SURFACE, dungeonTop: DUNGEON_TOP, floor: FLOOR, undergroundX: 173 });
}
