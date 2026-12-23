/**
 * Level 1: The Frozen Kingdom.
 *
 * One continuous map in five sections. The surface (castle entrance and
 * frozen courtyard) drops down a shaft into the dungeon, which runs through
 * the snake dungeon and the underground chambers to Grimfrost's throne.
 *
 * Rules the tests enforce (tests/level.test.ts):
 *  - every required jump is at most 3 tiles up and 4 tiles across,
 *  - the exit is reachable from the start,
 *  - all entities sit inside the map, standing on something where needed.
 */
import { LevelBuilder } from './builder';
import type { LevelData } from './types';

export const SURFACE = 19; // first solid row of the surface
export const FLOOR = 44; // first solid row of the dungeon floor
export const DUNGEON_TOP = 27; // dungeon ceiling row

export function buildFrozenKingdom(): LevelData {
  const W = 432;
  const H = 48;
  const b = new LevelBuilder(W, H);
  const S = SURFACE - 1; // feet row on the surface
  const F = FLOOR - 1; // feet row on the dungeon floor

  // ------------------------------------------------------------------ shape
  b.ground(0, 167, SURFACE, '#');
  b.fill(0, 0, 0, SURFACE - 1, '#'); // left boundary
  // the whole underground is rock, then we carve the dungeon out of it
  b.fill(160, SURFACE + 1, W - 1, H - 1, 'D');
  b.fill(168, 0, W - 1, SURFACE, 'D');
  b.air(164, DUNGEON_TOP + 1, W - 3, FLOOR - 1);
  b.air(164, SURFACE, 167, DUNGEON_TOP); // the shaft down

  // ============================================== 1. THE CASTLE ENTRANCE
  b.section('The Castle Entrance', 0, 69, 'outside');
  b.add('start', 3, S);
  b.add('banner', 2, S - 3);
  b.add('torch', 5, S);
  b.add('sign', 7, S, { text: '@move' });
  b.add('sign', 12, S, { text: '@jump' });
  b.block(15, 17, 4, 2);
  b.coins(15, 18, 15);
  b.add('torch', 21, S);
  b.add('sign', 20, S, { text: 'MIND THE SPIKES!' });
  b.air(23, SURFACE, 25, SURFACE + 1).spikes(23, 25, SURFACE + 2);
  b.coinArc(22, 16, 5, 2);
  b.add('sign', 28, S, { text: '@attack' });
  b.add('snake', 33, S);
  b.plank(36, 16, 4);
  b.plank(41, 13, 4);
  b.coins(41, 44, 12);
  b.add('gem', 43, 10);
  b.add('torch', 39, S);
  b.block(47, 17, 2, 2);
  b.add('skeleton', 52, S);
  b.add('chest', 56, S);
  b.add('banner', 58, S - 3);
  b.add('sign', 60, S, { text: '@special' });
  b.add('checkpoint', 63, S);
  b.add('sign', 66, S, { text: '@swap' });
  b.add('torch', 67, S);

  // ============================================ 2. THE FROZEN COURTYARD
  b.section('The Frozen Courtyard', 70, 163, 'outside');
  b.fill(72, SURFACE, 84, SURFACE, 'I');
  b.add('sign', 71, S, { text: 'ICE! YOU WILL SLIDE' });
  b.add('snowman', 77, S);
  b.coins(74, 83, 16);
  b.add('bat', 82, 13, { range: 6 });
  // wide spike pit with an ice stepping stone
  b.air(88, SURFACE, 94, SURFACE + 1).spikes(88, 94, SURFACE + 2);
  b.block(90, 17, 3, 1, 'I');
  b.coins(90, 92, 15);
  // stone bridge overhead, icicles hanging under it
  b.block(98, 10, 14, 2);
  for (const x of [101, 104, 107, 110]) b.add('icicle', x, 12);
  b.coins(99, 110, 17);
  b.add('sign', 96, S, { text: 'LOOK UP...' });
  b.add('snake', 108, S);
  // stairs of stone up and over a spiked trench
  b.block(116, 16, 3, 3);
  b.block(120, 13, 4, 6);
  b.coins(120, 122, 11);
  b.spikes(124, 126, S);
  b.block(127, 14, 4, 5);
  b.add('bat', 125, 10, { range: 5 });
  // optional high cache above the stairs
  b.plank(132, 11, 3);
  b.coins(132, 134, 10, true);
  b.add('gem', 133, 8, { secret: true });
  b.add('frostSnake', 139, S);
  b.add('torch', 143, S);
  b.add('skeleton', 147, S);
  b.add('snowman', 150, S);
  b.add('checkpoint', 153, S);
  b.add('bat', 157, 12, { range: 6 });
  b.add('banner', 159, S - 3);
  b.add('sign', 161, S, { text: 'THE SNAKE DUNGEON LIES BELOW' });

  // ============================================== 3. THE SNAKE DUNGEON
  b.section('The Snake Dungeon', 164, 264, 'dungeon');
  b.add('torch', 170, F - 2);
  b.add('snake', 176, F);
  b.add('snake', 183, F);
  b.coins(172, 180, F - 2);
  // spike pit with a plank in the middle
  b.air(188, FLOOR, 193, FLOOR + 1).spikes(188, 193, FLOOR + 2);
  b.plank(190, 41, 2);
  b.add('torch', 186, F - 2);
  // narrow stepping stones over a spiked floor
  b.spikes(198, 215, FLOOR);
  b.block(198, 41, 2, 1, 'D');
  b.block(202, 39, 2, 1, 'D');
  b.block(206, 40, 2, 1, 'D');
  b.block(210, 38, 3, 1, 'D');
  b.coins(202, 203, 37);
  b.coins(210, 211, 36);
  b.add('torch', 214, F - 3);
  b.add('skeleton', 222, F);
  b.add('potion', 226, F);
  b.add('checkpoint', 230, F);
  b.add('torch', 233, F - 2);
  b.add('spider', 237, DUNGEON_TOP + 1, { range: 10 });
  b.add('snake', 241, F);
  b.add('chest', 245, F);
  b.add('spider', 249, DUNGEON_TOP + 1, { range: 8 });
  b.add('snake', 251, F);
  b.add('bat', 254, 36, { range: 5 });
  b.block(257, 41, 8, 3, 'D');
  b.add('skeleton', 261, 40);
  b.coins(258, 263, 38);

  // ======================================= 4. THE UNDERGROUND CHAMBERS
  b.section('The Underground Chambers', 265, 384, 'dungeon');
  // chamber A: the spike hall, hop across planks and stones
  b.spikes(266, 298, FLOOR);
  b.plank(266, 41, 3);
  b.block(271, 39, 2, 1, 'D');
  b.plank(275, 37, 3);
  b.block(280, 39, 2, 1, 'D');
  b.plank(284, 36, 4);
  b.add('key', 286, 35);
  b.add('sign', 268, 40, { text: 'FIND THE KEY TO OPEN THE GATE' });
  b.block(290, 39, 2, 1, 'D');
  b.plank(294, 41, 3);
  b.add('bat', 278, 33, { range: 6 });
  b.add('bat', 292, 34, { range: 5 });
  b.add('spider', 282, DUNGEON_TOP + 1, { range: 6 });
  b.add('torch', 288, 33);
  // chamber B: a high shelf and a hidden room behind a false wall
  b.add('frostSnake', 304, F);
  b.add('skeleton', 312, F);
  b.plank(318, 41, 3);
  b.plank(322, 38, 3);
  b.block(327, 35, 15, 1, 'D');
  b.coins(328, 340, 34);
  b.add('snake', 334, 34);
  b.fill(342, DUNGEON_TOP + 1, 354, 34, 'D');
  b.air(344, DUNGEON_TOP + 2, 353, 34);
  b.fill(342, DUNGEON_TOP + 2, 343, 34, 'G');
  b.block(342, 35, 13, 1, 'D');
  b.coins(345, 352, 31, true);
  b.add('chest', 350, 34, { secret: true });
  b.add('potion', 346, 34, { secret: true });
  b.add('gem', 348, 32, { secret: true });
  b.add('torch', 352, 33);
  b.add('skeleton', 336, F);
  b.add('frostSnake', 346, F);
  // chamber C: checkpoint and the locked gate
  b.add('checkpoint', 359, F);
  b.add('torch', 362, F - 2);
  b.add('spider', 366, DUNGEON_TOP + 1, { range: 9 });
  b.add('frostSnake', 370, F);
  b.add('torch', 376, F - 2);
  b.add('gate', 381, F);

  // =========================================== 5. GRIMFROST'S THRONE
  b.section("Grimfrost's Throne", 385, W - 1, 'dungeon');
  b.add('bossTrigger', 392, F);
  b.add('gate', 386, F, { text: 'boss' });
  b.plank(395, 39, 4);
  b.plank(405, 36, 4);
  b.plank(416, 39, 4);
  b.add('torch', 389, F - 3);
  b.add('torch', 427, F - 3);
  b.add('boss', 418, F);
  b.add('exit', 425, F);

  return b.build('frozen-kingdom', 'The Frozen Kingdom', { surface: SURFACE, dungeonTop: DUNGEON_TOP, floor: FLOOR, undergroundX: 165 });
}
