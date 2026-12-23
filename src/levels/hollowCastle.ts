/**
 * Level 5: The Hollow Castle. The end of the story.
 *
 * The King has been stealing worlds for years and keeping the pieces: each
 * wing of his castle is a torn off corner of somewhere the heroes have already
 * been, with its own ground, weather, music and residents (Section.world picks
 * whose). Then there is the part he never lets anybody see.
 *
 *  - The Dead Road: what is left of the way in, over nothing at all
 *  - four stolen wings, each mixing its own world's tricks in a new way
 *  - The Long Dark: your light runs down, lamps bring it back, and shades live
 *    in between (systems/gloom.ts)
 *  - The River of Lanterns: Sofia sets a krathong on the black water and the
 *    Naga rises to carry her over (systems/NagaRide.ts)
 *  - The Hollow Throne
 *
 * Five sparks of the last Dawn Stone, one in each wing and one over the river,
 * open the throne gate.
 */
import { LevelBuilder } from './builder';
import type { LevelData } from './types';

export function buildHollowCastle(): LevelData {
  const W = 540;
  const H = 66;
  const b = new LevelBuilder(W, H);
  const G = 39; // feet on solid ground
  const SEA = 41;

  b.fill(0, 0, 0, H - 1, '#');
  b.fill(W - 2, 0, W - 1, H - 1, '#');

  // ======================================================== 1. THE DEAD ROAD
  b.section('The Dead Road', 0, 59, 'outside');
  b.ground(0, 16, 40);
  b.add('start', 3, G);
  b.add('sign', 8, G, { text: 'THE HOLLOW CASTLE. NO HAWKERS. NO SONGS. NO MORNINGS.' });
  b.add('torch', 12, G);
  b.add('sign', 14, G, { text: 'FIND 5 DAWN SPARKS TO OPEN THE THRONE GATE.' });
  b.block(20, 39, 7, 3);
  b.coinArc(16, 37, 5, 2);
  b.add('skeleton', 23, 38);
  b.crumble(29, 37, 3);
  b.block(34, 36, 7, 3);
  b.coins(29, 31, 35);
  b.add('skeleton', 37, 35);
  b.add('bat', 42, 30, { range: 4 });
  b.crumble(43, 35, 3).crumble(47, 37, 2);
  b.plank(36, 31, 4);
  b.add('chest', 38, 30, { secret: true });
  b.ground(51, 63, 40);
  b.add('torch', 54, G);
  b.add('checkpoint', 57, G);
  b.add('rift', 60, G, { to: 0 });

  // =================================================== 2. THE WING OF WINTER
  b.section('The Wing of Winter', 60, 125, 'outside', 'winter');
  b.ground(60, 74, 40).ground(75, 84, 40, 'I');
  b.add('sign', 64, G, { text: 'WINTER, STOLEN FROM THE FROZEN KINGDOM. DO NOT TOUCH.' });
  b.add('decor', 67, G, { text: 'pine-1' }).add('decor', 71, G, { text: 'lamp' });
  b.add('penguin', 74, G);
  b.ground(85, 101, 52);
  b.water(85, 101, SEA, 51);
  b.crumble(86, 39, 3).crumble(91, 38, 3);
  b.mover(95, 38, 3, 4, 0);
  b.coins(86, 88, 37).coins(91, 93, 36);
  b.ground(102, 125, 40);
  // the ice tower: up inside, wall to wall, for the first spark
  b.fill(108, 24, 109, 36, 'I');
  b.fill(113, 20, 114, 39, 'I');
  b.add('climb', 110, G, { w: 3, to: 23 });
  b.coins(111, 111, 34).coins(111, 111, 30).coins(111, 111, 26);
  b.block(102, 24, 6, 1, 'I');
  b.add('core', 103, 23);
  b.add('frostling', 106, 23);
  // and over the top
  b.block(115, 28, 4, 1, 'I').plank(117, 33, 4);
  b.add('icicle', 117, 29);
  b.add('gem', 116, 26);
  b.add('penguin', 120, G);
  b.add('checkpoint', 123, G);
  b.add('rift', 126, G, { to: 0 });

  // ==================================================== 3. THE WING OF STARS
  b.section('The Wing of Stars', 126, 191, 'outside', 'stars');
  b.ground(126, 136, 40);
  b.add('sign', 129, G, { text: 'STARS, STOLEN FROM THE CITADEL. MIND THE GAP. IT IS ALL GAP.' });
  b.lift(133, 3, 27, G);
  b.coins(134, 134, 35);
  b.block(137, 28, 9, 2);
  b.laser(141, 18, 27);
  b.coins(139, 144, 25);
  b.mover(147, 28, 3, 7, 0);
  b.block(158, 28, 6, 2);
  b.add('skeleton', 161, 27);
  b.lift(164, 2, 17, 31);
  b.block(164, 32, 2, 2);
  b.block(157, 18, 6, 1);
  b.add('core', 158, 17);
  b.add('bat', 160, 22, { range: 4 });
  b.mover(167, 31, 3, 5, 4);
  b.laser(178, 24, 35, 0.25);
  b.block(176, 36, 6, 2);
  b.coins(177, 180, 33);
  b.ground(184, 195, 40);
  b.add('torch', 186, G);
  b.add('checkpoint', 189, G);
  b.add('rift', 192, G, { to: 0 });

  // =================================================== 4. THE WING OF SPRING
  b.section('The Wing of Spring', 192, 257, 'outside', 'spring');
  b.ground(196, 206, 40);
  b.add('tree', 197, G, { variant: 0 });
  b.add('sign', 195, G, { text: 'SPRING, STOLEN FROM MOUNT FUJI. IT KEEPS TRYING TO LEAVE.' });
  b.add('torii', 201, G);
  b.add('ninja', 203, G);
  b.drum(206, G, 26);
  b.block(209, 31, 6, 2);
  b.coinArc(207, 27, 4, 2);
  b.add('ghost', 212, 30);
  b.wind(215, 232, 18, 36, 1, 0);
  b.crumble(217, 30, 3).crumble(222, 28, 3).crumble(227, 26, 3);
  b.coins(217, 219, 28).coins(222, 224, 26).coins(227, 229, 24);
  b.block(232, 26, 6, 2);
  b.add('core', 235, 25);
  b.add('tree', 234, 25, { variant: 1 });
  b.add('lantern', 240, 26, { range: 4 });
  b.plank(240, 31, 4).plank(236, 35, 4);
  b.ground(238, 261, 40);
  b.spikes(243, 246, G);
  b.add('ninja', 250, G);
  b.add('tree', 252, G, { variant: 2 });
  b.add('checkpoint', 255, G);
  b.add('rift', 258, G, { to: 0 });

  // ====================================================== 5. THE WING OF THE SEA
  b.section('The Wing of the Sea', 258, 327, 'outside', 'sea');
  b.ground(262, 268, 40);
  b.add('sign', 262, G, { text: 'THE SEA, STOLEN FROM THE SPICE ISLE. NO RUNNING.' });
  b.add('palm', 265, G);
  b.ground(269, 311, 58);
  b.water(269, 311, SEA, 57);
  b.plank(270, 40, 2);
  b.coins(272, 274, 45).coins(275, 277, 49);
  b.add('jelly', 277, 47, { range: 3 });
  // a drowned hall, half way down
  b.fill(280, 38, 283, 51, 'D');
  b.fill(284, 46, 302, 47, 'D');
  b.fill(299, 48, 302, 52, 'D');
  b.add('fish', 287, 55, { range: 5 });
  b.coins(285, 292, 54);
  b.add('core', 297, 57);
  b.spikes(290, 293, 57);
  b.add('fish', 306, 50, { range: 3 });
  b.coins(305, 305, 52).coins(305, 305, 48).coins(305, 305, 44);
  b.add('chest', 285, 45, { secret: true });
  b.add('jelly', 292, 43, { range: 2 });
  b.mover(286, 39, 3, 8, 0);
  b.coins(287, 296, 37);
  b.ground(312, 327, 40);
  b.add('skeleton', 316, G);
  b.add('potion', 319, G);
  b.add('checkpoint', 322, G);
  b.add('torch', 325, G);

  // ======================================================== 6. THE LONG DARK
  b.fill(328, 0, 411, H - 1, 'D');
  b.section('The Long Dark', 328, 408, 'dungeon', 'dark');
  b.air(328, 32, 352, G);
  b.add('sign', 330, G, { text: 'YOUR LIGHT WILL NOT LAST. RUN FROM LAMP TO LAMP.' });
  b.add('brazier', 333, G);
  b.add('shade', 342, 36, { range: 4 });
  b.coins(337, 345, 38);
  b.add('brazier', 348, G);
  b.air(351, 32, 356, 50); // down a well
  b.plank(351, 43, 3).plank(354, 47, 3);
  b.air(351, 43, 376, 50);
  b.plank(351, 43, 3).plank(354, 47, 3);
  b.block(363, 49, 3, 2, 'D');
  b.spikes(366, 369, 50);
  b.add('brazier', 360, 50);
  b.add('shade', 366, 46, { range: 5 });
  b.coinArc(364, 47, 6, 2);
  b.add('brazier', 374, 50);
  // a warm little room somebody walled up
  b.fill(377, 47, 378, 50, 'G');
  b.air(379, 46, 383, 50);
  b.add('chest', 382, 50, { secret: true });
  b.add('gem', 380, 49, { secret: true });
  // and up again
  b.air(369, 32, 376, 43);
  b.plank(370, 46, 4).plank(373, 42, 4).plank(369, 38, 4);
  b.add('shade', 372, 36, { range: 3 });
  b.coins(370, 371, 36);
  b.air(369, 30, 411, 34);
  b.block(377, 35, 8, 1, 'D');
  b.add('brazier', 379, 34);
  b.add('shade', 386, 32, { range: 4 }).add('shade', 392, 31, { range: 4 });
  b.air(385, 35, 411, G);
  b.plank(388, 36, 4);
  b.spikes(393, 396, G);
  b.coins(389, 391, 34);
  b.add('brazier', 400, G);
  b.add('checkpoint', 405, G);

  // ================================================ 7. THE RIVER OF LANTERNS
  b.section('The River of Lanterns', 409, 485, 'outside', 'river');
  b.air(412, 0, 485, 65);
  b.fill(409, 0, 411, 29, 'D');
  b.ground(412, 417, 40);
  b.add('river', 415, G, { dx: 54 });
  b.ground(418, 466, 46);
  b.ground(467, 499, 40);
  b.add('core', 472, G);
  b.add('checkpoint', 477, G);
  b.add('potion', 480, G);
  b.add('sign', 483, G, { text: 'THE THRONE. KNOCK FIRST. NOBODY EVER HAS.' });
  b.add('gate', 486, G);
  b.add('torch', 488, G);

  // =================================================== 8. THE HOLLOW THRONE
  const F = G;
  b.section('The Hollow Throne', 486, W - 1, 'dungeon');
  b.ground(486, W - 1, 40);
  b.fill(486, 0, 490, 34, 'D');
  b.add('gate', 491, F, { text: 'boss' });
  b.add('bossTrigger', 497, F);
  for (const [x, y] of [[497, 35], [506, 31], [517, 31], [527, 35]] as const) b.plank(x, y, 5);
  b.plank(511, 27, 6);
  for (const [x, y] of [[499, 34], [508, 30], [519, 30], [529, 34]] as const) b.add('brazier', x, y, { text: 'throne' });
  b.add('boss', 524, F);
  b.add('exit', 532, F);

  return b.build(
    'hollow-castle',
    'The Hollow Castle',
    { surface: 40, dungeonTop: H + 20, floor: 40, undergroundX: W + 100 },
    { maxUp: 5, maxAcross: 6 },
  );
}
