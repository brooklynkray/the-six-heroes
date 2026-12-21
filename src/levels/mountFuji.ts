/**
 * Level 3: Mount Fuji.
 *
 * A climb, not a march: from a cherry-blossom village at the foot of the
 * mountain, up bamboo steps and a windy ridge over nothing, through the
 * volcano's insides, along a path of clouds, to the snowy summit and the
 * crater where Kagemaru, the Oni Shogun, waits.
 *
 * Harder than levels 1 and 2, but fair:
 *   - some ledges need the double jump (up to 5 tiles up or 6 across:
 *     LevelData.rules, checked by tests/level.test.ts)
 *   - stone slabs crumble a moment after you stand on them (they come back)
 *   - taiko drums bounce you high
 *   - mountain winds gust in a rhythm: petals stream in first, then the gust
 *     shoves you (harder in the air), so time your jumps between them
 *   - warm updrafts in the volcano, and clouds to ride
 *   - the ridge and the cloud path hang over a long drop: a fall costs a life
 *
 * Ramen pots instead of coins. Five little sakura trees, one in each part of
 * the climb and each a little off the path, open the summit gate.
 */
import { LevelBuilder } from './builder';
import type { LevelData } from './types';

const FLOOR = 24; // the crater floor (the boss arena)

export function buildMountFuji(): LevelData {
  const W = 440;
  const H = 112;
  const b = new LevelBuilder(W, H);
  const V = 104; // the village ground

  // ------------------------------------------------------------------ shape
  b.fill(0, 0, 0, H - 1, '#'); // the west wall
  // 1. the village and 2. the bamboo steps
  b.ground(0, 77, V);
  b.ground(78, 84, 99);
  b.ground(85, 90, 102); // under the crumbling bridge: a shallow bed of stakes
  b.ground(91, 97, 96);
  b.ground(98, 104, 91);
  b.ground(111, 118, 86);
  b.ground(119, 147, 81);
  // 3. the windy ridge: pillars over the void
  for (const [x0, x1, top] of [[150, 153, 80], [158, 160, 78], [165, 167, 76], [184, 188, 74], [193, 195, 72], [200, 203, 70]] as const) b.ground(x0, x1, top);
  b.ground(208, 219, 70);
  // 4. the volcano: solid basalt, carved out
  b.fill(220, 32, 285, H - 1, 'D');
  b.air(220, 62, 245, 69); // the lower tunnel
  b.air(246, 42, 249, 69); // the vent shaft
  b.air(246, 36, 292, 44); // the upper tunnel (runs on under the cloud path)
  b.air(276, 34, 285, 44); // the side chamber
  // 5. the cloud path
  b.ground(286, 300, 27);
  b.fill(286, 36, 292, 44, '.'); // keep the upper tunnel open under it
  b.fill(286, 45, 300, H - 1, 'D');
  b.air(289, 25, 291, 44); // the vent up to the open air
  b.ground(313, 315, 24);
  b.ground(325, 327, 20);
  b.ground(331, 336, 22);
  b.ground(340, 343, 20);
  b.ground(352, 356, 15, 'I'); // an icy pillar
  b.ground(360, 375, 18);
  b.fill(360, 18, 375, 18, 'I'); // snow and ice near the summit
  b.ground(376, 378, 20);
  b.ground(379, 381, 22);
  // 6. the crater
  b.ground(382, W - 1, FLOOR);
  b.fill(W - 2, 0, W - 1, H - 1, '#');

  // =================================================== 1. THE SAKURA VILLAGE
  const S = V - 1;
  b.section('The Sakura Village', 0, 69, 'outside');
  b.add('start', 3, S);
  for (const [x, v] of [[5, 0], [18, 1], [33, 2], [52, 0], [63, 1]] as const) b.add('tree', x, S, { variant: v });
  b.add('torii', 10, S);
  b.add('torch', 8, S);
  b.add('sign', 6, S, { text: 'WELCOME TO MOUNT FUJI! CLIMB ALL THE WAY TO THE TOP.' });
  b.add('sign', 14, S, { text: 'FIND 5 LITTLE SAKURA TREES TO OPEN THE SUMMIT GATE.' });
  b.coins(15, 19, S - 2);
  b.add('lantern', 20, S - 7, { range: 3 });
  // crumbling slabs over a bed of bamboo stakes
  b.add('sign', 22, S, { text: 'STONE SLABS CRUMBLE. KEEP MOVING!' });
  b.air(24, V, 31, V + 1).spikes(24, 31, V + 2);
  b.crumble(24, V, 8);
  b.coins(25, 30, S - 2);
  // a taiko drum up to a rooftop: the first sakura tree
  b.add('sign', 34, S, { text: 'JUMP ON THE TAIKO DRUM TO BOUNCE HIGH!' });
  b.drum(37, S, 90);
  b.block(39, 92, 8, 1);
  b.add('core', 42, 91);
  b.add('chest', 45, 91, { secret: true });
  b.coinArc(38, 88, 4, 2);
  b.add('torch', 49, S);
  b.add('sign', 47, S, { text: 'SAMURAI GHOSTS FADE AWAY. STRIKE WHEN THEY ARE SOLID!' });
  b.add('ghost', 54, S);
  b.coins(56, 60, S - 2);
  b.add('ninja', 61, S);
  b.add('torch', 65, S);
  b.add('checkpoint', 67, S);

  // =================================================== 2. THE BAMBOO STEPS
  b.section('The Bamboo Steps', 70, 139, 'outside');
  b.add('sign', 72, S, { text: 'SOME LEDGES NEED A DOUBLE JUMP. JUMP AGAIN IN THE AIR!' });
  b.add('tree', 74, S, { variant: 2 });
  b.coinArc(73, 101, 5, 2);
  b.spikes(85, 90, 102);
  b.crumble(85, 99, 6);
  b.coins(86, 89, 97);
  b.add('snake', 94, 95);
  b.add('ninja', 101, 90);
  b.add('tree', 96, 95, { variant: 1 });
  b.plank(105, 88, 3);
  b.coins(105, 107, 86);
  b.add('lantern', 114, 78, { range: 3 });
  b.add('tree', 113, 85, { variant: 0 });
  b.coinArc(115, 84, 4, 2);
  b.add('ghost', 130, 80);
  b.add('tree', 127, 80, { variant: 2 });
  // the second sakura tree, up a stair of bamboo
  b.plank(127, 76, 3);
  b.plank(132, 71, 3);
  b.add('core', 133, 70);
  b.coins(127, 129, 74);
  b.add('potion', 136, 80);
  b.add('checkpoint', 138, 80);

  // =================================================== 3. THE WINDY RIDGE
  b.section('The Windy Ridge', 140, 219, 'outside');
  b.add('sign', 142, 80, { text: 'MOUNTAIN WIND! WHEN THE PETALS STREAM, A GUST IS COMING.' });
  b.add('tree', 145, 80, { variant: 1 });
  b.wind(148, 178, 56, 81, -1, 0);
  b.coinArc(153, 77, 5, 2);
  b.coinArc(160, 75, 5, 2);
  b.mover(170, 75, 3, 8, 0);
  b.coins(171, 179, 71);
  b.wind(180, 207, 52, 76, -1, 0.45);
  b.add('lantern', 186, 66, { range: 3 });
  b.coinArc(188, 71, 5, 2);
  b.coinArc(195, 69, 5, 2);
  // the third sakura tree, on a crumbling ledge above the last pillar
  b.crumble(205, 65, 3);
  b.add('core', 206, 64);
  b.add('gem', 202, 66);
  b.add('ninja', 214, 69);
  b.add('tree', 211, 69, { variant: 0 });
  b.add('checkpoint', 217, 69);

  // =================================================== 4. THE LAVA CAVES
  b.section('The Lava Caves', 220, 285, 'dungeon');
  b.add('torch', 222, 69);
  b.add('icicle', 227, 62);
  b.fill(230, 70, 232, 70, '^');
  b.coinArc(229, 68, 5, 2);
  b.add('bat', 233, 64, { range: 3 });
  b.add('icicle', 236, 62);
  b.add('ghost', 240, 69);
  b.add('sign', 243, 69, { text: 'WARM AIR FROM THE VENTS LIFTS YOU UP!' });
  b.lift(246, 3, 44, 69);
  b.add('checkpoint', 252, 44);
  b.add('torch', 255, 44);
  b.add('skeleton', 256, 44);
  b.air(258, 45, 263, 46).spikes(258, 263, 47);
  b.crumble(258, 45, 6);
  b.coins(258, 263, 42);
  b.add('lantern', 267, 39, { range: 3 });
  b.add('ninja', 272, 44);
  // the fourth sakura tree, up in the side chamber
  b.plank(279, 41, 3);
  b.plank(282, 37, 3);
  b.add('core', 283, 36);
  b.coins(279, 281, 39);
  b.add('torch', 286, 44);

  // =================================================== 5. THE CLOUD PATH
  b.section('The Cloud Path', 286, 382, 'outside');
  b.lift(289, 3, 25, 44);
  b.add('tree', 287, 26, { variant: 2 });
  b.add('sign', 294, 26, { text: 'THE CLOUD PATH. A LONG WAY DOWN!' });
  b.add('ninja', 296, 26);
  b.add('checkpoint', 299, 26);
  b.mover(302, 27, 3, 6, 0);
  b.coins(303, 309, 24);
  b.wind(301, 330, 4, 27, -1, 0.2);
  b.add('crumble', 318, 22, { w: 4 });
  b.coinArc(315, 20, 5, 2);
  b.add('lantern', 329, 13, { range: 3 });
  b.coinArc(327, 18, 4, 2);
  // the fifth sakura tree: a drum throws you up to a ledge in the sky
  b.drum(334, 21, 8);
  b.plank(337, 10, 3);
  b.add('core', 338, 9);
  b.coins(331, 333, 19);
  b.wind(337, 362, 4, 22, -1, 0.6);
  b.mover(346, 20, 3, 0, -6);
  b.coinArc(343, 17, 4, 2);
  b.add('gem', 354, 11);
  b.add('tree', 370, 17, { variant: 1 });
  b.add('checkpoint', 361, 17);
  b.add('ghost', 365, 17);
  b.add('sign', 369, 17, { text: 'THE SUMMIT GATE NEEDS 5 SAKURA TREES.' });
  b.add('gate', 372, 17);
  b.add('torii', 377, 19);
  b.add('torch', 375, 17);

  // =================================================== 6. THE SUMMIT CRATER
  const F = FLOOR - 1;
  b.section("Kagemaru's Crater", 383, W - 1, 'outside');
  b.add('gate', 383, F, { text: 'boss' });
  b.add('bossTrigger', 389, F);
  // ledges to escape the lava
  b.plank(389, 19, 4);
  b.plank(399, 15, 4);
  b.plank(409, 19, 4);
  b.plank(420, 15, 4);
  b.plank(430, 19, 4);
  b.add('torch', 386, F);
  b.add('torch', 436, F);
  b.add('boss', 424, F);
  b.add('exit', 434, F);

  return b.build(
    'mount-fuji',
    'Mount Fuji',
    { surface: V, dungeonTop: H + 20, floor: FLOOR, undergroundX: W + 100 },
    { maxUp: 5, maxAcross: 6 },
  );
}
