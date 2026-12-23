/**
 * Level 1: The Frozen Kingdom.
 *
 * It teaches everything the heroes can do, one thing at a time, on the way
 * from a snowed-in village, over a lake of cracking ice, up a mountain and
 * back down it a good deal faster (the avalanche), through the ice caves and
 * into the troll king's great hall. Five beacons have gone out: light them
 * all and the ice gate melts.
 *
 * Rules the tests enforce (tests/level.test.ts):
 *  - every required jump is at most 3 tiles up and 4 tiles across,
 *  - the exit is reachable from the start,
 *  - all entities sit inside the map, standing on something where needed.
 */
import { LevelBuilder } from './builder';
import type { LevelData } from './types';

/** first solid row of the ground nearly everywhere */
const GROUND = 50;
/** the cavern under the throne room, where the last part of the fight is */
export const CAVERN = 64;
const SUMMIT = 30;

export function buildFrozenKingdom(): LevelData {
  const W = 490;
  const H = 70;
  const b = new LevelBuilder(W, H);
  const F = GROUND - 1; // feet row on the ground
  const decor = (name: string, x: number, y = F) => b.add('decor', x, y, { text: name });

  // ================================================ 1. THE FROZEN VILLAGE
  b.section('The Frozen Village', 0, 79, 'outside');
  b.ground(0, 92, GROUND);
  b.fill(0, 0, 0, GROUND, '#');
  decor('cottage', 7);
  decor('pine-1', 2);
  decor('lamp', 12);
  b.add('start', 4, F);
  b.add('sign', 6, F, { text: '@move' });
  b.add('sign', 14, F, { text: '@jump' });
  decor('pine-0', 16);
  b.block(18, F - 1, 4, 2);
  b.coins(18, 21, F - 3);
  decor('pine-2', 25);
  b.air(27, GROUND, 29, GROUND + 1).spikes(27, 29, GROUND + 2);
  b.coinArc(26, F - 2, 5, 2);
  decor('cottage', 35);
  b.add('sign', 31, F, { text: '@attack' });
  b.add('penguin', 41, F);
  decor('lamp', 40);
  // up on the roofs
  b.plank(43, F - 2, 3);
  decor('cottage', 49);
  b.plank(46, F - 5, 7);
  b.coins(47, 51, F - 6);
  b.plank(55, F - 6, 3);
  b.add('gem', 56, F - 8);
  b.add('bat', 53, F - 11, { range: 4 });
  decor('pine-1', 57);
  b.add('sign', 59, F, { text: 'FIVE BEACONS HAVE GONE OUT. LIGHT THEM ALL TO MELT THE ICE GATE!' });
  b.add('core', 62, F);
  b.add('sign', 65, F, { text: '@special' });
  b.add('frostling', 70, F);
  decor('snowman', 67);
  b.add('checkpoint', 74, F);
  b.add('sign', 77, F, { text: '@swap' });
  decor('pine-0', 79);

  // ================================================== 2. THE FROZEN LAKE
  b.section('The Frozen Lake', 80, 150, 'outside');
  b.fill(82, GROUND, 95, GROUND, 'I');
  b.add('sign', 81, F, { text: 'ICE! YOU WILL SLIDE' });
  b.add('penguin', 90, F);
  b.coins(84, 89, F - 2);
  // the basin: thin ice over very cold water
  b.ground(93, 139, GROUND + 12);
  b.fill(93, GROUND, 95, H - 1, '#').fill(93, GROUND, 95, GROUND, 'I');
  b.water(96, 138, GROUND + 1, GROUND + 11);
  b.crumble(97, GROUND, 4);
  b.coins(97, 100, F - 1);
  b.crumble(103, GROUND, 4);
  b.add('bat', 105, F - 7, { range: 6 });
  b.mover(109, GROUND, 3, 5, 0);
  b.coins(111, 115, F - 2);
  // the island
  b.fill(119, GROUND, 124, H - 1, '#');
  b.add('core', 121, F);
  decor('pine-2', 123);
  b.crumble(126, GROUND, 3);
  b.crumble(131, GROUND, 3);
  b.mover(134, GROUND - 1, 3, 0, -3);
  b.add('bat', 129, F - 8, { range: 5 });
  b.coins(131, 133, F - 2);
  // something shiny on the lake bed, for anyone quick
  b.fill(105, GROUND + 8, 112, GROUND + 8, '#');
  b.add('chest', 109, GROUND + 11, { secret: true });
  b.coins(107, 111, GROUND + 6, true);
  b.add('gem', 116, GROUND + 10, { secret: true });
  b.ground(139, 153, GROUND);
  b.add('checkpoint', 142, F);
  decor('lamp', 145);
  b.add('sign', 147, F, { text: 'STEEP MOUNTAIN. LOOSE SNOW. PLEASE DO NOT SHOUT' });
  decor('pine-1', 150);

  // ======================================================= 3. THE AVALANCHE
  b.section('Avalanche Ridge', 151, 268, 'outside');
  // the way up: steps cut in the rock
  let x = 154;
  for (let top = GROUND - 3; top >= SUMMIT; top -= 3) {
    b.ground(x, x + 4, top);
    x += 5;
  }
  const crest = x; // 189
  b.ground(crest, crest + 12, SUMMIT - 1);
  b.add('frostling', 171, 37);
  b.add('penguin', 176, 34);
  b.add('bat', 167, 33, { range: 5 });
  b.coins(160, 162, 41);
  b.coins(180, 182, 29);
  decor('pine-0', 157, 46);
  decor('pine-2', 182, 31);
  decor('pine-1', crest + 1, SUMMIT - 2);
  b.add('checkpoint', crest + 3, SUMMIT - 2);
  b.add('sign', crest + 6, SUMMIT - 2, { text: 'WHAT WAS THAT NOISE?' });
  b.add('avalanche', crest + 9, SUMMIT - 2, { dx: 64 });
  // and the way down, at a run
  const run: [number, number, 'gap' | null][] = [
    [8, 31, null], [8, 33, null], [3, 0, 'gap'], [10, 35, null], [7, 38, null], [3, 0, 'gap'], [10, 40, null], [7, 43, null], [3, 0, 'gap'], [9, 46, null],
  ];
  x = crest + 13;
  let top = SUMMIT - 1;
  for (const [w, t, kind] of run) {
    if (kind === 'gap') {
      b.ground(x, x + w - 1, top + 5).spikes(x, x + w - 1, top + 4);
      b.coinArc(x - 1, top - 2, w + 2, 2);
    } else {
      top = t;
      b.ground(x, x + w - 1, top);
      if (w >= 9) b.block(x + 5, top - 1, 1, 1); // a boulder to hop
      b.coins(x + 1, x + 3, top - 2);
    }
    x += w;
  }
  b.ground(x, 300, GROUND); // 270
  decor('pine-0', 212, 32);
  decor('pine-2', 234, 37);
  decor('pine-1', 251, 42);

  // ======================================================= 4. THE ICE CAVES
  b.section('The Ice Caves', 269, 366, 'dungeon');
  // the cliff: solid all the way up, with a cave mouth at its foot
  b.fill(273, 0, W - 1, H - 1, 'D');
  b.fill(273, 0, 275, 45, '#');
  b.air(273, 46, 275, F);
  b.air(276, 39, 306, F);
  b.add('torch', 277, F);
  b.add('checkpoint', 279, F);
  b.fill(282, GROUND, 290, GROUND, 'I');
  for (const ix of [284, 287, 290]) b.add('icicle', ix, 39);
  b.add('sign', 281, F, { text: 'LOOK UP...' });
  b.coins(283, 290, F - 1);
  b.add('frostSnake', 294, F);
  // the shaft: wall jump up it for a hidden larder
  b.add('sign', 298, F, { text: '@wall' });
  b.air(300, 24, 303, 38);
  // its walls hang low enough to jump at
  b.fill(298, 39, 299, 45, 'D').fill(304, 39, 305, 45, 'D');
  b.add('climb', 300, F, { w: 4, to: 23 });
  b.air(300, 20, 316, 23);
  for (const cy of [45, 41, 37, 33, 29]) b.add('coin', cy % 8 === 5 ? 300 : 303, cy, { secret: true });
  b.add('chest', 311, 23, { secret: true });
  b.add('gem', 308, 22, { secret: true });
  b.add('potion', 314, 23, { secret: true });
  b.add('torch', 306, 23);
  // a chasm, crossed by whatever will hold you
  b.air(307, 38, 366, F);
  b.air(309, GROUND, 327, GROUND + 5).spikes(309, 327, GROUND + 6);
  b.plank(311, F, 3);
  b.crumble(316, F - 1, 3);
  b.plank(321, F - 2, 3);
  b.crumble(325, F, 2);
  b.coins(316, 323, F - 4);
  b.add('spider', 319, 38, { range: 5 });
  b.add('torch', 330, F);
  b.add('skeleton', 333, F);
  // the shelf, a beacon, and a wall that isn't there
  b.plank(334, F - 2, 3);
  b.plank(338, F - 5, 3);
  b.block(342, 41, 14, 1, 'D');
  b.add('core', 345, 40);
  b.add('frostling', 350, 40);
  b.fill(356, 38, 366, 41, 'D');
  b.air(358, 38, 365, 40);
  b.fill(356, 38, 357, 40, 'G');
  b.add('chest', 363, 40, { secret: true });
  b.coins(359, 362, 39, true);
  b.add('frostSnake', 344, F);
  b.add('spider', 351, 42, { range: 4 });
  b.add('snake', 356, F);
  b.coins(346, 354, F - 1);

  // ======================================================= 5. THE GREAT HALL
  b.section('The Great Hall', 367, 442, 'dungeon');
  b.air(367, 30, 440, F);
  b.fill(367, 30, 367, 45, 'D');
  b.add('checkpoint', 370, F);
  b.add('core', 374, F);
  for (const sx of [379, 386, 393]) decor('statue', sx);
  b.fill(377, GROUND, 396, GROUND, 'I');
  b.add('penguin', 383, F);
  b.add('penguin', 392, F);
  b.coins(378, 394, F - 3);
  b.add('banner', 376, F - 9);
  b.add('banner', 389, F - 9);
  b.add('banner', 402, F - 9);
  // the broken floor
  b.air(399, GROUND, 412, GROUND + 3).spikes(399, 412, GROUND + 4);
  b.mover(400, F, 3, 4, 0);
  b.crumble(409, F - 1, 3);
  b.add('bat', 406, F - 8, { range: 5 });
  // up to the gallery for the last beacon
  b.plank(416, F - 2, 3);
  b.plank(412, F - 5, 3);
  b.plank(415, F - 8, 3);
  b.block(419, 39, 14, 1, 'D');
  b.add('skeleton', 424, 38);
  b.add('torch', 421, 38);
  b.add('core', 430, 38);
  b.coins(422, 428, 36);
  b.add('skeleton', 423, F);
  b.add('frostling', 429, F);
  b.add('checkpoint', 434, F);
  b.add('torch', 432, F);
  b.add('gate', 438, F);

  // ================================================== 6. GRIMFROST'S THRONE
  b.section("Grimfrost's Throne", 443, W - 1, 'dungeon');
  const L = 443;
  const R = W - 3;
  b.fill(441, 0, 442, 46, 'D');
  b.air(441, 47, 442, F);
  b.air(L, 28, R, F);
  // the floor is two tiles thick, over a very long drop
  b.air(L, GROUND + 2, R, CAVERN - 1);
  b.add('gate', L, F, { text: 'boss' });
  b.add('bossTrigger', L + 5, F);
  decor('statue', L + 4);
  decor('statue', R - 4);
  b.plank(L + 7, F - 3, 5);
  b.plank(L + 20, F - 6, 5);
  b.plank(L + 33, F - 3, 5);
  b.add('torch', L + 2, F);
  b.add('torch', R - 1, F);
  b.add('banner', L + 12, F - 13);
  b.add('banner', L + 32, F - 13);
  b.add('boss', L + 33, F);
  b.add('exit', L + 40, F);
  // down below
  b.plank(L + 6, CAVERN - 4, 5);
  b.plank(L + 20, CAVERN - 7, 5);
  b.plank(L + 34, CAVERN - 4, 5);
  b.add('torch', L + 3, CAVERN - 1);
  b.add('torch', L + 22, CAVERN - 1);
  b.add('torch', R - 2, CAVERN - 1);

  return b.build('frozen-kingdom', 'The Frozen Kingdom', { surface: GROUND, dungeonTop: 28, floor: GROUND, undergroundX: 273 });
}
