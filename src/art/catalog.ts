/**
 * Every procedural sheet with a name, so tools can export them as PNGs
 * (scripts/export-art.mjs), tests can check them, and the game can register
 * them as textures (art/textures.ts). One list, no drift.
 */
import * as T from './title';
import { Pix, sheet } from './pix';
import { drawHeroFrames, HERO_W, HERO_H, HERO_COLS } from './heroes';
import { HERO_ORDER } from '../characters/definitions';
import { snakeSheet, skeletonSheet, batSheet, spiderSheet, bossSheet, type SheetSpec } from './enemies';
import * as W from './world';
import * as SP from './space';
import * as SK from './sakura';
import * as IS from './isle';
import * as FR from './frost';
import { kingSheet, crownFrame } from './king';
import * as HO from './hollow';
import * as MV from './movie';
import * as NG from './naga';
import { THAI_PHRASES, thaiFrame } from './thai';
import { drawPortrait, PORTRAIT_W, PORTRAIT_H } from './portraits';

export interface CatalogEntry {
  name: string;
  pix: Pix;
  frameW: number;
  frameH: number;
  anims?: SheetSpec['anims'];
}

function frames(name: string, list: Pix[], anims?: SheetSpec['anims']): CatalogEntry {
  return { name, pix: sheet(list), frameW: list[0].w, frameH: list[0].h, anims };
}

function spec(name: string, s: SheetSpec): CatalogEntry {
  return { name, pix: sheet(s.frames), frameW: s.frameW, frameH: s.frameH, anims: s.anims };
}

export function catalog(): CatalogEntry[] {
  const out: CatalogEntry[] = [];
  for (const id of HERO_ORDER) {
    out.push({ name: `hero-${id}`, pix: sheet(drawHeroFrames(id), HERO_COLS), frameW: HERO_W, frameH: HERO_H });
  }
  out.push(spec('snake', snakeSheet('purple')));
  out.push(spec('snake-frost', snakeSheet('frost')));
  out.push(spec('skeleton', skeletonSheet()));
  out.push(spec('bat', batSheet()));
  out.push(spec('spider', spiderSheet()));
  out.push(spec('boss', bossSheet()));
  out.push({ name: 'tiles', pix: W.tileset(), frameW: W.T, frameH: W.T });
  out.push(frames('torch', W.torchFrames()));
  out.push(frames('coin', W.coinFrames()));
  out.push(frames('gem', W.gemFrames()));
  out.push(frames('potion', [W.potionFrame()]));
  out.push(frames('key', [W.keyFrame()]));
  out.push(frames('chest', W.chestFrames()));
  out.push(frames('checkpoint', W.checkpointFrames()));
  out.push(frames('gate', W.gateFrames()));
  out.push(frames('exit', W.exitFrames()));
  out.push(frames('icicle', [W.icicleFrame()]));
  out.push(frames('sign', [W.signFrame()]));
  out.push(frames('snowman', [W.snowmanFrame()]));
  out.push(frames('banner', W.bannerFrames()));
  out.push(frames('shadow', [W.shadowFrame()]));
  out.push(frames('arrow', [W.arrowFrame()]));
  out.push(frames('bolt', W.boltFrames()));
  out.push(frames('boulder', [W.boulderFrame()]));
  out.push(frames('football', [W.footballFrame()]));
  out.push(frames('shockwave', W.shockwaveFrames()));
  out.push(frames('slash', W.slashFrames()));
  out.push(frames('spark', W.sparkFrames()));
  out.push(frames('impact', [W.impactFrame()]));
  out.push(frames('ring-lotus', W.ringFrames(0xff8ac8)));
  out.push(frames('ring-frost', W.ringFrames(0x9fe3ff)));
  out.push(frames('heart', W.heartFrames()));
  out.push(frames('flag-uk', [W.flag('uk')]));
  out.push(frames('flag-za', [W.flag('za')]));
  out.push(frames('flag-th', [W.flag('th')]));
  out.push(frames('flag-gd', [W.flag('gd')]));
  out.push(frames('dot-white', [W.dot(0xffffff)]));
  out.push(frames('dot-snow', [W.dot(0xe8f4ff, 2)]));
  out.push(frames('dot-gold', [W.dot(0xffd86a)]));
  out.push(frames('dot-pink', [W.dot(0xff8ac8)]));
  out.push(frames('dot-ice', [W.dot(0x9fe3ff, 3)]));
  out.push(frames('dot-dust', [W.dot(0xc8bca8, 3)]));
  out.push(frames('bg-sky', [W.skyBackground(640, 360)]));
  out.push(frames('bg-mountains-far', [W.mountains(960, 200, 3, 0x2a3566, 0x8a9ccc, 5)]));
  out.push(frames('bg-mountains-near', [W.mountains(960, 180, 8, 0x1e2650, 0xc8d8f0, 4)]));
  out.push(frames('bg-castle', [T.castleSkyline(960, 220)]));
  out.push(frames('logo', [T.logo()]));
  out.push(frames('ribbon', [T.ribbon(300)]));
  out.push(frames('bg-pines', [W.pineLayer(960, 130)]));
  out.push(frames('bg-dungeon', [W.dungeonWall(512, 360)]));
  // Level 1: The Frozen Kingdom
  out.push({ name: 'tiles-frost', pix: FR.frostTileset(), frameW: W.T, frameH: W.T });
  out.push(spec('penguin', FR.penguinSheet()));
  out.push(spec('frostling', FR.frostlingSheet()));
  out.push(frames('beacon', FR.beaconFrames(), { spin: { start: 1, count: 4, fps: 10, repeat: -1 } }));
  out.push(frames('avalanche', FR.avalancheFrames(), { roll: { start: 0, count: 4, fps: 12, repeat: -1 } }));
  out.push(frames('trollball', [FR.trollballFrame()]));
  out.push(frames('snowball', [FR.snowballFrame()]));
  for (const w of [3]) out.push(frames(`floe-${w}`, [FR.floeFrame(w)]));
  out.push(frames('thin-ice', FR.thinIceFrames()));
  out.push(frames('cottage', [FR.cottageFrame()]));
  for (const [i, seed] of [601, 617, 631].entries()) out.push(frames(`pine-${i}`, [FR.pineFrame(seed)]));
  out.push(frames('lamp', [FR.lampFrame()]));
  out.push(frames('statue', [FR.statueFrame()]));
  out.push(frames('bg-icehall', [FR.iceHall(512, 360)]));
  // Level 2: The Star Citadel
  out.push({ name: 'tiles-space', pix: SP.spaceTileset(), frameW: W.T, frameH: W.T });
  out.push(spec('alien', SP.alienSheet()));
  out.push(frames('torch-space', SP.spaceTorchFrames()));
  out.push(frames('crystal', [SP.crystalFrame()]));
  out.push(frames('meteor', [SP.meteorFrame()]));
  out.push(frames('plasma', [SP.plasmaFrame()]));
  out.push(frames('dot-cyan', [W.dot(0x6affe8)]));
  out.push(frames('lift-beam', [SP.liftBeamFrame()]));
  out.push(frames('lift-pad', [SP.liftPadFrame()]));
  for (const w of [3]) out.push(frames(`mover-${w}`, [SP.moverFrame(w)]));
  out.push(frames('core', SP.coreFrames(), { spin: { start: 0, count: 4, fps: 8, repeat: -1 } }));
  out.push(frames('pylon', SP.pylonFrames(), { move: { start: 0, count: 4, fps: 6, repeat: -1 } }));
  out.push(frames('vortex', [SP.vortexFrame()]));
  out.push(frames('dot-green', [W.dot(0x8aff6a, 3)]));
  out.push(frames('bg-space', [SP.spaceSky(640, 360)]));
  out.push(frames('bg-moonscape', [SP.moonscape(960, 200)]));
  out.push(frames('bg-crystals', [SP.crystalLayer(960, 130)]));
  out.push(frames('bg-station', [SP.stationWall(512, 360)]));
  // Level 3: Mount Fuji
  out.push({ name: 'tiles-sakura', pix: SK.sakuraTileset(), frameW: W.T, frameH: W.T });
  out.push(spec('oni', SK.oniSheet()));
  out.push(spec('ghost', SK.ghostSheet()));
  out.push(spec('ninja', SK.ninjaSheet()));
  out.push(spec('lantern', SK.lanternSheet()));
  out.push(frames('toro', SK.toroFrames()));
  out.push(frames('ramen', SK.ramenFrames()));
  out.push(frames('sapling', SK.saplingFrames(), { spin: { start: 0, count: 4, fps: 5, repeat: -1 } }));
  out.push(frames('torii', [SK.toriiFrame()]));
  for (const [i, seed] of [11, 29, 47].entries()) out.push(frames(`sakura-${i}`, [SK.treeFrame(seed)]));
  for (const w of [3]) out.push(frames(`cloud-${w}`, [SK.cloudFrame(w)]));
  out.push(frames('updraft', [SK.updraftFrame()]));
  out.push(frames('vent', [SK.ventFrame()]));
  out.push(frames('crumble', SK.crumbleFrames()));
  out.push(frames('drum', SK.drumFrames()));
  out.push(frames('rock', [SK.rockFrame()]));
  out.push(frames('shuriken', [SK.shurikenFrame()]));
  out.push(frames('lightning', [SK.lightningFrame()]));
  out.push(frames('onibi', [SK.onibiFrame()]));
  out.push(frames('dot-petal', [W.dot(0xffa8c8, 2)]));
  out.push(frames('dot-petal-dark', [W.dot(0xe8719a, 2)]));
  out.push(frames('dot-ember', [W.dot(0xffa030)]));
  out.push(frames('bg-dusk', [SK.duskSky(640, 360)]));
  out.push(frames('bg-fuji', [SK.fujiLayer(960, 200)]));
  out.push(frames('bg-pagodas', [SK.pagodaLayer(960, 220)]));
  out.push(frames('bg-blossoms', [SK.blossomLayer(960, 130)]));
  out.push(frames('bg-volcano', [SK.volcanoWall(512, 360)]));
  // Level 4: The Sunken Isle
  out.push({ name: 'tiles-isle', pix: IS.isleTileset(), frameW: W.T, frameH: W.T });
  out.push(spec('captain', IS.captainSheet()));
  out.push(spec('fish', IS.fishSheet()));
  out.push(spec('jelly', IS.jellySheet()));
  out.push(frames('nutmeg', IS.nutmegFrames(), { spin: { start: 0, count: 4, fps: 6, repeat: -1 } }));
  out.push(frames('palm', [IS.palmFrame()]));
  for (const w of [3]) out.push(frames(`raft-${w}`, [IS.raftFrame(w)]));
  out.push(frames('cannonball', [IS.cannonballFrame()]));
  out.push(frames('anchor', [IS.anchorFrame()]));
  out.push(frames('rain', [IS.rainFrame()]));
  out.push(frames('rum', [IS.rumFrame()]));
  out.push(frames('rum-shop', [IS.rumShopFrame()]));
  out.push(frames('ghost-ship', [IS.ghostShipFrame()]));
  out.push(frames('bg-storm', [IS.stormSky(640, 360)]));
  out.push(frames('bg-isles', [IS.islesLayer(960, 200)]));
  out.push(frames('bg-wrecks', [IS.wrecksLayer(960, 220)]));
  out.push(frames('bg-palms', [IS.palmsLayer(960, 130)]));
  out.push(frames('bg-reef', [IS.reefWall(512, 360)]));
  // Level 5: The Hollow Castle
  out.push(spec('king', kingSheet()));
  out.push(frames('crown', [crownFrame()]));
  out.push({ name: 'tiles-hollow', pix: HO.hollowTileset(), frameW: W.T, frameH: W.T });
  out.push(spec('shade', HO.shadeSheet()));
  out.push(frames('shade-eyes', [HO.shadeEyesFrame()]));
  out.push(frames('brazier', HO.brazierFrames(), { burn: { start: 1, count: 4, fps: 9, repeat: -1 } }));
  out.push(frames('dawnspark', HO.sparkFrames(), { spin: { start: 0, count: 4, fps: 7, repeat: -1 } }));
  out.push(frames('soulfire', [HO.soulfireFrame()]));
  out.push(frames('hand', [HO.handFrame()], { move: { start: 0, count: 1, fps: 1, repeat: -1 } }));
  out.push(frames('dot-soul', [W.dot(0xb88aff, 3)]));
  out.push(frames('dot-ash', [W.dot(0x8a7ab0, 2)]));
  out.push(frames('bg-eclipse', [HO.eclipseSky(640, 360)]));
  out.push(frames('bg-dawn', [HO.dawnSky(640, 360)]));
  out.push(frames('bg-ruins', [HO.ruinsLayer(960, 200)]));
  out.push(frames('bg-hollow', [HO.castleLayer(960, 220)]));
  out.push(frames('bg-thorns', [HO.thornLayer(960, 130)]));
  out.push(frames('bg-throne', [HO.throneHall(512, 360)]));
  out.push(frames('bg-morning', [HO.throneHall(512, 360, true)]));
  // Sofia's river
  out.push(frames('naga-head', NG.nagaHeadFrames()));
  out.push(frames('naga-body', NG.nagaBodyFrames()));
  out.push(frames('khom', NG.khomFrames(), { move: { start: 0, count: 1, fps: 1, repeat: -1 }, lit: { start: 1, count: 2, fps: 7, repeat: -1 } }));
  out.push(frames('krathong', NG.krathongFrames(), { burn: { start: 0, count: 2, fps: 6, repeat: -1 } }));
  out.push(frames('dread', NG.dreadFrames(), { move: { start: 0, count: 4, fps: 6, repeat: -1 } }));
  out.push(frames('rift', NG.riftFrames(), { move: { start: 0, count: 4, fps: 9, repeat: -1 } }));
  out.push(frames('bg-river', [NG.riverSky(640, 360)]));
  out.push(frames('bg-temples', [NG.templesLayer(960, 200, false)]));
  out.push(frames('bg-temples-lit', [NG.templesLayer(960, 200, true)]));
  out.push(frames('bg-lotus', [NG.villageLayer(960, 220, false)]));
  out.push(frames('bg-lotus-lit', [NG.villageLayer(960, 220, true)]));
  out.push(frames('bg-reeds', [NG.reedsLayer(960, 130)]));
  for (const k of THAI_PHRASES) out.push(frames(`th-${k}`, [thaiFrame(k)]));
  // the films
  out.push(frames('kitchen', [MV.kitchenRoom(640, 298)]));
  out.push(frames('cooker', MV.cookerFrames(), { burn: { start: 0, count: 2, fps: 6, repeat: -1 } }));
  out.push(frames('table', [MV.tableFrame()]));
  out.push(frames('camp', MV.campFrames(), { burn: { start: 0, count: 4, fps: 8, repeat: -1 } }));
  out.push(frames('map', [MV.mapFrame(640, 270)]));
  out.push(...portraitCatalog());
  return out;
}

export function portraitCatalog(): CatalogEntry[] {
  return HERO_ORDER.map((id) => ({ name: `portrait-${id}`, pix: drawPortrait(id), frameW: PORTRAIT_W, frameH: PORTRAIT_H }));
}
