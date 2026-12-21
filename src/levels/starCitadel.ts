/**
 * Level 2: The Star Citadel.
 *
 * A castle floating in space, and a different kind of level to the Frozen
 * Kingdom. It still has the same enemies, but it plays in every direction
 * and has its own machinery:
 *   - gravity lifts: beams of light that float you upwards
 *   - floating platforms that glide sideways or up and down
 *   - laser gates that flicker, then fire: wait, then dash through
 *   - the void: the sky bridges hang over nothing, so a fall is a lost life
 *
 * Instead of one key there are three Star Cores, each hidden off the main
 * path (up the spire, down to a floating island, up a lift in the vaults).
 * The engine gate only opens with all three.
 *
 * Route: the Launch Bay teaches the machinery; the Moon Spire is a tall
 * climb; the Sky Bridges cross the void by a high road (planks, coins) or a
 * low road (more enemies); the Gravity Vaults are a deep drop and laser
 * corridors; the Starlight Engine is a climb up a great chamber; then
 * Vorlax's Throne.
 *
 * Same rules as level 1 (tests/level.test.ts): every required jump is at
 * most 3 tiles up and 4 across, counting the lifts and platforms; only
 * secret treasure needs a double jump.
 */
import { LevelBuilder } from './builder';
import type { LevelData } from './types';

const SURFACE = 56; // the ground of the Launch Bay
const FLOOR = 58; // the floor of the vaults and the throne room

export function buildStarCitadel(): LevelData {
  const W = 420;
  const H = 64;
  const b = new LevelBuilder(W, H);
  const S = SURFACE - 1; // feet row on the ground
  const F = FLOOR - 1; // feet row in the vaults

  // ------------------------------------------------------------------ shape
  b.ground(0, 79, SURFACE, '#');
  b.fill(0, 0, 0, SURFACE - 1, '#');
  // the station: everything east of the sky bridges, carved out below
  b.fill(200, 14, W - 1, H - 1, 'D');
  b.air(200, 14, 203, 17); // the doorway in from the bridges
  b.air(201, 18, 203, F); // the deep shaft down
  b.air(201, 44, 290, F); // the vaults
  b.air(291, 22, 330, F); // the engine chamber
  b.air(331, 24, 350, 27); // the upper corridor
  b.air(351, 24, 353, F); // the drop to the gauntlet
  b.air(351, 44, 371, F); // the gauntlet
  b.air(372, 38, W - 3, F); // the throne room

  // =================================================== 1. THE LAUNCH BAY
  b.section('The Launch Bay', 0, 49, 'outside');
  b.add('start', 3, S);
  b.add('banner', 2, S - 3);
  b.add('torch', 5, S);
  b.add('sign', 8, S, { text: 'WELCOME TO THE STAR CITADEL!' });
  // a lift is the only way over the wall
  b.add('sign', 12, S, { text: 'STAND IN THE LIGHT BEAM TO FLOAT UP!' });
  b.lift(15, 2, 44, S);
  b.block(17, 45, 8, 1);
  b.fill(23, 46, 24, S, '#');
  b.coins(18, 22, 42);
  b.add('gem', 20, 40);
  // a laser across the path
  b.add('sign', 28, S, { text: 'LASERS FLICKER BEFORE THEY FIRE. WAIT, THEN DASH!' });
  b.block(33, 46, 3, 1);
  b.laser(34, 47, S, 0);
  b.add('snake', 31, S);
  // a pit too wide to jump: ride across
  b.add('sign', 37, S, { text: 'HOP ON THE FLOATING PLATFORM!' });
  b.air(39, SURFACE, 46, SURFACE + 1).spikes(39, 46, SURFACE + 2);
  b.mover(39, SURFACE, 3, 5, 0);
  b.coins(40, 45, S - 3);
  b.add('torch', 48, S);
  b.add('checkpoint', 49, S);

  // =================================================== 2. THE MOON SPIRE
  b.section('The Moon Spire', 50, 79, 'outside');
  b.add('sign', 54, S, { text: 'CLIMB THE MOON SPIRE!' });
  b.fill(70, 18, 78, S, '#'); // the spire itself
  // zig-zag ledges up its side
  b.plank(60, 53, 4);
  b.plank(65, 50, 4);
  b.plank(60, 47, 4);
  b.plank(65, 44, 4);
  b.plank(60, 41, 4);
  b.coins(65, 68, 48);
  b.coins(65, 68, 42);
  b.add('bat', 64, 45, { range: 4 });
  // a platform glides up, then a lift to the top
  b.mover(55, 41, 3, 0, -11);
  b.plank(59, 29, 9);
  b.add('skeleton', 62, 28);
  b.lift(66, 2, 17, 28);
  b.add('bat', 58, 22, { range: 4 });
  // the top of the spire
  b.add('checkpoint', 73, 17);
  b.add('torch', 76, 17);
  b.add('sign', 71, 17, { text: 'STAR CORES POWER THE ENGINE GATE. FIND ALL THREE!' });
  // the first Star Core, up a little stair of planks
  b.plank(67, 15, 3);
  b.plank(62, 12, 3);
  b.add('core', 63, 11);
  b.add('bat', 60, 7, { range: 4 });

  // =================================================== 3. THE SKY BRIDGES
  b.section('The Sky Bridges', 80, 199, 'outside');
  // the low road: solid platforms, more enemies
  b.block(82, 20, 8, 2);
  b.add('snake', 86, 19);
  b.block(93, 21, 7, 2);
  b.add('skeleton', 97, 20);
  b.block(103, 21, 10, 2);
  b.block(106, 13, 3, 1); // laser housing (and a step on the high road)
  b.laser(107, 14, 20, 0.5);
  b.mover(113, 21, 3, 7, 0);
  b.block(124, 21, 8, 2);
  b.add('bat', 128, 15, { range: 5 });
  b.block(135, 20, 6, 2);
  b.add('frostSnake', 138, 19);
  // the high road: planks and a glider, coins all the way
  b.plank(81, 15, 3);
  b.plank(86, 12, 4);
  b.coins(86, 89, 10);
  b.plank(93, 12, 3);
  b.mover(97, 12, 3, 6, 0);
  b.plank(109, 12, 4);
  b.plank(115, 10, 3);
  b.coins(115, 117, 8);
  b.add('gem', 116, 4, { secret: true });
  b.coins(115, 117, 5, true);
  b.plank(121, 12, 3);
  b.coins(121, 123, 10);
  b.add('bat', 124, 6, { range: 4 });
  b.plank(127, 11, 3);
  b.coins(127, 129, 9);
  b.plank(133, 12, 3);
  b.coins(133, 135, 10);
  b.plank(139, 14, 3);
  // the roads meet at the halfway station
  b.block(144, 19, 10, 2);
  b.add('checkpoint', 146, 18);
  b.add('torch', 145, 18);
  b.add('sign', 150, 18, { text: 'A STAR CORE BELOW! RIDE DOWN TO GET IT' });
  // the second Star Core, on an island in the void
  b.mover(154, 19, 3, 0, 11);
  b.block(157, 30, 6, 2);
  b.add('core', 160, 29);
  b.add('potion', 158, 29);
  b.add('bat', 160, 24, { range: 3 });
  // on to the station
  b.plank(159, 16, 3);
  b.plank(165, 17, 3);
  b.mover(169, 17, 3, 5, 0);
  b.block(178, 18, 22, 3);
  b.add('checkpoint', 181, 17);
  b.add('torch', 184, 17);
  b.add('skeleton', 189, 17);
  b.block(193, 13, 3, 1);
  b.laser(194, 14, 17, 0.25);
  b.add('banner', 199, 14);
  b.add('sign', 197, 17, { text: 'DOWN THE SHAFT TO THE GRAVITY VAULTS' });

  // =================================================== 4. THE GRAVITY VAULTS
  b.section('The Gravity Vaults', 200, 290, 'dungeon');
  b.add('torch', 206, F - 2);
  b.add('sign', 208, F, { text: 'TIME YOUR RUN THROUGH THE LASERS' });
  b.add('snake', 212, F);
  b.add('skeleton', 217, F);
  // a laser corridor, three beams out of step
  b.laser(222, 44, F, 0);
  b.laser(226, 44, F, 0.33);
  b.laser(230, 44, F, 0.66);
  b.coins(223, 225, F - 2);
  b.coins(227, 229, F - 2);
  // a spike pit with a glider
  b.air(236, FLOOR, 245, FLOOR + 1).spikes(236, 245, FLOOR + 2);
  b.mover(236, FLOOR, 3, 7, 0);
  b.add('checkpoint', 249, F);
  // the third Star Core, in a room up a lift
  b.add('sign', 252, F, { text: 'THE LAST STAR CORE IS UP THE LIFT' });
  b.lift(255, 2, 32, F);
  b.air(255, 34, 256, 43);
  b.air(248, 28, 265, 33);
  b.air(263, 34, 264, 43); // the way back down
  b.add('core', 259, 33);
  b.add('skeleton', 251, 33);
  b.coins(249, 253, 31);
  b.add('torch', 261, 32);
  // a second laser corridor
  b.add('potion', 268, F);
  b.laser(272, 44, F, 0);
  b.laser(276, 44, F, 0.5);
  b.add('bat', 280, 50, { range: 5 });
  b.add('skeleton', 285, F);
  b.add('torch', 288, F - 2);

  // =================================================== 5. THE STARLIGHT ENGINE
  b.section('The Starlight Engine', 291, 371, 'dungeon');
  b.add('checkpoint', 293, F);
  b.add('snake', 310, F);
  // a lift up the great chamber
  b.lift(299, 2, 40, F);
  b.plank(292, 41, 4);
  b.plank(301, 41, 4);
  // a secret room behind the chamber wall
  b.air(284, 37, 289, 40);
  b.fill(290, 38, 290, 40, 'G');
  b.coins(285, 289, 38, true);
  b.add('chest', 286, 40, { secret: true });
  b.add('gem', 288, 37, { secret: true });
  // a laser, a ledge, a rising platform
  b.laser(306, 22, 40, 0.5);
  b.plank(308, 38, 4);
  b.add('bat', 300, 30, { range: 4 });
  b.mover(313, 38, 3, 0, -10);
  b.add('bat', 318, 34, { range: 5 });
  b.block(316, 28, 15, 1);
  b.add('frostSnake', 322, 27);
  b.add('spider', 326, 22, { range: 4 });
  b.add('torch', 320, 25);
  // the upper corridor
  b.add('skeleton', 338, 27);
  b.add('icicle', 341, 24);
  b.laser(344, 24, 27, 0);
  b.add('snake', 348, 27);
  // the gauntlet and the engine gate
  b.add('checkpoint', 355, F);
  b.add('frostSnake', 359, F);
  b.add('sign', 361, F, { text: 'THE ENGINE GATE NEEDS ALL 3 STAR CORES' });
  b.add('skeleton', 363, F);
  b.add('gate', 366, F);
  // the citadel roof runs all the way to the end: an energy wall above the engine
  // gate sends you back down, so nobody skips the cores or ends up over the throne room
  b.add('barrier', 366, 13, { to: 0 });
  b.add('torch', 369, F - 2);

  // =================================================== 6. VORLAX'S THRONE
  b.section("Vorlax's Throne", 372, W - 1, 'dungeon');
  b.add('gate', 372, F, { text: 'boss' });
  b.add('bossTrigger', 378, F);
  // ledges up both sides and in the middle, for reaching the shield crystals
  b.plank(377, 55, 3);
  b.plank(381, 52, 3);
  b.plank(386, 49, 3);
  b.plank(393, 55, 4);
  b.plank(402, 49, 3);
  b.plank(407, 52, 3);
  b.plank(411, 55, 3);
  // where his shield crystals can appear (the boss picks some each phase)
  for (const [x, y] of [[374, F], [416, F], [378, 54], [412, 54], [382, 51], [408, 51], [387, 48], [403, 48], [394, 54]]) b.add('pylon', x, y);
  b.add('torch', 375, F - 2);
  b.add('torch', 415, F - 2);
  b.add('boss', 405, F);
  b.add('exit', 414, F);

  return b.build('star-citadel', 'The Star Citadel', { surface: SURFACE, dungeonTop: H + 8, floor: FLOOR, undergroundX: 200 });
}
