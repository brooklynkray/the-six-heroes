/**
 * Level 4: The Sunken Isle.
 *
 * Michael's home, a Caribbean spice island being pulled under the sea. From
 * the beach, through a wrecked galleon, across flats where the tide comes and
 * goes, down through drowned caves and over a stormy reef to the harbour,
 * where Captain Dredge has been waiting for his rum for three hundred years.
 *
 *   - water: swim with jump, leap out at the surface (systems/water.ts)
 *   - the tide lifts you over the coral, or lets you walk the sea bed
 *   - barracuda and jellyfish, and drowned sailors on dry land
 *   - old friends: rafts, crumbling stone, drums and gusts of wind
 *
 * Five golden nutmegs, one in each part, open the harbour gate. No way round
 * the gate: everything from column 354 on is solid down to the sea bed.
 */
import { LevelBuilder } from './builder';
import type { LevelData } from './types';

const FLOOR = 42; // the harbour (the boss arena)

export function buildSunkenIsle(): LevelData {
  const W = 434;
  const H = 66;
  const b = new LevelBuilder(W, H);
  const SEA = 41; // the surface row
  const G = 39; // feet on the shore

  // ------------------------------------------------------------------ shape
  b.fill(0, 0, 0, H - 1, '#');
  b.ground(0, 71, 40);
  b.ground(72, 135, 52); // the sea bed under the galleon
  b.ground(136, 145, 40);
  b.ground(146, 200, 50); // the tide flats
  b.ground(201, 211, 40);
  b.fill(212, 26, 299, H - 1, 'D'); // the caves
  b.ground(300, 353, 60); // under the reef
  for (const [x0, x1, top] of [[304, 308, 40], [314, 316, 38], [322, 326, 36], [334, 340, 36], [346, 349, 39]] as const) b.ground(x0, x1, top);
  b.ground(354, 375, 40);
  b.ground(376, W - 1, FLOOR);
  b.fill(W - 2, 0, W - 1, H - 1, '#');

  // ====================================================== 1. THE SPICE BEACH
  b.section('The Spice Beach', 0, 69, 'outside');
  b.add('start', 3, G);
  for (const x of [6, 17, 40, 55, 66]) b.add('palm', x, G);
  b.add('sign', 8, G, { text: 'WELCOME TO THE SPICE ISLE! PLEASE KEEP IT ABOVE WATER.' });
  b.add('sign', 13, G, { text: 'FIND 5 GOLDEN NUTMEGS TO OPEN THE HARBOUR GATE.' });
  b.coins(14, 19, 37);
  b.add('sign', 21, G, { text: 'JUMP TO SWIM UP. JUMP AT THE SURFACE TO LEAP OUT!' });
  // the first pool, with a cave under the beach
  b.air(24, 40, 37, 47).water(24, 37, SEA, 47);
  b.air(17, 44, 23, 47).water(17, 23, SEA, 47);
  b.coins(26, 35, 45);
  b.add('core', 19, 47);
  b.add('chest', 21, 47, { secret: true });
  b.add('skeleton', 46, G);
  b.add('snake', 52, G);
  b.coinArc(56, 38, 5, 3);
  b.add('skeleton', 61, G);
  b.add('torch', 64, G);
  b.add('checkpoint', 68, G);

  // =================================================== 2. THE BROKEN GALLEON
  b.section('The Broken Galleon', 70, 139, 'outside');
  b.water(72, 135, SEA, 51);
  b.add('fish', 78, 47, { range: 4 });
  b.coins(74, 81, 50);
  // the hull: a deck, two sides, a hatch and a hole in the stern
  b.fill(84, 38, 118, 39, 'D');
  b.fill(84, 40, 85, 51, 'D').fill(117, 40, 118, 51, 'D');
  b.air(98, 38, 102, 39);
  b.air(117, 47, 118, 51);
  b.add('sign', 87, 37, { text: 'THE SALTY WENCH. CREW: 40. SOBER: 0.' });
  b.add('skeleton', 92, 37);
  b.add('torch', 95, 37);
  b.add('core', 89, 51);
  b.add('jelly', 94, 48, { range: 3 });
  b.coins(98, 102, 44);
  b.add('fish', 109, 49, { range: 4 });
  // the masts
  b.plank(105, 33, 5).plank(110, 28, 5);
  b.coins(105, 109, 31);
  b.add('gem', 112, 26);
  b.add('skeleton', 113, 37);
  b.add('jelly', 123, 47, { range: 4 });
  b.block(126, 39, 4, 13);
  b.add('chest', 128, 38);
  b.add('bat', 131, 32, { range: 4 });
  b.add('checkpoint', 138, G);

  // ======================================================= 3. THE TIDE FLATS
  b.section('The Tide Flats', 140, 209, 'outside');
  b.add('sign', 141, G, { text: 'THE TIDE COMES AND GOES. SWIM OVER, OR WAIT AND WALK.' });
  b.add('palm', 143, G);
  b.water(146, 206, SEA, 49, 8);
  b.plank(147, 43, 4).plank(152, 46, 4);
  b.spikes(160, 164, 49).spikes(178, 184, 49);
  b.coins(159, 165, 44);
  b.mover(166, 39, 3, 9, 0);
  b.coins(167, 176, 37);
  b.add('fish', 171, 47, { range: 5 });
  b.block(170, 48, 4, 2);
  b.add('jelly', 187, 45, { range: 3 });
  b.plank(190, 46, 4).plank(195, 43, 4);
  // the third nutmeg: a hollow under the far shore
  b.air(201, 45, 206, 49);
  b.add('core', 205, 49);
  b.add('skeleton', 208, G);
  b.add('checkpoint', 210, G);

  // ==================================================== 4. THE DROWNED CAVES
  b.section('The Drowned Caves', 210, 299, 'dungeon');
  b.air(212, 34, 231, 39);
  b.add('torch', 215, G);
  b.add('icicle', 219, 34);
  b.add('spider', 223, 34, { range: 3 });
  b.air(226, 40, 231, 60); // down
  b.water(226, 290, SEA, 60);
  b.coins(228, 229, 46).coins(228, 229, 50).coins(228, 229, 54);
  b.air(232, 55, 270, 60); // along
  b.add('jelly', 236, 58, { range: 2 });
  b.air(240, 47, 249, 54); // the fourth nutmeg, up a chimney
  b.block(240, 51, 5, 1, 'D');
  b.add('core', 241, 50);
  b.add('fish', 254, 58, { range: 5 });
  b.spikes(257, 261, 60);
  b.coins(256, 262, 57);
  b.air(263, 44, 270, 54); // up
  b.add('jelly', 266, 51, { range: 4 });
  b.air(271, 44, 290, 49); // along again
  b.add('fish', 277, 47, { range: 5 });
  b.coins(273, 281, 46);
  b.air(284, 32, 290, 43); // and out
  b.air(291, 32, 299, 39);
  b.add('torch', 293, G);
  b.add('checkpoint', 295, G);
  b.add('skeleton', 298, G);

  // ======================================================= 5. THE STORM REEF
  b.section('The Storm Reef', 300, 376, 'outside');
  b.water(300, 353, SEA + 1, 59);
  b.add('sign', 305, G, { text: 'STORM WARNING. BRACE ON THE ROCKS, JUMP BETWEEN GUSTS.' });
  b.wind(309, 333, 18, 41, -1, 0);
  b.coinArc(309, 36, 5, 2);
  b.add('fish', 312, 50, { range: 4 });
  b.crumble(318, 36, 3);
  b.add('bat', 324, 28, { range: 4 });
  b.crumble(328, 34, 4);
  b.coins(328, 331, 32);
  // the fifth nutmeg, up in the storm
  b.drum(337, 35, 20);
  b.plank(339, 24, 5);
  b.plank(341, 39, 3); // a foothold, for anyone who ends up in the sea
  b.add('core', 342, 23);
  b.coinArc(338, 21, 4, 2);
  b.wind(341, 353, 18, 41, -1, 0.5);
  b.add('jelly', 343, 52, { range: 5 });
  b.add('skeleton', 348, 38);
  b.add('gem', 330, 58);
  b.add('fish', 330, 54, { range: 6 });
  b.add('checkpoint', 357, G);
  b.add('palm', 360, G);
  b.add('potion', 362, G);
  b.add('sign', 365, G, { text: 'HARBOUR GATE. 5 GOLDEN NUTMEGS. NO TICK, NO CREDIT.' });
  b.add('gate', 369, G);
  b.add('torch', 372, G);

  // ==================================================== 6. DREDGE'S HARBOUR
  const F = FLOOR - 1;
  b.section("Dredge's Harbour", 377, W - 1, 'outside');
  b.add('gate', 377, F, { text: 'boss' });
  b.add('bossTrigger', 383, F);
  for (const [x, y] of [[383, 37], [393, 33], [403, 37], [414, 33], [424, 37]] as const) b.plank(x, y, 4);
  b.add('torch', 380, F);
  b.add('torch', 430, F);
  b.add('boss', 418, F);
  b.add('exit', 428, F);

  return b.build(
    'sunken-isle',
    'The Sunken Isle',
    { surface: 40, dungeonTop: H + 20, floor: FLOOR, undergroundX: W + 100 },
    { maxUp: 5, maxAcross: 6 },
  );
}
