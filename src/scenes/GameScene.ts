/**
 * The adventure itself. Builds The Frozen Kingdom from level data, runs the
 * hero, enemies, boss, pickups and hazards, and implements GameWorld so the
 * hero and enemies never reach into this class directly.
 */
import Phaser from 'phaser';
import { TILE, DEPTH, VIEW_W, VIEW_H, START_LIVES, PHYSICS } from '../config';
import { levelDef, LEVELS } from '../levels';
import { STOLEN, type LevelTheme } from '../levels/themes';
import { SOLID, type EntityDef, type LevelData, type Section } from '../levels/types';
import { TILE_IDS, TILE_COUNT } from '../art/world';
import { Player } from '../characters/Player';
import type { HeroId } from '../characters/definitions';
import { Controls, clearVirtualPad, NO_INPUT } from '../systems/controls';
import type { GameWorld, HitResult, HitSource } from '../systems/world';
import { Enemy } from '../enemies/Enemy';
import { Snake, Skeleton, Bat, Spider } from '../enemies/kinds';
import { Boss, type BossHost } from '../enemies/Boss';
import { Pylon, Vorlax, type VorlaxHost } from '../enemies/Vorlax';
import { Decoy, Oni, type OniHost } from '../enemies/Oni';
import { Grimfrost, type GrimfrostHost } from '../enemies/Grimfrost';
import { Penguin, Frostling, type WinterHost } from '../enemies/winter';
import { CHATTINESS, MOMENTS, pickBark, VOICES, type Moment } from '../story/voices';
import { bank, has, GEM_VALUE } from '../systems/upgrades';
import { Lighting } from '../systems/lighting';
import { Storm, type StormHost } from '../systems/storm';
import { avalancheSpeed, AVALANCHE_WARN_MS, AVALANCHE_START_GAP, AVALANCHE_RECOIL } from '../systems/avalanche';
import { Dredge, type DredgeHost } from '../enemies/Dredge';
import { Barracuda, Jellyfish } from '../enemies/sea';
import { Shade } from '../enemies/hollow';
import { HollowKing, type KingHost } from '../enemies/HollowKing';
import { LongDark, type LampHost } from '../systems/LongDark';
import { NagaRide, type Crew, type RideHost } from '../systems/NagaRide';
import { depthIn, surfaceY, type WaterArea } from '../systems/water';
import { GhostSamurai, Ninja, LanternGhost, type JapanHost } from '../enemies/japan';
import { audio, type SfxName } from '../audio/Audio';
import { text, wrap } from '../ui/text';
import { hint } from '../ui/hints';
import { Combo, fillGauge, nextHero, weakDamage, GAUGE_GAIN, GAUGE_MAX, TAG_COOLDOWN_MS } from '../systems/team';
import { clearRun, loadRun, saveRun, type RunSave, savePartySave } from '../systems/runSave';
import { HERO_ORDER } from '../characters/definitions';
import { storyFor } from '../story/story';
import { withFilm } from './StoryScene';
import { speechBubble } from '../ui/bubble';
import { Mates } from '../systems/Mates';
import { bossHearts, SECRET_ROOM, type Coop } from '../systems/Coop';
import { Party } from '../net/party';
import { settings, saveSettings } from '../systems/settings';
import { starsFor } from '../systems/stars';
import type { Minion } from '../net/wire';
import { moverAt } from '../systems/mover';

/** How long a boss's entrance lasts, and how close the camera goes. */
const INTRO_MS = 1900;
const INTRO_ZOOM = 2;
/** The six-hero strike: how long it takes and what it does to everyone on screen. */
const STRIKE_MS = 1900;
const STRIKE_DAMAGE = 8;
const STRIKE_BOSS_DAMAGE = 6;

export interface RunStats {
  hero: HeroId;
  /** level played (1-based), and whether it is the last one */
  level: number;
  lastLevel: boolean;
  score: number;
  coins: number;
  gems: number;
  kills: number;
  secrets: number;
  secretsTotal: number;
  deaths: number;
  timeMs: number;
  bestCombo: number;
  /** the hero who did it all alone, if nobody swapped in */
  solo: HeroId | null;
  /** lost, but a checkpoint was reached: the run can be picked up from there */
  canContinue: boolean;
}

interface SignView {
  sprite: Phaser.GameObjects.Image;
  text: Phaser.GameObjects.BitmapText;
  bg: Phaser.GameObjects.Rectangle;
  /** the sign's text, or an "@hint" name that depends on the controller */
  raw: string;
  shown: string;
}

type Pickup = Phaser.Physics.Arcade.Sprite & { kind: string; secret?: boolean; entityId?: number };

interface Weather { snow: Phaser.GameObjects.Particles.ParticleEmitter; motes: Phaser.GameObjects.Particles.ParticleEmitter }

interface Lift { x0: number; x1: number; top: number; bottom: number; beam: Phaser.GameObjects.TileSprite }
interface Mover { sprite: Phaser.Physics.Arcade.Image; ax: number; ay: number; bx: number; by: number; toB: boolean; waitUntil: number }
interface Laser { x: number; top: number; bottom: number; phase: number; beam: Phaser.GameObjects.Rectangle; core: Phaser.GameObjects.Rectangle }
/** A stone slab that drops a moment after you stand on it, and comes back. */
interface Crumble { sprite: Phaser.Physics.Arcade.Image; x: number; y: number; state: 'solid' | 'shake' | 'gone'; until: number }
interface Drum { sprite: Phaser.GameObjects.Sprite; x: number; top: number; apex: number; until: number }
interface Wind { x0: number; x1: number; top: number; bottom: number; dir: number; phase: number; em: Phaser.GameObjects.Particles.ParticleEmitter; state: 'calm' | 'warn' | 'gust' }

/** Wind timing: calm, petals start streaming (the warning), then the gust (fractions of one cycle). */
const WIND_PERIOD = 5200;
const WIND_WARN = 0.5;
const WIND_GUST = 0.68;
const WIND_PUSH = 105;

/** How far above the hero's feet the camera sits: more sky, less soil. */
const CAMERA_RISE = 74;

/** Laser timing: off, a flickering warning, then on (fractions of one cycle). */
const LASER_PERIOD = 2600;
const LASER_WARN = 0.5;
const LASER_ON = 0.7;

/** The avalanche: `front` is the x of its leading edge while it runs. */
interface Avalanche {
  x: number;
  y: number;
  end: number;
  state: 'quiet' | 'rumble' | 'running' | 'spent';
  until: number;
  front: number;
  sprite: Phaser.GameObjects.Sprite | null;
  body: Phaser.GameObjects.Rectangle | null;
}

/** Freezing water: a warning first, then a heart at a time. */
const COLD_GRACE = 3600;
const COLD_TICK = 1900;

interface Water { area: WaterArea; body: Phaser.GameObjects.Rectangle; line: Phaser.GameObjects.Rectangle; foam: Phaser.GameObjects.Graphics }

/** A gate, and the invisible wall above it that reaches the ceiling, so it can't be jumped over. */
interface Gate {
  sprite: Phaser.Physics.Arcade.Image;
  wall: Phaser.GameObjects.Zone | null;
  boss: boolean;
  open: boolean;
  entityId: number;
}

export class GameScene extends Phaser.Scene implements GameWorld, BossHost, VorlaxHost, OniHost, JapanHost, DredgeHost, GrimfrostHost, WinterHost, StormHost, LampHost, RideHost, KingHost {
  player!: Player;
  level!: LevelData;
  controls!: Controls;
  lives = START_LIVES;
  coins = 0;
  private banked = 0;
  gems = 0;
  score = 0;
  kills = 0;
  deaths = 0;
  hasKey = false;
  /** Star Cores collected, and how many the level has */
  cores = 0;
  coresTotal = 0;
  secretsFound = new Set<string>();
  secretsTotal = 0;
  section: Section | null = null;
  boss: Boss | null = null;
  bossActive = false;
  levelDone = false;
  elapsed = 0;
  arena = { left: 0, right: 0, floor: 0 };

  private layer!: Phaser.Tilemaps.TilemapLayer;
  private fakeLayer!: Phaser.Tilemaps.TilemapLayer;
  private enemies!: Phaser.GameObjects.Group;
  private projectiles!: Phaser.Physics.Arcade.Group;
  /** Mimi's footballs */
  private balls!: Phaser.Physics.Arcade.Group;
  private hazards!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private gates: Gate[] = [];
  private icicles: { sprite: Phaser.Physics.Arcade.Image; state: 'hang' | 'shake' | 'fall'; until: number }[] = [];
  private checkpoints: { sprite: Phaser.GameObjects.Sprite; x: number; y: number; on: boolean }[] = [];
  private signs: SignView[] = [];
  private respawn = { x: 0, y: 0 };
  private exit: Phaser.Physics.Arcade.Sprite | null = null;
  private bossTriggerX = Infinity;
  /** Invisible wall above the boss gate, so nobody can jump out of the arena. */
  private arenaWall: Phaser.GameObjects.Zone | null = null;
  private gateToastAt = 0;
  /** Energy walls that turn the hero back (the Star Citadel roof). */
  private barriers: Phaser.GameObjects.Zone[] = [];
  /** The arena's ceiling: the boss fight only starts once the hero is below it, in the arena. */
  private arenaCeiling = -Infinity;
  private lifts: Lift[] = [];
  private movers: Mover[] = [];
  private moverGroup!: Phaser.Physics.Arcade.Group;
  private lasers: Laser[] = [];
  private crumbles: Crumble[] = [];
  private waters: Water[] = [];
  private arenaWater: Water | null = null;
  private crumbleGroup!: Phaser.Physics.Arcade.StaticGroup;
  private drums: Drum[] = [];
  private drumLaunch = false;
  private winds: Wind[] = [];
  /** a climbing level: how far "inside" the backgrounds are (0-1), eased */
  private insideT = 0;
  /** the same for every kind of level: 0 outside, 1 inside */
  private bgInside = 0;
  pylonSpots: { x: number; y: number }[] = [];
  bg: Record<string, Phaser.GameObjects.TileSprite | Phaser.GameObjects.Image> = {};
  private weather = new Map<LevelTheme['weather'], Weather>();
  /** pixels the scenery has slid by on its own (the river carries you, the camera stands still) */
  drift = 0;
  private heroId: HeroId = 'brooklyn';
  /** which level (1-based) and how it looks */
  levelNo = 1;
  theme!: LevelTheme;
  /** how it looks right here: the level's own theme, or the world this part of the castle was stolen from */
  skin!: LevelTheme;
  private hitStopUntil = 0;
  /** how far a blow has knocked the camera sideways, settling back to 0 */
  private jolt = 0;
  private look = 0;
  /** how much ground the camera shows: less when you stand on it, more when you fall towards it */
  private lookY = CAMERA_RISE;
  private avalanches: Avalanche[] = [];
  private lighting!: Lighting;
  private storm: Storm | null = null;
  dark!: LongDark;
  /** the King's own dark, while it lasts */
  private night: LongDark | null = null;
  private morning: Phaser.GameObjects.TileSprite | null = null;
  throneLamps: { x: number; y: number }[] = [];
  private ride: NagaRide | null = null;
  private bubble: Phaser.GameObjects.Container | null = null;
  private barkAt = 0;
  private lastBark = '';
  private stillSince = 0;
  private coldAt = 0;
  // --- the team
  readonly combo = new Combo();
  /** 0-100: when full, all six heroes strike together */
  gauge = 0;
  /** the only hero to have played this run, or null once somebody swapped in */
  private solo: HeroId | null = null;
  private tagReadyAt = 0;
  private strikeUntil = 0;
  private weakTextAt = 0;
  // --- saving
  private resume: RunSave | null = null;
  private savedThisRun = false;
  /** entities already collected, opened or beaten, by their place in the level */
  private taken = new Set<number>();
  private spawning: number | undefined;
  // --- the boss's big moments
  private introUntil = 0;
  private introStarted = 0;
  /** the comic page is up: nothing moves until he has made his entrance */
  private bossAwaited = false;
  /** arriving in a level that is already under way: no noise about what is done */
  quiet = false;
  /** with friends the game is not paused under the page: it is about to open, or it is open */
  private comic: 'due' | 'open' | null = null;
  private floorGone = false;
  private slowUntil = 0;
  private bossTipped = false;
  private visited = new Set<string>();
  /** friends in the same level, or null when playing alone */
  mates: Mates | null = null;
  /** the pause menu is up but the world goes on: a race does not wait */
  menuOpen = false;
  private stompGrace: { enemy: Enemy | null; until: number } = { enemy: null, until: 0 };

  constructor() {
    super('game');
  }

  /** What enemies are given as their world: with friends, it knows about every hero. */
  get foeHost(): this {
    return (this.mates?.coop?.foes as this | undefined) ?? this;
  }

  foeList(): Enemy[] {
    return this.enemies.getChildren() as Enemy[];
  }

  get takenIds(): ReadonlySet<number> {
    return this.taken;
  }

  /** What tides, wind, lasers and platforms go by: with friends, the clock everybody shares. */
  private get worldNow(): number {
    return this.mates?.coop?.time ?? this.time.now;
  }

  private untouchable(e: Enemy): boolean {
    return this.mates?.coop ? this.mates.coop.untouchable(e) : e.intangible;
  }

  /** Land a blow: on an enemy a friend's game is running, by telling them. */
  private blow(e: Enemy, damage: number, dir: number, knock: number, tag: string): boolean {
    const co = this.mates?.coop;
    return co && !co.mine(e) ? co.hit(e, damage, dir, knock, tag) : e.takeHit(damage, dir, knock, tag);
  }

  get gameScene(): Phaser.Scene {
    return this;
  }

  init(data: { hero?: HeroId; level?: number; resume?: RunSave; party?: boolean }): void {
    this.mates = data.party && Party.current?.room ? new Mates(this, Party.current) : null;
    this.menuOpen = false;
    this.resume = data.resume ?? null;
    this.heroId = data.resume?.hero ?? data.hero ?? 'brooklyn';
    this.levelNo = levelDef(data.resume?.level ?? data.level ?? 1).n;
    this.lives = START_LIVES;
    this.banked = 0;
    this.coins = this.gems = this.score = this.kills = this.deaths = 0;
    this.hasKey = false;
    this.cores = 0;
    this.lifts = [];
    this.movers = [];
    this.lasers = [];
    this.avalanches = [];
    this.bubble = null;
    this.barkAt = this.stillSince = 0;
    this.coldAt = 0;
    this.lookY = CAMERA_RISE;
    this.crumbles = [];
    this.waters = [];
    this.arenaWater = null;
    this.drums = [];
    this.drumLaunch = false;
    this.winds = [];
    this.insideT = 0;
    this.drift = 0;
    this.weather = new Map();
    this.dark = new LongDark(this, null, (i) => this.mates?.coop?.lamp(i));
    this.night = null;
    this.morning = null;
    this.throneLamps = [];
    this.ride = null;
    this.pylonSpots = [];
    this.secretsFound = new Set();
    this.bossActive = false;
    this.levelDone = false;
    this.elapsed = 0;
    this.gates = [];
    this.icicles = [];
    this.checkpoints = [];
    this.signs = [];
    this.exit = null;
    this.boss = null;
    this.arenaWall = null;
    this.gateToastAt = 0;
    this.barriers = [];
    this.arenaCeiling = -Infinity;
    this.section = null;
    this.hitStopUntil = this.jolt = this.look = 0;
    this.combo.break();
    this.combo.best = 0;
    this.gauge = 0;
    this.solo = this.heroId;
    this.tagReadyAt = this.strikeUntil = this.weakTextAt = 0;
    this.savedThisRun = false;
    this.taken = new Set();
    this.introUntil = this.introStarted = this.slowUntil = 0;
    this.bossAwaited = this.floorGone = false;
    this.comic = null;
    this.bossTipped = false;
    this.visited = new Set();
  }

  // ===================================================================== build
  create(): void {
    const def = levelDef(this.levelNo);
    this.level = def.build();
    this.theme = def.theme;
    const L = this.level;
    // a saved run only fits the level it was made in
    if (this.resume && this.resume.size !== L.entities.length) this.resume = null;
    if (this.resume) this.restoreCounts(this.resume);
    this.setSpeed(1);
    this.physics.world.setBounds(0, 0, L.width * TILE, L.height * TILE);
    this.physics.world.setBoundsCollision(true, true, true, false);
    this.cameras.main.setBounds(0, 0, L.width * TILE, L.height * TILE);
    this.cameras.main.setRoundPixels(true);
    this.cameras.main.setBackgroundColor(this.theme.cameraColor);

    const start = L.entities.find((e) => e.type === 'start')!;
    this.respawn = this.resume?.checkpoint ?? { x: start.x * TILE + 8, y: (start.y + 1) * TILE };
    this.skin = this.themeAt(this.respawn.x);

    // first, so that it sees every lamp being hung
    this.lighting = new Lighting(this);
    this.buildBackgrounds();
    this.buildTiles();

    this.enemies = this.add.group();
    this.projectiles = this.physics.add.group({ allowGravity: false });
    this.balls = this.physics.add.group();
    this.hazards = this.physics.add.group();
    this.pickups = this.physics.add.group({ allowGravity: false });
    this.moverGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    this.crumbleGroup = this.physics.add.staticGroup();

    this.player = new Player(this, this, this.respawn.x + (this.mates?.lane ?? 0), this.respawn.y, this.heroId);

    L.entities.forEach((e, i) => {
      // opened chests and lit beacons stay where they are
      if (this.taken.has(i) && e.type !== 'chest' && !(e.type === 'core' && this.theme.relic.texture === 'beacon')) return;
      this.spawning = i;
      this.spawnEntity(e);
    });
    this.spawning = undefined;
    this.coresTotal = L.entities.filter((e) => e.type === 'core').length;
    this.secretsTotal = L.entities.filter((e) => e.secret).length + (L.grid.some((r) => r.includes('G') || r.includes('F')) ? 1 : 0);

    for (const th of new Set([this.theme, ...L.sections.map((s) => this.themeAt((s.x0 + 0.5) * TILE))])) {
      if (this.weather.has(th.weather)) continue;
      const made = this.makeWeather(th);
      this.weather.set(th.weather, made);
      if (th.weather !== this.skin.weather) for (const em of [made.snow, made.motes]) em.stop().setAlpha(0);
    }
    const w = this.theme.weather;
    this.storm = w === 'rain' || w === 'snow' ? new Storm(this, w, this.lighting) : null;
    this.buildColliders();

    const cam = this.cameras.main;
    cam.startFollow(this.player, true, 0.12, 0.12, 0, CAMERA_RISE);
    cam.setDeadzone(40, 50);

    this.controls = new Controls(this);
    this.mates?.create();
    this.scene.launch('hud', { game: this });
    audio.playMusic(this.skin.music.outside);
    this.events.emit('toast', this.resume ? 'WELCOME BACK, HEROES!' : `LEVEL ${this.levelNo}: ${def.name}`);
    this.cameras.main.fadeIn(500, 0, 0, 0);

    this.events.on(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.stop('hud');
      this.mates?.destroy();
      if (this.mates) {
        this.scene.stop('pause');
        this.scene.stop('comic');
      }
      clearVirtualPad();
      // the animation clock is shared by every scene, so never leave it in slow motion
      this.anims.globalTimeScale = 1;
    });
  }

  /** The look of a place in the level, by its x in pixels. */
  themeAt(x: number): LevelTheme {
    const tx = x / TILE;
    const s = this.level.sections.find((sec) => tx >= sec.x0 && tx < sec.x1 + 1);
    return s?.world ? STOLEN[s.world] : this.theme;
  }

  /** Walking through a tear in the castle: the sky, the weather and the music change all at once. */
  private enterWorld(th: LevelTheme): void {
    if (th === this.skin) return;
    const old = this.weather.get(this.skin.weather);
    const now = this.weather.get(th.weather);
    this.skin = th;
    if (now !== old) {
      for (const em of [old?.snow, old?.motes]) em?.stop().setAlpha(0);
      for (const em of [now?.snow, now?.motes]) em?.start();
    }
    const b = this.bg;
    b.sky.setTexture(th.sky);
    b.far.setTexture(th.far);
    b.castle.setTexture(th.castle).setTint(th.castleTint);
    b.pines.setTexture(th.near);
    b.dungeon.setTexture(th.inside).setTint(th.insideTint);
    this.cameras.main.setBackgroundColor(th.cameraColor);
    this.cameras.main.flash(420, 190, 150, 255);
    this.sfx('inhale');
  }

  /** Pick a saved run back up: everything it had already won stays won. */
  private restoreCounts(r: RunSave): void {
    this.taken = new Set(r.taken);
    this.secretsFound = new Set(r.secrets);
    this.cores = r.taken.filter((i) => this.level.entities[i]?.type === 'core').length;
    this.hasKey = r.hasKey;
    this.lives = r.lives;
    this.coins = r.coins;
    this.gems = r.gems;
    this.banked = r.coins + r.gems * GEM_VALUE;
    this.score = r.score;
    this.kills = r.kills;
    this.deaths = r.deaths;
    this.elapsed = r.elapsed;
    this.gauge = fillGauge(r.gauge, 0);
    this.combo.best = r.bestCombo;
    this.solo = r.solo;
    this.savedThisRun = true;
  }

  /** What this run has brought home and not yet put in the team's purse. */
  private bankCoins(): void {
    const total = this.coins + this.gems * GEM_VALUE;
    bank(total - this.banked);
    this.banked = total;
  }

  private saveProgress(): void {
    // a race with friends never touches the adventure you have saved
    if (this.mates) return this.bankCoins();
    this.savedThisRun = true;
    this.bankCoins();
    saveRun({
      level: this.levelNo,
      size: this.level.entities.length,
      hero: this.heroId,
      solo: this.solo,
      checkpoint: this.respawn,
      taken: [...this.taken],
      secrets: [...this.secretsFound],
      hasKey: this.hasKey,
      lives: this.lives,
      coins: this.coins,
      gems: this.gems,
      score: this.score,
      kills: this.kills,
      deaths: this.deaths,
      elapsed: this.elapsed,
      gauge: this.gauge,
      bestCombo: this.combo.best,
    });
  }

  /** Slow motion: 1 is normal speed, 0.3 is a dramatic moment. */
  private setSpeed(f: number): void {
    this.physics.world.timeScale = 1 / f;
    this.tweens.timeScale = f;
    this.time.timeScale = f;
    this.anims.globalTimeScale = f;
  }

  private slowMotion(f: number, ms: number): void {
    this.setSpeed(f);
    this.slowUntil = this.time.now + ms;
  }

  // ===================================================================== the team
  /** Another hero jumps in: a little burst that knocks nearby enemies back, and a moment of safety. */
  private tagTo(id: HeroId): void {
    const now = this.time.now;
    const p = this.player;
    if (this.mates?.isTaken(id)) return this.mates.tellTaken(id);
    if (id === this.heroId || now < this.tagReadyAt || !p.alive || !p.canTag) return;
    this.tagReadyAt = now + TAG_COOLDOWN_MS;
    this.heroId = id;
    this.solo = null;
    p.become(id);
    this.sfx('tag');
    this.fx('puff', p.x, p.y);
    this.burst('dot-gold', p.x, p.y - 20, 10, 110, 400, -60);
    p.setTintFill(0xffffff);
    this.time.delayedCall(80, () => p.clearTint());
    this.hitEnemiesInRadius(p.x, p.y - 18, 46, 1, 180, 'special', `tag${now}`);
    this.events.emit('tagged');
    this.bark('swap');
  }

  /** With friends there is one TEAM gauge between you: whatever anybody does fills it for all. */
  private addGauge(n: number): void {
    const co = this.mates?.coop;
    // (whoever really did it has told everybody already)
    if (co?.echo) return;
    if (co) this.mates!.act({ k: 'gauge', n });
    this.fillUp(n);
  }

  fillUp(n: number): void {
    const before = this.gauge;
    this.gauge = fillGauge(before, n);
    if (before < GAUGE_MAX && this.gauge >= GAUGE_MAX) {
      this.sfx('charged');
      this.events.emit('toast', hint('@team'));
    }
  }

  /** The hero you are playing says something, if it is a good moment and nobody spoke just now. */
  private bark(moment: Moment): void {
    const now = this.time.now;
    const big = CHATTINESS[moment] === 1;
    if (now < this.barkAt || this.ride?.riding || this.introUntil || this.levelDone || Math.random() > CHATTINESS[moment]) return;
    this.barkAt = now + (big ? 3500 : 6500);
    this.lastBark = pickBark(this.heroId, moment, this.lastBark);
    this.speak(this.lastBark);
    this.mates?.act({ k: 'bark', hero: this.heroId, m: MOMENTS.indexOf(moment), i: VOICES[this.heroId][moment].indexOf(this.lastBark) });
  }

  /** A bubble over the hero you are playing. */
  speak(line: string): void {
    this.bubble?.destroy();
    const c = speechBubble(this, this.player.x, this.player.y, line);
    this.bubble = c;
    c.once(Phaser.GameObjects.Events.DESTROY, () => { if (this.bubble === c) this.bubble = null; });
  }

  /** Shadows: deep indoors, a dusk outside, and lighter in a boss's arena so every tell can be read. */
  private updateLight(dtMs: number): void {
    const p = this.player;
    const d = this.skin.dark;
    const inside = this.theme.climb ? this.insideT : this.bgInside;
    const dark = this.night ? 0.955 : this.morning ? 0 : (d.outside + (d.inside - d.outside) * inside) * (this.bossActive ? (this.theme.boss.fight === 'king' ? 0.25 : 0.55) : 1);
    const gloom = this.night ?? (this.skin.gloom ? this.dark : null);
    const lights: { x: number; y: number; r: number; power?: number }[] = [{ x: p.x, y: p.y - 20, r: gloom?.radius ?? 118, power: 0.95 }];
    if (this.boss && !this.boss.dead && this.bossActive) lights.push({ x: this.boss.x, y: this.boss.y - 44, r: this.night ? 58 : this.theme.boss.fight === 'king' ? 190 : 130, power: this.night ? 0.6 : 0.9 });
    // you can always make out who is there
    for (const o of this.enemies.getChildren()) {
      const e = o as Enemy;
      if (e !== this.boss && !e.dead && e.visible && !gloom) lights.push({ x: e.x, y: e.y - 14, r: 44, power: 0.5 });
    }
    for (const o of this.hazards.getChildren()) {
      const h = o as Phaser.GameObjects.Image;
      lights.push({ x: h.x, y: h.y, r: 48, power: 0.8 });
    }
    if (this.mates) lights.push(...this.mates.lights());
    this.lighting.update(dark, d.colour, lights, dtMs);
  }

  /** Sticky Fingers: loose coins and hearts nearby drift over. */
  private pullPickups(dtMs: number): void {
    const p = this.player;
    if (!p.alive) return;
    for (const o of this.pickups.getChildren()) {
      const s = o as Pickup;
      if (!s.active || s.secret || (s.kind !== 'coin' && s.kind !== 'heart')) continue;
      const dx = p.x - s.x;
      const dy = p.y - 20 - s.y;
      const d = Math.hypot(dx, dy);
      if (d > 88 || d < 4) continue;
      const step = Math.min(d, (260 - d * 1.5) * (dtMs / 1000));
      s.setPosition(s.x + (dx / d) * step, s.y + (dy / d) * step);
    }
  }

  /** Bubbles follow the hero, inside the screen; stand still long enough and somebody gets bored. */
  private updateBark(now: number): void {
    const p = this.player;
    if (this.bubble) {
      const view = this.cameras.main.worldView;
      this.bubble.setPosition(Math.round(Phaser.Math.Clamp(p.x, view.x + 66, view.right - 66)), Math.round(Math.max(p.y, view.y + 92)));
    }
    if (!p.alive || !p.onGround || Math.abs(p.body.velocity.x) > 5 || this.bossActive || !this.stillSince) this.stillSince = now;
    else if (now - this.stillSince > 9000) {
      this.stillSince = now + 12000;
      this.bark('idle');
    }
  }

  /**
   * The TEAM gauge is full: time stops and all six heroes tear across the
   * screen. `from`: a friend called it, so it happens on this screen too.
   */
  teamStrike(from: { x: number; y: number; name: string } | null = null): void {
    const now = this.time.now;
    if (from) {
      this.gauge = 0;
      if (this.menuOpen || this.mates?.holding || this.ride?.riding || this.introUntil || this.bossAwaited || this.levelDone || now < this.strikeUntil) return;
    } else {
      if (this.gauge < GAUGE_MAX || !this.player.alive || !this.player.canTag) return;
      this.gauge = 0;
      this.bark('team');
      if (this.mates?.coop) {
        const v = this.cameras.main.worldView;
        this.mates.act({ k: 'strike', x: Math.round(v.centerX), y: Math.round(v.centerY) });
      }
    }
    this.strikeUntil = now + STRIKE_MS;
    this.player.invulnUntil = this.strikeUntil + 900;
    this.physics.world.pause();
    this.sfx('sting');
    this.events.emit('strike');
    // hold the camera too, so everything drawn here stays lined up with the screen
    this.cameras.main.stopFollow();
    const view = this.cameras.main.worldView;
    const dark = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W + 80, VIEW_H + 80, 0x05040c, 0.72).setScrollFactor(0).setDepth(DEPTH.enemies - 1);
    HERO_ORDER.forEach((id, i) => {
      const fromLeft = i % 2 === 0;
      const y = view.y + 120 + ((i * 2) % 6) * 38;
      const s = this.add.sprite(fromLeft ? view.x - 60 : view.right + 60, y, `hero-${id}`).setOrigin(0.5, 1).setScale(2).setDepth(DEPTH.fx + 2).setFlipX(!fromLeft);
      this.tweens.add({
        targets: s,
        x: fromLeft ? view.right + 60 : view.x - 60,
        delay: 450 + i * 170,
        duration: 330,
        onStart: () => {
          s.play(`${id}-special`);
          this.sfx(i % 2 ? 'whoosh' : 'sword');
          const streak = this.add.rectangle(view.centerX, y - 34, VIEW_W, 5, 0xffe08a, 0.8).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx + 1);
          this.tweens.add({ targets: streak, scaleY: 0, alpha: 0, duration: 320, onComplete: () => streak.destroy() });
          for (const e of this.onScreen()) this.fx('slash', e.body.center.x + (i - 3) * 5, e.body.center.y, !fromLeft);
        },
        onComplete: () => s.destroy(),
      });
    });
    this.time.delayedCall(STRIKE_MS, () => {
      dark.destroy();
      this.cameras.main.startFollow(this.player, true, 0.12, 0.12, this.cameras.main.followOffset.x, this.lookY);
      this.physics.world.resume();
      this.cameras.main.flash(260, 255, 240, 200);
      if (from) this.toast(`${from.name} CALLED THE TEAM!`, true);
      this.shake(0.02, 450);
      this.sfx('smash');
      for (const e of this.onScreen()) {
        const boss = e instanceof Boss;
        // whatever was on their screen as well has had it from them
        if (from && Math.abs(e.body.center.x - from.x) <= VIEW_W / 2 && Math.abs(e.body.center.y - from.y) <= VIEW_H / 2) continue;
        this.strike(e, boss ? STRIKE_BOSS_DAMAGE : STRIKE_DAMAGE, e.x >= this.player.x ? 1 : -1, 260, `team${now}`, null);
        this.fx(this.theme.boss.burst, e.x, e.y - 20);
      }
    });
  }

  /** Every living enemy the player can see. */
  private onScreen(): Enemy[] {
    const view = this.cameras.main.worldView;
    return (this.enemies.getChildren() as Enemy[]).filter((e) => !e.dead && e.body && e.visible && view.contains(e.body.center.x, e.body.center.y));
  }

  /**
   * Every hit the heroes land comes through here: it knows who a boss is weak
   * to, and builds the combo and the TEAM gauge. `by` null: the whole team.
   */
  private strike(e: Enemy, damage: number, dir: number, knock: number, tag: string, by: HeroId | null = this.heroId): boolean {
    const weak = e instanceof Boss && damage > 0 && e.isWeakTo(by);
    const hit = this.blow(e, weak ? weakDamage(damage) : damage, dir, knock, tag);
    if (!hit || damage <= 0) return hit;
    const now = this.time.now;
    const cheer = this.combo.hit(now);
    if (cheer) {
      this.score += this.combo.count * 10;
      this.sfx('cheer');
      this.events.emit('cheer', cheer);
    }
    this.popDamage(e, weak ? weakDamage(damage) : damage, weak);
    if (by) this.addGauge(e.dead ? GAUGE_GAIN.kill : GAUGE_GAIN.hit);
    if (weak && now > this.weakTextAt) {
      this.weakTextAt = now + 900;
      const t = text(this, e.x, e.y - 96, 'WEAK SPOT!', { font: 'gold', align: 'center', depth: DEPTH.fx + 6 });
      this.tweens.add({ targets: t, y: t.y - 18, alpha: 0, delay: 250, duration: 500, onComplete: () => t.destroy() });
    }
    if (e instanceof Boss && !e.dead && !this.bossTipped && e.hp <= e.cfg.hp / 2) {
      // half beaten: the music hurries, and the hero he is weak to speaks up
      this.bossTipped = true;
      audio.setHeat(1.15);
      this.events.emit('say', storyFor(this.levelNo).tip);
    }
    return hit;
  }

  /** The number that jumps off an enemy, bigger for bigger blows, and a burst where it landed. */
  private popDamage(e: Enemy, damage: number, weak: boolean): void {
    const x = Phaser.Math.Clamp(this.player.x, e.x - e.body.width / 2, e.x + e.body.width / 2);
    const y = e.y - e.height * 0.5;
    const big = damage >= 3;
    const star = this.add.image(x, y, 'impact').setDepth(DEPTH.fx + 1).setAngle(Phaser.Math.Between(0, 89)).setScale(big ? 1.5 : 1);
    this.tweens.add({ targets: star, scale: star.scale * 0.3, angle: star.angle + 40, duration: big ? 170 : 120, onComplete: () => star.destroy() });
    const t = text(this, e.x + Phaser.Math.Between(-8, 8), y - 14, `${damage}`, { font: weak || big ? 'gold' : 'white', align: 'center', depth: DEPTH.fx + 5, scale: big ? 2 : 1 });
    this.tweens.add({ targets: t, y: t.y - 22, duration: 420, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 300, duration: 200, onComplete: () => t.destroy() });
    if (big) this.sfx('thud');
  }

  private buildBackgrounds(): void {
    const th = this.skin;
    const sky = this.add.image(0, 0, th.sky).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.sky);
    const far = this.add.tileSprite(0, 0, VIEW_W, 200, th.far).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.far);
    const castle = this.add.tileSprite(0, 0, VIEW_W, 220, th.castle).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.far + 1).setTint(th.castleTint);
    const near = this.add.tileSprite(0, 0, VIEW_W, 180, 'bg-mountains-near').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.mid).setVisible(false);
    const pines = this.add.tileSprite(0, 0, VIEW_W, 130, th.near).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.near);
    const dungeon = this.add.tileSprite(0, 0, VIEW_W, VIEW_H, th.inside).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.near + 1).setTint(th.insideTint);
    this.bg = { sky, far, castle, near, pines, dungeon };
  }

  private updateBackgrounds(): void {
    const cam = this.cameras.main;
    const sx = cam.scrollX;
    const sy = cam.scrollY;
    // where the surface horizon sits on screen
    const lay = this.level.layout;
    // a climbing level keeps its scenery in view: the horizon only sinks a little as you climb
    const horizon = this.theme.climb ? 300 + (lay.surface * TILE - VIEW_H - sy) * 0.08 : lay.surface * TILE - sy;
    const far = this.bg.far as Phaser.GameObjects.TileSprite;
    const castle = this.bg.castle as Phaser.GameObjects.TileSprite;
    const pines = this.bg.pines as Phaser.GameObjects.TileSprite;
    const dungeon = this.bg.dungeon as Phaser.GameObjects.TileSprite;
    far.tilePositionX = (sx + this.drift) * 0.1;
    // a climbing level: the great mountain stands tall behind everything
    far.y = Math.round(this.theme.climb ? horizon * 0.3 + 10 : horizon * 0.55 + 10);
    castle.tilePositionX = (sx + this.drift) * 0.25;
    castle.y = Math.round(horizon * 0.75 - 120);
    pines.tilePositionX = (sx + this.drift) * 0.5;
    pines.y = Math.round(horizon - 118);
    this.bg.sky.y = Math.round(Math.min(0, (horizon - 300) * 0.2));
    dungeon.tilePositionX = sx * 0.55;
    dungeon.tilePositionY = sy * 0.55;
    // blend to the dungeon as the camera goes underground or east of the shaft
    const depthT = Phaser.Math.Clamp((sy + VIEW_H / 2 - (lay.dungeonTop - 6) * TILE) / (6 * TILE), 0, 1);
    const eastT = Phaser.Math.Clamp((sx + VIEW_W / 2 - lay.undergroundX * TILE) / (4 * TILE), 0, 1);
    let t = Math.max(depthT, eastT);
    if (this.theme.climb) {
      // inside is wherever the current section says
      const want = this.section?.bg === 'dungeon' ? 1 : 0;
      this.insideT = Phaser.Math.Linear(this.insideT, want, 0.05);
      if (Math.abs(this.insideT - want) < 0.01) this.insideT = want;
      t = this.insideT;
    }
    this.bgInside = t;
    dungeon.setAlpha(t);
    for (const k of ['sky', 'far', 'castle', 'pines']) this.bg[k].setVisible(t < 1);
    const wx = this.weather.get(this.skin.weather)!;
    wx.snow.setAlpha(1 - t);
    wx.motes.setAlpha(t);
    const m = this.skin.music;
    const wantMusic = this.bossActive ? this.theme.music.boss : t > 0.5 ? m.inside : m.outside;
    if (!this.levelDone) audio.playMusic(wantMusic);
    audio.setRoom(t, this.player.swimming && (this.player.waterDepth ?? 0) > 12);
  }

  private buildTiles(): void {
    const L = this.level;
    const map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: L.width, height: L.height });
    // one set of tiles for each world this level is made of, numbered one after another
    const sets = [...new Set([this.theme.tiles, ...L.sections.map((s) => this.themeAt((s.x0 + 0.5) * TILE).tiles)])];
    const ts = sets.map((key, i) => map.addTilesetImage(key, key, TILE, TILE, 0, 0, i * TILE_COUNT)!);
    const base = Array.from({ length: L.width }, (_, x) => sets.indexOf(this.themeAt((x + 0.5) * TILE).tiles) * TILE_COUNT);
    this.layer = map.createBlankLayer('ground', ts)!.setDepth(DEPTH.tiles);
    this.fakeLayer = map.createBlankLayer('fake', ts)!.setDepth(DEPTH.decorFront);
    const at = (x: number, y: number) => (y < 0 ? '.' : y >= L.height || x < 0 || x >= L.width ? '#' : L.grid[y][x]);
    const solid = (c: string) => c === '#' || c === 'I' || c === 'D';
    for (let y = 0; y < L.height; y++) {
      for (let x = 0; x < L.width; x++) {
        const c = L.grid[y][x];
        const up = at(x, y - 1);
        const down = at(x, y + 1);
        // scattered, not in a pattern
        const alt = (((x * 73856093) ^ (y * 19349663)) >>> 4) % 9 === 0;
        let idx = -1;
        switch (c) {
          case '#': idx = !solid(up) && up !== '^' ? TILE_IDS.stoneTop : !solid(down) ? TILE_IDS.stoneUnder : alt ? TILE_IDS.stoneB : TILE_IDS.stone; break;
          case 'I': idx = !solid(up) ? TILE_IDS.iceTop : TILE_IDS.ice; break;
          case 'D': idx = !solid(up) && up !== '^' ? TILE_IDS.dungeonTop : !solid(down) ? TILE_IDS.dungeonUnder : alt ? TILE_IDS.dungeonB : TILE_IDS.dungeon; break;
          case '=': idx = TILE_IDS.plank; break;
          case '^': idx = TILE_IDS.spikes; break;
          case 'F': this.fakeLayer.putTileAt(base[x] + TILE_IDS.fake, x, y); break;
          case 'G': this.fakeLayer.putTileAt(base[x] + TILE_IDS.dungeon, x, y); break;
        }
        if (idx >= 0) {
          const t = this.layer.putTileAt(base[x] + idx, x, y);
          if (c === '=') t.setCollision(false, false, true, false);
          else t.setCollision(true, true, true, true);
        }
      }
    }
    this.layer.calculateFacesWithin(0, 0, L.width, L.height);
    this.shadeRock();
  }

  /** Rock fades into the dark the further it is from open air, so the way through always stands out. */
  private shadeRock(): void {
    const L = this.level;
    const far = 9;
    const depth: number[][] = L.grid.map((r) => [...r].map((c) => (SOLID.has(c) ? far : 0)));
    const at = (x: number, y: number) => depth[y]?.[x] ?? far;
    for (let y = 0; y < L.height; y++) for (let x = 0; x < L.width; x++) if (depth[y][x]) depth[y][x] = Math.min(depth[y][x], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1, at(x + 1, y - 1) + 1);
    for (let y = L.height - 1; y >= 0; y--) for (let x = L.width - 1; x >= 0; x--) if (depth[y][x]) depth[y][x] = Math.min(depth[y][x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1, at(x - 1, y + 1) + 1);
    for (let y = 0; y < L.height; y++) {
      for (let x = 0; x < L.width; x++) {
        const t = depth[y][x] > 1 ? this.layer.getTileAt(x, y) : null;
        if (!t) continue;
        const k = Math.max(0.16, 1 - (depth[y][x] - 1) * 0.17);
        // cooler as it darkens
        t.tint = (Math.round(255 * k * 0.92) << 16) | (Math.round(255 * k * 0.94) << 8) | Math.round(255 * Math.min(1, k * 1.08));
      }
    }
  }

  /** What falls outside, and what hangs in the air inside. */
  private makeWeather(th: LevelTheme): Weather {
    if (th.weather === 'ash') {
      // the castle is still burning, very slowly, from a very long time ago
      const snow = this.add.particles(0, -10, 'dot-ash', {
        x: { min: -40, max: VIEW_W + 160 }, lifespan: 9000, speedY: { min: 12, max: 30 }, speedX: { min: -26, max: -6 },
        frequency: 110, alpha: { start: 0.85, end: 0.1 }, scale: { min: 0.5, max: 1.4 }, rotate: { min: 0, max: 360 },
      }).setScrollFactor(0).setDepth(DEPTH.weather);
      const motes = this.add.particles(0, 0, th.motes, {
        x: { min: 0, max: VIEW_W }, y: { min: 0, max: VIEW_H }, lifespan: 5000, speedY: { min: -9, max: 5 }, speedX: { min: -6, max: 6 },
        frequency: 170, alpha: { start: 0, end: 0.55, ease: 'Sine.easeInOut' }, scale: { min: 0.4, max: 0.9 },
      }).setScrollFactor(0).setDepth(DEPTH.weather).setAlpha(0);
      return { snow, motes };
    }
    if (th.weather === 'petals') {
      // cherry blossom petals drifting down and across, all the way up the mountain
      const snow = this.add.particles(0, -10, 'dot-petal', {
        x: { min: -40, max: VIEW_W + 120 },
        lifespan: 8000,
        speedY: { min: 14, max: 34 },
        speedX: { min: -38, max: -10 },
        quantity: 1,
        frequency: 110,
        alpha: { start: 1, end: 0.4 },
        scale: { min: 0.7, max: 1.4 },
        rotate: { min: 0, max: 360 },
      }).setScrollFactor(0).setDepth(DEPTH.weather);
      const motes = this.add.particles(0, VIEW_H + 4, th.motes, {
        x: { min: 0, max: VIEW_W },
        lifespan: 5000,
        speedY: { min: -12, max: -30 },
        speedX: { min: -6, max: 6 },
        frequency: 140,
        alpha: { start: 0.9, end: 0 },
        scale: { min: 0.4, max: 0.8 },
      }).setScrollFactor(0).setDepth(DEPTH.weather).setAlpha(0);
      return { snow, motes };
    }
    if (th.weather === 'rain') {
      // a tropical storm: slanting rain, and lightning a long way off
      const snow = this.add.particles(0, -14, 'rain', {
        x: { min: 0, max: VIEW_W + 160 },
        lifespan: 900,
        speedY: { min: 430, max: 520 },
        speedX: { min: -130, max: -110 },
        quantity: 2,
        frequency: 26,
        alpha: { min: 0.25, max: 0.6 },
      }).setScrollFactor(0).setDepth(DEPTH.weather);
      const motes = this.add.particles(0, VIEW_H + 4, 'dot-ice', {
        x: { min: 0, max: VIEW_W },
        lifespan: 6000,
        speedY: { min: -20, max: -50 },
        speedX: { min: -6, max: 6 },
        frequency: 190,
        alpha: { start: 0.7, end: 0 },
        scale: { min: 0.3, max: 0.8 },
      }).setScrollFactor(0).setDepth(DEPTH.weather).setAlpha(0);
      const flash = this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0xd8e8ff, 1).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.near + 2).setAlpha(0);
      this.time.addEvent({
        delay: 13000,
        loop: true,
        callback: () => {
          if (this.skin.weather !== 'rain' || this.insideT > 0.3 || this.bossActive) return;
          // one soft glow behind the scenery: no strobing
          this.tweens.add({ targets: flash, alpha: { from: 0.28, to: 0 }, duration: 900, ease: 'Quad.easeOut' });
          this.lighting.flash(220);
          this.time.delayedCall(700, () => this.sfx('thunder'));
        },
      });
      return { snow, motes };
    }
    if (th.weather === 'stars') {
      // space: tiny stars drifting past, twinkling
      const snow = this.add.particles(VIEW_W + 10, 0, 'dot-white', {
        y: { min: 0, max: VIEW_H },
        lifespan: 9000,
        speedX: { min: -60, max: -20 },
        speedY: { min: -3, max: 3 },
        frequency: 120,
        alpha: { start: 0.9, end: 0.1 },
        scale: { min: 0.3, max: 0.9 },
      }).setScrollFactor(0).setDepth(DEPTH.weather);
      const motes = this.add.particles(0, 0, th.motes, {
        x: { min: 0, max: VIEW_W },
        y: { min: 0, max: VIEW_H },
        lifespan: 4000,
        speedY: { min: -6, max: -16 },
        speedX: { min: -5, max: 5 },
        frequency: 200,
        alpha: { start: 0.0, end: 0.6, ease: 'Sine.easeInOut' },
        scale: 0.5,
      }).setScrollFactor(0).setDepth(DEPTH.weather).setAlpha(0);
      return { snow, motes };
    }
    const snow = this.add.particles(0, -10, 'dot-snow', {
      x: { min: -40, max: VIEW_W + 40 },
      lifespan: 7000,
      speedY: { min: 18, max: 42 },
      speedX: { min: -14, max: 4 },
      quantity: 1,
      frequency: 90,
      alpha: { start: 0.9, end: 0.2 },
      scale: { min: 0.5, max: 1.4 },
    }).setScrollFactor(0).setDepth(DEPTH.weather);
    const motes = this.add.particles(0, 0, 'dot-gold', {
      x: { min: 0, max: VIEW_W },
      y: { min: 0, max: VIEW_H },
      lifespan: 4000,
      speedY: { min: -6, max: -16 },
      speedX: { min: -5, max: 5 },
      frequency: 200,
      alpha: { start: 0.0, end: 0.6, ease: 'Sine.easeInOut' },
      scale: 0.5,
    }).setScrollFactor(0).setDepth(DEPTH.weather).setAlpha(0);
    return { snow, motes };
  }

  // ===================================================================== entities
  private px(e: EntityDef): number {
    return e.x * TILE + 8;
  }

  private py(e: EntityDef): number {
    return (e.y + 1) * TILE;
  }

  private spawnEntity(e: EntityDef): void {
    const x = this.px(e);
    const y = this.py(e);
    const th = this.themeAt(x);
    switch (e.type) {
      case 'start':
        break;
      case 'coin':
      case 'gem': {
        const tex = e.type === 'coin' ? th.coin.texture : 'gem';
        const s = this.pickups.create(x, y - 8, tex) as Pickup;
        s.kind = e.type;
        s.secret = e.secret;
        s.entityId = this.spawning;
        s.play(tex);
        s.setDepth(DEPTH.pickups);
        this.tweens.add({ targets: s, y: s.y - 2, yoyo: true, repeat: -1, duration: 700 + Math.random() * 300, ease: 'Sine.easeInOut' });
        break;
      }
      case 'potion':
      case 'key': {
        const s = this.pickups.create(x, y - 8, e.type) as Pickup;
        s.kind = e.type;
        s.secret = e.secret;
        s.entityId = this.spawning;
        s.setDepth(DEPTH.pickups);
        this.tweens.add({ targets: s, y: s.y - 3, yoyo: true, repeat: -1, duration: 800, ease: 'Sine.easeInOut' });
        if (e.type === 'key') this.add.image(x, y - 8, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(0.5).setDepth(DEPTH.pickups - 1);
        break;
      }
      case 'chest': {
        const opened = this.taken.has(this.spawning!);
        const s = this.pickups.create(x, y - 10, 'chest', opened ? 1 : 0) as Pickup;
        s.kind = opened ? 'opened' : 'chest';
        s.secret = e.secret;
        s.entityId = this.spawning;
        s.setDepth(DEPTH.pickups);
        break;
      }
      case 'checkpoint': {
        const s = this.add.sprite(x, y, 'checkpoint', 0).setOrigin(0.5, 1).setDepth(DEPTH.decorBack);
        // a continued run has already raised the flags behind it
        const on = !!this.resume && x <= this.resume.checkpoint.x;
        if (on) s.play('checkpoint-wave');
        this.checkpoints.push({ sprite: s, x, y, on });
        break;
      }
      case 'gate': {
        const boss = e.text === 'boss';
        const g = this.physics.add.staticImage(x, y - 24, 'gate', boss ? 1 : 0).setDepth(DEPTH.tiles + 1);
        if (boss) g.body.enable = false;
        // locked gates are only three tiles tall: wall off the gap above them up to the ceiling
        let wall: Phaser.GameObjects.Zone | null = null;
        if (!boss) {
          const gateTop = y - 48;
          let top = gateTop;
          while (top > 0 && !SOLID.has(this.cellAt(x, top - 1))) top -= TILE;
          if (top < gateTop) {
            wall = this.add.zone(x, (top + gateTop) / 2, TILE, gateTop - top);
            this.physics.add.existing(wall, true);
          }
        }
        this.gates.push({ sprite: g as unknown as Phaser.Physics.Arcade.Image, wall, boss, open: boss, entityId: this.spawning! });
        break;
      }
      case 'exit': {
        const s = this.physics.add.sprite(x, y, 'exit').setOrigin(0.5, 1).setDepth(DEPTH.decorBack);
        (s.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
        s.play('exit');
        s.setVisible(false);
        (s.body as Phaser.Physics.Arcade.Body).enable = false;
        this.exit = s;
        break;
      }
      case 'torch': {
        this.add.image(x, y - 26, th.torchGlow).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decorBack - 1);
        this.add.sprite(x, y, th.torch).setOrigin(0.5, 1).setDepth(DEPTH.decorBack).play({ key: th.torch, startFrame: Math.floor(Math.random() * 4) });
        break;
      }
      case 'banner':
        this.add.sprite(x, y, 'banner').setOrigin(0.5, 0).setDepth(DEPTH.decorBack).setTint(th.bannerTint).play({ key: 'banner', startFrame: Math.floor(Math.random() * 3) });
        break;
      case 'snowman':
        this.add.image(x, y, 'snowman').setOrigin(0.5, 1).setDepth(DEPTH.decorBack);
        break;
      case 'sign': {
        const s = this.add.image(x, y, 'sign').setOrigin(0.5, 1).setDepth(DEPTH.decorBack);
        const t = text(this, x, y - 52, '', { align: 'center', depth: DEPTH.fx + 5, font: 'gold' });
        const bg = this.add.rectangle(x, y - 52, 10, 10, 0x0b0d26, 0.8).setStrokeStyle(1, 0xf4c542, 0.8).setDepth(DEPTH.fx + 4);
        t.setAlpha(0);
        bg.setAlpha(0);
        const sign = { sprite: s, text: t, bg, raw: e.text ?? '', shown: '' };
        this.layoutSign(sign);
        this.signs.push(sign);
        break;
      }
      case 'snake':
      case 'frostSnake':
        this.addEnemy(new Snake(this.foeHost, x, y, e.type === 'frostSnake'));
        break;
      case 'skeleton':
        this.addEnemy(new Skeleton(this.foeHost, x, y));
        break;
      case 'bat':
        this.addEnemy(new Bat(this.foeHost, x, y, e.range));
        break;
      case 'spider':
        this.addEnemy(new Spider(this.foeHost, x, (e.y + 1) * TILE + 6, e.range));
        break;
      case 'icicle': {
        const s = this.physics.add.image(x, e.y * TILE, th.hanging).setOrigin(0.5, 0).setDepth(DEPTH.enemies);
        (s.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setSize(6, 20);
        this.icicles.push({ sprite: s, state: 'hang', until: 0 });
        break;
      }
      case 'boss': {
        const fight = this.theme.boss.fight;
        this.boss = fight === 'frost' ? new Grimfrost(this.foeHost, x, y, this.theme.boss) : fight === 'shield' ? new Vorlax(this.foeHost, x, y, this.theme.boss) : fight === 'oni' ? new Oni(this.foeHost, x, y, this.theme.boss) : fight === 'tide' ? new Dredge(this.foeHost, x, y, this.theme.boss) : fight === 'king' ? new HollowKing(this.foeHost, x, y, this.theme.boss) : new Boss(this.foeHost, x, y, this.theme.boss);
        this.addEnemy(this.boss);
        break;
      }
      case 'bossTrigger':
        this.bossTriggerX = x;
        {
          // the fight starts in the arena, not on the roof above it
          let ceil = (this.level.layout.floor - 1) * TILE;
          while (ceil > 0 && !SOLID.has(this.cellAt(x, ceil - 1))) ceil -= TILE;
          this.arenaCeiling = ceil;
        }
        break;
      case 'core': {
        const tex = this.theme.relic.texture;
        if (tex === 'beacon') {
          if (this.taken.has(this.spawning!)) {
            this.lightBeacon(x, y);
            break;
          }
          const s = this.pickups.create(x, y - 22, tex, 0) as Pickup;
          s.kind = 'core';
          s.entityId = this.spawning;
          s.setDepth(DEPTH.decorBack + 1);
          break;
        }
        const s = this.pickups.create(x, y - 9, tex, 0) as Pickup;
        s.kind = 'core';
        s.entityId = this.spawning;
        s.setDepth(DEPTH.pickups).play(`${tex}-spin`);
        this.add.image(x, y - 9, tex === 'core' ? 'glow-torch' : 'glow-pink').setBlendMode(Phaser.BlendModes.ADD).setScale(0.6).setTint(tex === 'core' ? 0xffe08a : 0xffffff).setDepth(DEPTH.pickups - 1);
        this.tweens.add({ targets: s, y: s.y - 3, yoyo: true, repeat: -1, duration: 800, ease: 'Sine.easeInOut' });
        break;
      }
      case 'lift': {
        const w = (e.w ?? 1) * TILE;
        const top = e.to! * TILE;
        const bottom = (e.y + 1) * TILE;
        const beam = this.add.tileSprite(e.x * TILE, top, w, bottom - top, th.liftBeam).setOrigin(0).setDepth(DEPTH.decorBack).setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD);
        for (let i = 0; i < (e.w ?? 1); i++) this.add.image(e.x * TILE + i * TILE + 8, bottom, th.liftPad).setOrigin(0.5, 1).setDepth(DEPTH.decorBack + 1);
        this.lifts.push({ x0: e.x * TILE, x1: e.x * TILE + w, top, bottom, beam });
        break;
      }
      case 'mover': {
        const w = e.w ?? 3;
        const ax = e.x * TILE + (w * TILE) / 2;
        const ay = e.y * TILE;
        const s = this.moverGroup.create(ax, ay, `${th.mover}-${w}`) as Phaser.Physics.Arcade.Image;
        s.setOrigin(0.5, 0).setDepth(DEPTH.tiles + 1);
        const b = s.body as Phaser.Physics.Arcade.Body;
        b.setSize(w * TILE, 6).setOffset(0, 0);
        b.setImmovable(true).setAllowGravity(false);
        b.checkCollision.down = b.checkCollision.left = b.checkCollision.right = false;
        b.friction.set(1, 0);
        this.movers.push({ sprite: s, ax, ay, bx: ax + (e.dx ?? 0) * TILE, by: ay + (e.dy ?? 0) * TILE, toB: true, waitUntil: 0 });
        break;
      }
      case 'laser': {
        const top = e.to! * TILE;
        const bottom = (e.y + 1) * TILE;
        const beam = this.add.rectangle(x, (top + bottom) / 2, 8, bottom - top, 0xff3a4a).setDepth(DEPTH.fx - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        const core = this.add.rectangle(x, (top + bottom) / 2, 2, bottom - top, 0xffffff).setDepth(DEPTH.fx - 1).setAlpha(0);
        // the emitters, top and bottom
        this.add.rectangle(x, top + 2, 10, 4, 0x5a3a9a).setStrokeStyle(1, 0x120c18).setDepth(DEPTH.tiles + 1);
        this.add.rectangle(x, bottom - 2, 10, 4, 0x5a3a9a).setStrokeStyle(1, 0x120c18).setDepth(DEPTH.tiles + 1);
        this.lasers.push({ x, top, bottom, phase: e.phase ?? 0, beam, core });
        break;
      }
      case 'barrier': {
        const top = e.to! * TILE;
        const bottom = (e.y + 1) * TILE;
        const glow = this.add.rectangle(x, (top + bottom) / 2, 12, bottom - top, 0x4ad8ff).setDepth(DEPTH.fx - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35);
        const core = this.add.rectangle(x, (top + bottom) / 2, 2, bottom - top, 0xd8f8ff).setDepth(DEPTH.fx - 1).setAlpha(0.8);
        this.tweens.add({ targets: glow, alpha: 0.15, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: core, alpha: 0.4, duration: 90, yoyo: true, repeat: -1 });
        this.add.rectangle(x, bottom - 2, 14, 4, 0x3a6a9a).setStrokeStyle(1, 0x0c1218).setDepth(DEPTH.tiles + 1);
        const wall = this.add.zone(x, (top + bottom) / 2, TILE, bottom - top);
        this.physics.add.existing(wall, true);
        this.barriers.push(wall);
        break;
      }
      case 'pylon':
        this.pylonSpots.push({ x, y });
        break;
      case 'ghost':
        this.addEnemy(new GhostSamurai(this.foeHost, x, y));
        break;
      case 'ninja':
        this.addEnemy(new Ninja(this.foeHost, x, y));
        break;
      case 'lantern':
        this.addEnemy(new LanternGhost(this.foeHost, x, y, e.range));
        break;
      case 'penguin':
        this.addEnemy(new Penguin(this.foeHost, x, y));
        break;
      case 'frostling':
        this.addEnemy(new Frostling(this.foeHost, x, y));
        break;
      case 'avalanche':
        this.avalanches.push({ x, y, end: x + e.dx! * TILE, state: 'quiet', until: 0, front: 0, sprite: null, body: null });
        break;
      case 'climb':
        break;
      case 'rift':
        for (let ry = y; ry > e.to! * TILE; ry -= 64) this.add.sprite(e.x * TILE, ry, 'rift').setOrigin(0.5, 1).setDepth(DEPTH.decorBack - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.85).play('rift-move');
        this.add.image(e.x * TILE, y - 60, 'glow-pink').setBlendMode(Phaser.BlendModes.ADD).setTint(0xa070ff).setScale(2.2, 3).setDepth(DEPTH.decorBack - 2);
        break;
      case 'brazier':
        // the four in the throne room are cold until he puts everything else out
        if (e.text === 'throne') this.throneLamps.push({ x, y }); else this.dark.add(x, y);
        break;
      case 'shade':
        this.addEnemy(new Shade(this.foeHost, x, y, e.range));
        break;
      case 'river':
        this.ride = new NagaRide(this, this.foeHost, x, y, e.dx!);
        break;
      case 'decor': {
        this.add.image(x, y, e.text!).setOrigin(0.5, 1).setDepth(DEPTH.decorBack - 2);
        if (e.text === 'lamp') this.add.image(x, y - 38, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decorBack - 1);
        if (e.text === 'cottage') {
          this.add.image(x + 22, y - 15, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decorBack - 1).setScale(0.8);
          // someone is home
          this.add.particles(x + 23, y - 82, 'dot-dust', {
            speedY: { min: -14, max: -8 }, speedX: { min: 2, max: 9 }, lifespan: 3800, frequency: 420,
            scale: { start: 0.8, end: 2.6 }, alpha: { start: 0.4, end: 0 }, tint: 0xb8c4e0,
          }).setDepth(DEPTH.decorBack - 3);
        }
        break;
      }
      case 'fish':
        this.addEnemy(new Barracuda(this.foeHost, x, y, e.range));
        break;
      case 'jelly':
        this.addEnemy(new Jellyfish(this.foeHost, x, y, e.range));
        break;
      case 'palm':
        // leaning about in the wind
        this.tweens.add({ targets: this.add.image(x, y, 'palm').setOrigin(0.5, 1).setDepth(DEPTH.decorBack - 2).setAngle(-2), angle: 2.5, duration: 1500 + ((x * 7) % 600), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        break;
      case 'crumble':
        for (let i = 0; i < (e.w ?? 1); i++) {
          const cx = (e.x + i) * TILE + 8;
          const s = this.crumbleGroup.create(cx, e.y * TILE, th.crumble ?? 'crumble', 0) as Phaser.Physics.Arcade.Image;
          s.setOrigin(0.5, 0).setDepth(DEPTH.tiles + 1);
          const b = s.body as Phaser.Physics.Arcade.StaticBody;
          b.setSize(TILE, 6).setOffset(0, 0);
          b.checkCollision.down = b.checkCollision.left = b.checkCollision.right = false;
          s.refreshBody();
          b.setSize(TILE, 6);
          b.position.set(cx - 8, e.y * TILE);
          this.crumbles.push({ sprite: s, x: cx, y: e.y * TILE, state: 'solid', until: 0 });
        }
        break;
      case 'drum': {
        const s = this.add.sprite(x, y, 'drum', 0).setOrigin(0.5, 1).setDepth(DEPTH.decorBack + 1);
        this.drums.push({ sprite: s, x, top: y - 14, apex: e.to! * TILE, until: 0 });
        break;
      }
      case 'wind': {
        const x0 = e.x * TILE;
        const x1 = (e.x + (e.w ?? 1)) * TILE;
        const top = e.to! * TILE;
        const bottom = (e.y + 1) * TILE;
        const dir = (e.dx ?? 1) >= 0 ? 1 : -1;
        const em = this.add.particles(dir > 0 ? x0 : x1, top, 'dot-petal', {
          y: { min: 0, max: bottom - top },
          speedX: { min: dir * 220, max: dir * 380 },
          speedY: { min: -15, max: 25 },
          lifespan: ((x1 - x0) / 260) * 1000,
          frequency: 200,
          scale: { min: 1.4, max: 2.6 },
          alpha: { start: 1, end: 0.3 },
          emitting: false,
        }).setDepth(DEPTH.fx);
        this.winds.push({ x0, x1, top, bottom, dir, phase: e.phase ?? 0, em, state: 'calm' });
        break;
      }
      case 'water': {
        const high = e.to! * TILE;
        const area: WaterArea = { x0: e.x * TILE, x1: (e.x + (e.w ?? 1)) * TILE, high, low: high + (e.dy ?? 0) * TILE, bottom: (e.y + 1) * TILE, phase: e.phase ?? 0 };
        this.addWater(area);
        break;
      }
      case 'tree':
        this.add.image(x, y, `sakura-${(e.variant ?? 0) % 3}`).setOrigin(0.5, 1).setDepth(DEPTH.decorBack - 2);
        break;
      case 'torii':
        this.add.image(x, y, 'torii').setOrigin(0.5, 1).setDepth(DEPTH.decorBack - 1);
        break;
    }
  }

  private addEnemy(e: Enemy): void {
    this.enemies.add(e);
    e.entityId ??= this.spawning;
    const tint = this.themeAt(e.x).enemyTint[e.cfg.texture];
    if (tint !== undefined) e.setBaseTint(tint);
    this.mates?.coop?.add(e);
  }

  private buildColliders(): void {
    this.physics.add.collider(this.player, this.layer);
    this.physics.add.collider(this.enemies, this.layer, undefined, (o, t) => {
      const e = o as Enemy;
      if (e.passesPlanks && (t as Phaser.Tilemaps.Tile).index % TILE_COUNT === TILE_IDS.plank) return false;
      return !e.flying || e instanceof Spider || e instanceof Barracuda || e instanceof Jellyfish;
    });
    for (const g of this.gates) {
      this.physics.add.collider(this.player, g.sprite, () => this.tryOpenGate(g));
      this.physics.add.collider(this.enemies, g.sprite);
      this.physics.add.collider(this.balls, g.sprite);
      if (g.wall) {
        this.physics.add.collider(this.player, g.wall, () => this.tryOpenGate(g));
        this.physics.add.collider(this.balls, g.wall);
      }
    }
    for (const w of this.barriers) {
      this.physics.add.collider(this.player, w, () => this.barrierToast());
      this.physics.add.collider(this.balls, w);
    }
    this.physics.add.collider(this.balls, this.layer);
    // floating platforms: stand on top, jump up through them from below
    this.physics.add.collider(this.player, this.moverGroup, undefined, (_p, m) => {
      const pb = this.player.body;
      const mb = (m as Phaser.Physics.Arcade.Image).body as Phaser.Physics.Arcade.Body;
      return pb.velocity.y >= mb.velocity.y - 1 && pb.prev.y + pb.height <= mb.prev.y + 6;
    });
    this.physics.add.collider(this.balls, this.moverGroup);
    // crumbling slabs: one-way like planks
    this.physics.add.collider(this.player, this.crumbleGroup, undefined, () => this.player.body.velocity.y >= 0);
    this.physics.add.overlap(this.balls, this.enemies, (a, b) => {
      const e = (a instanceof Enemy ? a : b) as Enemy;
      const ball = (a instanceof Enemy ? b : a) as Phaser.Physics.Arcade.Image;
      this.ballHit(ball, e);
    });
    this.physics.add.collider(this.projectiles, this.layer, (proj) => this.killProjectile(proj as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.player, this.pickups, (_p, item) => this.collect(item as Pickup));
    this.physics.add.overlap(this.player, this.enemies, (a, b) => {
      const en = a instanceof Enemy ? a : b instanceof Enemy ? b : null;
      if (en) this.touchEnemy(en);
    });
    // Phaser can hand these two over in either order, so work out which is which
    this.physics.add.overlap(this.projectiles, this.enemies, (a, b) => {
      const en = a instanceof Enemy ? a : b instanceof Enemy ? b : null;
      if (!en) return;
      this.projectileHit((en === a ? b : a) as Phaser.Physics.Arcade.Image, en);
    });
    this.physics.add.overlap(this.player, this.hazards, (_p, h) => {
      const hz = h as Phaser.Physics.Arcade.Image;
      const hb = hz.body as Phaser.Physics.Arcade.Body;
      // shockwaves must be jumped and falling things dodged; thrown ones can be blocked
      const unblockable = hz.texture.key === 'shockwave' || (hb.velocity.y > 0 && Math.abs(hb.velocity.y) > Math.abs(hb.velocity.x) * 1.5);
      if (this.player.hurt(1, hz.x, unblockable)) this.onPlayerHurt();
      if (hz.getData('fragile')) this.shatter(hz);
    });
    this.physics.add.collider(this.hazards, this.layer, (h) => {
      const hz = h as Phaser.Physics.Arcade.Image;
      if (hz.getData('fragile')) this.shatter(hz);
    });
  }

  // ===================================================================== GameWorld
  hitEnemies(area: Phaser.Geom.Rectangle, damage: number, knockback: number, dir: number, source: HitSource, tag: string): HitResult {
    const r = { hits: 0, kills: 0 };
    const tmp = new Phaser.Geom.Rectangle();
    for (const o of this.enemies.getChildren()) {
      const e = o as Enemy;
      if (e.dead || !e.body || this.untouchable(e)) continue;
      tmp.setTo(e.body.x, e.body.y, e.body.width, e.body.height);
      if (!Phaser.Geom.Intersects.RectangleToRectangle(area, tmp)) continue;
      if (this.strike(e, damage, dir, knockback, tag)) {
        r.hits++;
        if (e.dead) r.kills++;
      }
    }
    void source;
    // smash icicles and boulders too
    for (const h of this.hazards.getChildren()) {
      const hz = h as Phaser.Physics.Arcade.Image;
      if (hz.getData('fragile') && Phaser.Geom.Intersects.RectangleToRectangle(area, hz.getBounds())) this.shatter(hz);
    }
    return r;
  }

  hitEnemiesInRadius(x: number, y: number, radius: number, damage: number, knockback: number, source: HitSource, tag: string, groundOnly = false): HitResult {
    const r = { hits: 0, kills: 0 };
    for (const o of this.enemies.getChildren()) {
      const e = o as Enemy;
      if (e.dead || !e.body) continue;
      if (groundOnly && e.flying) continue;
      const ex = e.body.center.x;
      const ey = e.body.center.y;
      const d = Math.hypot(ex - x, (ey - y) * (groundOnly ? 2 : 1));
      if (d > radius + Math.max(e.body.width, e.body.height) / 2) continue;
      if (this.strike(e, damage, ex >= x ? 1 : -1, knockback, tag)) {
        r.hits++;
        if (e.dead) r.kills++;
      }
    }
    void source;
    return r;
  }

  /**
   * The nearest living enemy in front (dir) within `range` pixels and within
   * `cone` radians of straight ahead. Used for aim assist and homing magic.
   */
  private findTarget(x: number, y: number, dir: number, range: number, cone: number, skip?: Enemy | Set<Enemy>): Enemy | null {
    let best: Enemy | null = null;
    let bestD = Infinity;
    for (const o of this.enemies.getChildren()) {
      const e = o as Enemy;
      if (e.dead || !e.body || !e.visible || this.untouchable(e) || (skip instanceof Set ? skip.has(e) : e === skip)) continue;
      if (e instanceof Boss && (!e.awake || e.shielded)) continue;
      const tx = e.body.center.x - x;
      const ty = e.body.center.y - y;
      if (tx * dir <= 0) continue;
      const d = Math.hypot(tx, ty);
      if (d > range || Math.abs(Math.atan2(ty, Math.abs(tx))) > cone) continue;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  spawnArrow(x: number, y: number, vx: number, vy: number, damage: number, aim = false, pierce = false): void {
    if (aim) {
      // aim assist: turn the shot towards an enemy roughly ahead, leading a moving one
      const dir = vx >= 0 ? 1 : -1;
      const speed = Math.hypot(vx, vy);
      const t = this.findTarget(x, y, dir, 340, 0.75);
      if (t) {
        const lead = Math.hypot(t.body.center.x - x, t.body.center.y - y) / speed;
        const tx = t.body.center.x + t.body.velocity.x * lead - x;
        const ty = t.body.center.y + t.body.velocity.y * lead - y;
        const ang = Phaser.Math.Clamp(Math.atan2(ty, Math.abs(tx)), -0.85, 0.85);
        vx = Math.cos(ang) * speed * dir;
        vy = Math.sin(ang) * speed;
      }
    }
    const a = this.projectiles.create(x, y, 'arrow') as Phaser.Physics.Arcade.Image;
    a.setDepth(DEPTH.projectiles);
    a.setVelocity(vx, vy);
    a.setRotation(Math.atan2(vy, vx));
    this.mates?.shot('arrow', x, y, vx, vy);
    a.setData({ damage, kind: 'arrow', pierce, born: this.time.now, life: 1100, tag: `arr${this.time.now}${Math.random()}` });
    (a.body as Phaser.Physics.Arcade.Body).setSize(10, 4);
  }

  spawnBolt(x: number, y: number, dir: number, damage: number, range: number): void {
    const b = this.projectiles.create(x, y, 'bolt') as Phaser.Physics.Arcade.Sprite;
    b.play('bolt');
    this.mates?.shot('bolt', x, y, dir * 280, 0);
    b.setDepth(DEPTH.projectiles);
    b.setVelocityX(dir * 280);
    // homing magic: lock on to the nearest enemy ahead (wide cone, so bats
    // above or below count) and curve towards it
    const target = this.findTarget(x, y, dir, range + 40, 1.25);
    b.setData({ damage, kind: 'bolt', born: this.time.now, life: (range / 280) * 1000 + 500, pierce: true, tag: `bolt${this.time.now}${Math.random()}`, target, dir });
    (b.body as Phaser.Physics.Arcade.Body).setCircle(6, 2, 2);
    const glow = this.add.image(x, y, 'glow-pink').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.projectiles - 1).setScale(0.6);
    b.setData('glow', glow);
  }

  spawnBall(x: number, y: number, dir: number, damage: number, speed: number, blaze = false): void {
    const g = this.physics.world.gravity.y;
    let vx = dir * speed;
    let vy = -150;
    // aim assist: a low drive along the ground, or a lob up to a bat
    const t = this.findTarget(x, y, dir, 320, 1.1);
    if (t) {
      const tx = t.body.center.x - x;
      const ty = t.body.center.y - y;
      const time = Math.max(0.15, Math.abs(tx) / speed);
      vy = Phaser.Math.Clamp((ty - 0.5 * g * time * time) / time, -560, 60);
    }
    const now = this.time.now;
    this.mates?.shot('football', x, y, vx, vy);
    const b = this.balls.create(x, y, 'football') as Phaser.Physics.Arcade.Image;
    b.setDepth(DEPTH.projectiles);
    const body = b.body as Phaser.Physics.Arcade.Body;
    body.setCircle(5, 1, 1).setBounce(0.6, 0.6).setVelocity(vx, vy);
    b.setData({ damage, born: now, life: 2400, hits: 0, tag: `ball${now}${Math.random()}` });
    if (blaze) {
      b.setScale(1.3).setTint(0xffc070);
      b.setData('glow', this.add.image(x, y, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.projectiles - 1).setScale(0.7));
    }
    this.tweens.add({ targets: b, angle: 360 * dir, duration: 500, repeat: -1 });
  }

  spawnWave(x: number, y: number, dir: number, damage: number, by: HeroId): void {
    const light = by === 'brooklyn';
    this.mates?.shot(light ? 'light' : 'aftershock', x, y, dir * (light ? 360 : 230), 0);
    const w = this.projectiles.create(x, y, light ? 'slash' : 'shockwave') as Phaser.Physics.Arcade.Sprite;
    w.play({ key: light ? 'slash' : 'shockwave', repeat: -1 });
    w.setDepth(DEPTH.fx).setFlipX(dir < 0).setBlendMode(light ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    if (light) w.setTint(0xffe9a0).setScale(1.1);
    w.setVelocityX(dir * (light ? 360 : 230));
    w.setData({ damage, kind: 'wave', by, pierce: true, born: this.time.now, life: light ? 850 : 620, tag: `wave${this.time.now}${dir}` });
    (w.body as Phaser.Physics.Arcade.Body).setSize(light ? 18 : 24, light ? 26 : 12);
  }

  spawnHatTrick(x: number, y: number, dir: number, damage: number, shots = 3): void {
    const chosen = new Set<Enemy>();
    for (let i = 0; i < shots; i++) {
      const t = this.findTarget(x, y, dir, 380, 1.3, chosen);
      if (t) chosen.add(t);
    }
    const targets = [...chosen];
    for (let i = 0; i < shots; i++) {
      const now = this.time.now;
      const ang = (i - (shots - 1) / 2) * 0.22;
      this.mates?.shot('football', x, y - i * 2, Math.cos(ang) * dir * 330, Math.sin(ang) * 330);
      const b = this.balls.create(x, y - i * 2, 'football') as Phaser.Physics.Arcade.Image;
      b.setDepth(DEPTH.projectiles).setScale(1.3);
      const body = b.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false).setCircle(5, 1, 1).setVelocity(Math.cos(ang) * dir * 330, Math.sin(ang) * 330);
      const glow = this.add.image(x, y, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.projectiles - 1).setScale(0.6);
      b.setData({ damage, born: now, life: 2000, hits: 0, power: true, target: targets[i] ?? null, dir, glow, tag: `hat${now}${i}${Math.random()}` });
      this.tweens.add({ targets: b, angle: 360 * dir, duration: 300, repeat: -1 });
    }
  }

  private ballHit(ball: Phaser.Physics.Arcade.Image, e: Enemy): void {
    if (!ball.active || e.dead) return;
    const body = ball.body as Phaser.Physics.Arcade.Body;
    const hits = ball.getData('hits') as number;
    const power = !!ball.getData('power');
    const dir = body.velocity.x >= 0 ? 1 : -1;
    // the rebound hit is a lighter touch than the strike
    const dmg = hits === 0 ? ball.getData('damage') : 1;
    if (!this.strike(e, dmg, dir, power ? 200 : 130, `${ball.getData('tag')}-${hits}`, 'mimi')) return;
    if (e.dead) this.goal(e);
    // one rebound at most, and none off a boss
    if (power || hits >= 1 || e instanceof Boss) {
      this.fx('spark', ball.x, ball.y);
      this.killBall(ball);
      return;
    }
    // it bounces back off them, ready for another go
    ball.setData('hits', hits + 1);
    body.setVelocity(-body.velocity.x * 0.5, -230);
  }

  private killBall(ball: Phaser.Physics.Arcade.Image): void {
    (ball.getData('glow') as Phaser.GameObjects.Image | undefined)?.destroy();
    ball.destroy();
  }

  /** Mimi scores: a GOAL! pops up and the crowd goes wild. */
  private goal(e: Enemy): void {
    this.score += 50;
    this.sfx('goal');
    const t = text(this, e.x, e.y - 30, e instanceof Boss ? 'WHAT A GOAL!' : 'GOAL!', { font: 'gold', align: 'center', depth: DEPTH.fx + 6, scale: 2 });
    this.tweens.add({ targets: t, y: t.y - 26, alpha: 0, delay: 350, duration: 800, onComplete: () => t.destroy() });
  }

  private updateBalls(dtMs: number): void {
    const now = this.time.now;
    for (const o of [...this.balls.getChildren()]) {
      const b = o as Phaser.Physics.Arcade.Image;
      if (!b.active) continue;
      if (now - b.getData('born') > b.getData('life')) {
        this.fx('dust', b.x, b.y);
        this.killBall(b);
        continue;
      }
      const glow = b.getData('glow') as Phaser.GameObjects.Image | undefined;
      if (glow) glow.setPosition(b.x, b.y);
      if (b.getData('power')) {
        let t = b.getData('target') as Enemy | null;
        if (t && (t.dead || !t.active)) {
          t = this.findTarget(b.x, b.y, b.getData('dir'), 260, 1.4);
          b.setData('target', t);
        }
        if (!t) continue;
        const body = b.body as Phaser.Physics.Arcade.Body;
        const want = Math.atan2(t.body.center.y - b.y, t.body.center.x - b.x);
        const cur = Math.atan2(body.velocity.y, body.velocity.x);
        const turn = 10 * (dtMs / 1000);
        const next = cur + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - cur), -turn, turn);
        body.setVelocity(Math.cos(next) * 330, Math.sin(next) * 330);
      }
    }
  }

  /** Steer homing bolts towards their target, picking a new one if it dies. */
  private steerBolt(b: Phaser.Physics.Arcade.Image, dtMs: number): void {
    let t = b.getData('target') as Enemy | null;
    if (t && (t.dead || !t.active)) {
      t = this.findTarget(b.x, b.y, Math.sign((b.body as Phaser.Physics.Arcade.Body).velocity.x) || b.getData('dir'), 220, 1.4, t);
      b.setData('target', t);
    }
    if (!t) return;
    const body = b.body as Phaser.Physics.Arcade.Body;
    const want = Math.atan2(t.body.center.y - b.y, t.body.center.x - b.x);
    const cur = Math.atan2(body.velocity.y, body.velocity.x);
    const turn = 9 * (dtMs / 1000); // radians per second
    const next = cur + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - cur), -turn, turn);
    body.setVelocity(Math.cos(next) * 280, Math.sin(next) * 280);
  }

  fx(kind: Parameters<GameWorld['fx']>[0], x: number, y: number, flip = false): void {
    switch (kind) {
      case 'spark':
        this.add.sprite(x, y, 'spark').setDepth(DEPTH.fx).play('spark').once('animationcomplete', (_: unknown, __: unknown, s: Phaser.GameObjects.Sprite) => s.destroy());
        break;
      case 'slash':
        this.add.sprite(x, y, 'slash').setDepth(DEPTH.fx).setFlipX(flip).play('slash').once('animationcomplete', (_: unknown, __: unknown, s: Phaser.GameObjects.Sprite) => s.destroy());
        break;
      case 'shockwave': {
        const s = this.add.sprite(x, y, 'shockwave').setOrigin(0.5, 1).setDepth(DEPTH.fx).setFlipX(flip).play('shockwave');
        this.tweens.add({ targets: s, x: x + (flip ? -40 : 40), alpha: 0, duration: 300, onComplete: () => s.destroy() });
        break;
      }
      case 'ring-lotus':
      case 'ring-frost':
        this.add.sprite(x, y, kind).setDepth(DEPTH.fx).play(kind).once('animationcomplete', (_: unknown, __: unknown, s: Phaser.GameObjects.Sprite) => s.destroy());
        break;
      case 'step':
        this.burst('dot-dust', x, y - 1, 2, 24, 260, -90);
        break;
      case 'dust':
        this.burst('dot-dust', x, y - 2, 5, 40, 300, -30);
        break;
      case 'puff': {
        // a little cloud ring under the feet for the double jump
        const em = this.add.particles(x, y - 2, 'dot-white', {
          speed: { min: 40, max: 90 }, angle: { min: 0, max: 360 }, lifespan: 300, scale: { start: 1.4, end: 0 },
          alpha: { start: 0.9, end: 0 }, emitting: false,
        }).setDepth(DEPTH.fx);
        em.explode(12);
        this.time.delayedCall(350, () => em.destroy());
        break;
      }
      case 'snowburst':
        this.burst('dot-ice', x, y, 12, 120, 500, -60);
        this.burst('dot-white', x, y, 8, 90, 400, -40);
        break;
      case 'soul':
        this.burst('dot-soul', x, y, 14, 130, 520, 60);
        break;
      case 'plasma':
        this.burst('dot-green', x, y, 12, 120, 500, -60);
        this.burst('dot-white', x, y, 8, 90, 400, -40);
        break;
      case 'heal':
        this.burst('dot-pink', x, y, 14, 60, 700, -80);
        break;
      case 'petals':
        this.burst('dot-petal', x, y, 14, 120, 700, -200);
        this.burst('dot-petal-dark', x, y, 8, 90, 600, -180);
        break;
      case 'splash':
        this.burst('dot-ice', x, y, 14, 110, 500, -220);
        this.burst('dot-white', x, y, 6, 80, 400, -180);
        break;
      case 'inhale': {
        const s = this.add.image(x, y, 'dot-ice').setDepth(DEPTH.fx).setAlpha(0.8);
        const to = this.boss ?? this.player;
        this.tweens.add({ targets: s, x: to.x + (flip ? 24 : -24), y: to.y - 62, alpha: 0.2, scaleX: 3, duration: 330, ease: 'Quad.easeIn', onComplete: () => s.destroy() });
        break;
      }
      case 'frost': {
        const dir = flip ? -1 : 1;
        const s = this.add.image(x, y - 24, Math.random() < 0.5 ? 'dot-ice' : 'dot-white').setDepth(DEPTH.fx).setScale(1.5);
        this.tweens.add({ targets: s, x: x + dir * Phaser.Math.Between(150, 215), duration: 420, ease: 'Quad.easeOut' });
        this.tweens.add({ targets: s, y: y + Phaser.Math.Between(-12, 28), scale: 5, alpha: 0, duration: 440, onComplete: () => s.destroy() });
        break;
      }
      case 'bubbles':
        this.burst('dot-ice', x, y, 4, 24, 700, -70);
        break;
      case 'smoke': {
        const em = this.add.particles(x, y, 'dot-dust', {
          speed: { min: 20, max: 70 }, angle: { min: 0, max: 360 }, lifespan: 500, scale: { start: 2.2, end: 0.4 },
          alpha: { start: 0.9, end: 0 }, tint: 0x6a6478, emitting: false,
        }).setDepth(DEPTH.fx);
        em.explode(16);
        this.time.delayedCall(550, () => em.destroy());
        break;
      }
    }
  }

  fxAt(kind: 'smoke' | 'petals', x: number, y: number): void {
    this.fx(kind, x, y);
  }

  spawnEnemyShot(x: number, y: number, vx: number, vy: number, texture: string, lob = false): void {
    const s = this.hazards.create(x, y, texture) as Phaser.Physics.Arcade.Image;
    s.setDepth(DEPTH.projectiles).setData({ fragile: true, born: this.time.now, life: 3500 });
    const b = s.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(lob).setCircle(5, s.width / 2 - 5, s.height / 2 - 5).setVelocity(vx, vy);
    if (texture === 'shuriken') this.tweens.add({ targets: s, angle: 360 * Math.sign(vx || 1), duration: 300, repeat: -1 });
  }

  private burst(tex: string, x: number, y: number, n: number, speed: number, life: number, gravityLift: number): void {
    const em = this.add.particles(x, y, tex, {
      speed: { min: speed * 0.3, max: speed },
      angle: { min: 200, max: 340 },
      lifespan: life,
      gravityY: 300 + gravityLift,
      alpha: { start: 1, end: 0 },
      emitting: false,
    }).setDepth(DEPTH.fx);
    em.explode(n);
    this.time.delayedCall(life + 50, () => em.destroy());
  }

  shake(intensity: number, ms: number): void {
    this.cameras.main.shake(ms, intensity);
  }

  kick(dir: number, pixels: number): void {
    this.jolt = dir * pixels;
  }

  hitStop(ms: number): void {
    if (this.hitStopUntil > this.time.now) return;
    this.hitStopUntil = this.time.now + ms;
    this.physics.world.pause();
    this.anims.pauseAll();
    this.time.delayedCall(ms, () => {
      // the six-hero strike is holding the world still: leave it alone
      if (this.time.now < this.strikeUntil) return void this.anims.resumeAll();
      this.physics.world.resume();
      this.anims.resumeAll();
    });
  }

  sfx(name: SfxName): void {
    if (this.quiet) return;
    audio.sfx(name);
  }

  heal(amount: number): void {
    const p = this.player;
    p.health = Math.min(p.maxHealth, p.health + amount);
    this.fx('heal', p.x, p.y - 20);
  }

  climbAt(x: number, y: number): { top: number; out: -1 | 1 } | null {
    for (const e of this.level.entities) {
      if (e.type !== 'climb') continue;
      const right = e.x + (e.w ?? 1);
      if (x < e.x * TILE || x >= right * TILE || y > (e.y + 1) * TILE || y < (e.to! - 4) * TILE) continue;
      const row = (e.to! + 0.5) * TILE;
      return { top: (e.to! + 1) * TILE, out: SOLID.has(this.cellAt((right + 0.5) * TILE, row)) ? -1 : 1 };
    }
    return null;
  }

  cellAt(x: number, y: number): string {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    const L = this.level;
    if (ty < 0) return '.';
    if (tx < 0 || tx >= L.width || ty >= L.height) return '#';
    return L.grid[ty][tx];
  }

  // ===================================================================== EnemyHost / BossHost
  hurtPlayer(amount: number, fromX: number, unblockable = false): void {
    if (this.player.hurt(amount, fromX, unblockable)) this.onPlayerHurt();
  }

  onEnemyKilled(e: Enemy): void {
    const co = this.mates?.coop;
    // with friends it is whoever landed the last blow who counts it
    const own = !co || co.landedLast(e);
    if (own) this.kills++;
    this.score += e.cfg.score;
    if (e.entityId !== undefined && (co || !(e instanceof Boss))) this.taken.add(e.entityId);
    if (e.entityId !== undefined) co?.took(e.entityId);
    if (e instanceof Boss) {
      this.slowMotion(0.3, 1100);
      this.cameras.main.flash(300, 255, 255, 255);
      this.player.invulnUntil = this.time.now + 4000;
      this.time.delayedCall(1600, () => this.bossDefeated());
      return;
    }
    if (own) this.bark('kill');
    // a friend's game ran it, so the blow could not know it was the last one
    if (own && co?.echo) {
      this.mates!.act({ k: 'gauge', n: GAUGE_GAIN.kill - GAUGE_GAIN.hit });
      this.fillUp(GAUGE_GAIN.kill - GAUGE_GAIN.hit);
    }
    // enemies sometimes drop a heart (skeletons more often), otherwise a coin;
    // the more hurt you are, the more likely a heart
    const hurt = 1 - this.player.health / this.player.maxHealth;
    const heartChance = (e instanceof Skeleton ? 0.45 : 0.2) + hurt * 0.25;
    if (this.player.health < this.player.maxHealth && Math.random() < heartChance) this.dropHeart(e.x, e.y - 14);
    else if (Math.random() < 0.4) this.dropCoin(e.x, e.y - 10);
  }

  spawnBossBolt(x: number, y: number, vx: number, vy: number, tint?: number): void {
    const s = this.hazards.create(x, y, this.theme.boss.projectile) as Phaser.Physics.Arcade.Image;
    s.setDepth(DEPTH.projectiles).setScale(0.7).setData({ fragile: true, born: this.time.now, life: 4000 });
    if (tint !== undefined) s.setTint(tint).setScale(0.9);
    const b = s.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false).setCircle(7, 3, 3).setVelocity(vx, vy);
    if (this.theme.boss.projectile === 'shuriken') {
      s.setScale(1);
      this.tweens.add({ targets: s, angle: 360 * Math.sign(vx || 1), duration: 280, repeat: -1 });
    }
  }

  addMinion(e: Enemy): void {
    this.addEnemy(e);
  }

  /** The same helper a boss has just called up on a friend's screen. */
  makeMinion(what: Minion, x: number, y: number): Enemy {
    switch (what) {
      case 'pylon': return new Pylon(this.foeHost, x, y);
      case 'skeleton': return new Skeleton(this.foeHost, x, y);
      case 'oni': return new Decoy(this.foeHost, x, y, (d) => this.boss instanceof Oni && this.boss.decoyStruck(d));
      case 'fish': return new Barracuda(this.foeHost, x, y, 10);
      case 'shade': return new Shade(this.foeHost, x, y);
    }
  }

  /** Where a wall of fire is about to come from, and the hole in it. */
  wallWarning(x: number, gap: number, n: number): void {
    const { floor } = this.arena;
    const warn = Array.from({ length: n }, (_, i) => i).filter((i) => i < gap || i > gap + 2).map((i) => this.add.image(x, floor - 12 - i * 27, 'dot-white').setTint(0xff6080).setScale(3).setDepth(DEPTH.fx));
    this.tweens.add({ targets: warn, alpha: 0.2, yoyo: true, repeat: 3, duration: 100, onComplete: () => warn.forEach((w) => w.destroy()) });
  }

  /** One of the throne room's lamps. */
  lightLamp(i: number): void {
    this.night?.lightUp(i);
  }

  // ===================================================================== the river, with friends
  get riding(): boolean {
    return !!this.ride?.riding;
  }

  /** The ride that is on now, for anybody who has missed it. */
  get rideCall(): { at: number; n: number } | null {
    return this.ride?.called ?? null;
  }

  rideSeat(id: string): { x: number; y: number } | null {
    return this.ride?.seatOf(id) ?? null;
  }

  canRide(at: number, n: number): boolean {
    return !!this.ride && !this.bossActive && !this.levelDone && this.ride.canJoin(this.player.x, at, n);
  }

  joinRide(at: number, n: number): void {
    this.ride!.join(at, n);
  }

  /** Everybody going down the river, in the order they sat down; null when playing alone or racing. */
  rideCrew(): Crew[] | null {
    if (!this.mates?.coop) return null;
    const { party } = this.mates;
    return party.everyone.filter((f) => f.way !== 'gone' && f.status.phase !== 'done').map((f) => {
      const at = f.id === party.me ? null : party.tracks.get(f.id)?.at(Date.now());
      return { id: f.id, n: f.n, me: f.id === party.me, hero: f.id === party.me ? this.heroId : at?.hero ?? f.hero, at: at && at.riding ? { x: at.x, y: at.y, dead: at.dead || at.down } : null };
    });
  }

  rideTime(): number {
    return this.worldNow;
  }

  callRide(at: number, n: number): void {
    this.mates?.act({ k: 'ride', at, n });
  }

  /** Beaten or lit, on every screen. */
  settleFoe(id: number): void {
    this.taken.add(id);
    this.mates?.coop?.took(id);
  }

  giveFoe(id: number, who: string): void {
    this.mates?.coop?.give(id, who);
  }

  removeMinion(e: Enemy): void {
    this.enemies.remove(e);
  }

  heroLight(): number {
    return (this.night ?? this.dark).light;
  }

  lampAt(x: number, y: number): boolean {
    // everywhere outside the Long Dark counts as lit: shades stay home
    if (this.night) return this.night.lampAt(x, y);
    return !this.themeAt(x).gloom || this.dark.lampAt(x, y);
  }

  shades(): Shade[] {
    return this.enemies.getChildren().filter((e): e is Shade => e instanceof Shade);
  }

  setNight(n: LongDark | null): void {
    this.night = n;
  }

  setMorning(on: boolean): void {
    if (on === !!this.morning) return;
    if (!on) {
      const old = this.morning!;
      this.morning = null;
      this.tweens.add({ targets: old, alpha: 0, duration: 500, onComplete: () => old.destroy() });
      return;
    }
    const d = this.bg.dungeon as Phaser.GameObjects.TileSprite;
    this.morning = this.add.tileSprite(d.x, d.y, VIEW_W, VIEW_H, 'bg-morning').setOrigin(0).setScrollFactor(0).setDepth(d.depth + 0.5).setAlpha(0);
    this.morning.tilePositionX = d.tilePositionX;
    this.tweens.add({ targets: this.morning, alpha: 1, duration: 1300 });
    this.cameras.main.flash(700, 255, 236, 180);
  }

  fillTeam(): void {
    this.fillUp(GAUGE_MAX);
  }

  addScore(n: number): void {
    this.score += n;
  }

  say(who: HeroId, line: string): void {
    this.events.emit('say', { who, text: line });
  }

  /** The story needs somebody in particular for a minute. It is not a swap: a solo run stays solo. */
  playAs(id: HeroId): void {
    if (this.heroId === id) return;
    this.heroId = id;
    this.player.become(id);
    this.events.emit('tagged');
  }

  strikeFrom(e: Enemy, damage: number, tag: string): void {
    this.strike(e, damage, 1, 0, tag, 'sofia');
  }

  followHero(): void {
    // the boss's entrance has the camera
    if (this.introUntil || this.bossAwaited) return;
    this.cameras.main.panEffect.reset();
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12, 0, CAMERA_RISE);
  }

  toast(msg: string, now = false): void {
    this.events.emit(now ? 'toast-now' : 'toast', msg);
  }

  /** Lifts float the hero up, platforms glide, lasers cycle. */
  private updateMachinery(dtMs: number): void {
    const p = this.player;
    const now = this.time.now;
    const world = this.worldNow;
    const pb = p.body;
    for (const l of this.lifts) {
      l.beam.tilePositionY += dtMs * 0.06;
      if (!p.alive || pb.center.x < l.x0 || pb.center.x > l.x1) continue;
      if (pb.bottom > l.top + 8 && pb.bottom <= l.bottom + 2) {
        // rise, faster than falling would take you down; a jump still works
        if (pb.velocity.y > -190) pb.setVelocityY(Math.max(-190, pb.velocity.y - 2600 * (dtMs / 1000)));
        if (Math.random() < 0.15) this.fx('spark', pb.center.x + Phaser.Math.Between(-6, 6), pb.bottom);
      }
    }
    for (const m of this.movers) {
      const b = m.sprite.body as Phaser.Physics.Arcade.Body;
      if (this.mates?.coop) {
        // where it will be in a frame's time, so that whoever stands on it is carried there
        const s = moverAt(world + dtMs, Math.hypot(m.bx - m.ax, m.by - m.ay));
        const x = m.ax + (m.bx - m.ax) * s;
        const y = m.ay + (m.by - m.ay) * s;
        if (Math.hypot(x - m.sprite.x, y - m.sprite.y) > 40) b.reset(x, y);
        const v = 1000 / Math.max(dtMs, 1);
        b.setVelocity(Phaser.Math.Clamp((x - m.sprite.x) * v, -110, 110), Phaser.Math.Clamp((y - m.sprite.y) * v, -110, 110));
        continue;
      }
      if (now < m.waitUntil) {
        b.setVelocity(0, 0);
        continue;
      }
      const tx = m.toB ? m.bx : m.ax;
      const ty = m.toB ? m.by : m.ay;
      const dx = tx - m.sprite.x;
      const dy = ty - m.sprite.y;
      const d = Math.hypot(dx, dy);
      if (d < 1.5) {
        m.sprite.setPosition(tx, ty);
        b.setVelocity(0, 0);
        m.toB = !m.toB;
        m.waitUntil = now + 700;
        continue;
      }
      const speed = Math.min(55, (d * 1000) / Math.max(dtMs, 1));
      b.setVelocity((dx / d) * speed, (dy / d) * speed);
    }
    for (const l of this.lasers) {
      const t = (world / LASER_PERIOD + l.phase) % 1;
      if (t < LASER_WARN) {
        l.beam.setAlpha(0);
        l.core.setAlpha(0);
      } else if (t < LASER_ON) {
        // the warning: a thin flicker
        const on = Math.floor(now / 70) % 2 === 0;
        l.beam.setAlpha(0).setSize(2, l.bottom - l.top);
        l.core.setAlpha(on ? 0.7 : 0.15).setFillStyle(0xff5a6a);
      } else {
        l.beam.setAlpha(0.8).setSize(8, l.bottom - l.top);
        l.beam.setPosition(l.x, (l.top + l.bottom) / 2);
        l.core.setAlpha(1).setFillStyle(0xffffff);
        if (p.alive && pb.right > l.x - 4 && pb.left < l.x + 4 && pb.bottom > l.top && pb.top < l.bottom) this.hurtPlayer(1, l.x - p.facing * 8, true);
      }
    }
    this.updateCrumbles(now);
    this.updateDrums(now);
    this.updateWinds(world, dtMs);
    this.updateWaters(world);
    this.updateAvalanches(now, dtMs);
    this.updateCold(now);
    this.dark.update(!!this.skin.gloom && this.section !== null && !this.bossActive, now, dtMs);
    this.ride?.update(now, dtMs, this.section?.world === 'river');
    this.updateBark(now);
    if (has('magnet')) this.pullPickups(dtMs);
    this.storm?.update(this.player, this.insideT < 0.3 && !this.bossActive && !this.levelDone && !this.avalanches.some((a) => a.state === 'rumble' || a.state === 'running'), dtMs);
  }

  /** A beacon burning: it stays lit, and warms the place up. */
  private lightBeacon(x: number, y: number): void {
    this.add.sprite(x, y, 'beacon').setOrigin(0.5, 1).setDepth(DEPTH.decorBack + 1).play('beacon-spin');
    const glow = this.add.image(x, y - 32, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decorBack).setScale(1.9);
    this.tweens.add({ targets: glow, scale: 2.2, alpha: 0.8, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.particles(x, y - 36, 'dot-ember', { speedY: { min: -50, max: -20 }, speedX: { min: -14, max: 14 }, lifespan: 1300, frequency: 170, scale: { start: 0.9, end: 0 } }).setDepth(DEPTH.fx);
  }

  /** Cross the line and the mountain comes down after you. */
  private updateAvalanches(now: number, dtMs: number): void {
    const p = this.player;
    for (const a of this.avalanches) {
      if (a.state === 'quiet') {
        if (!p.alive || p.x < a.x || p.x > a.x + 260 || Math.abs(p.y - a.y) > 160) continue;
        a.state = 'rumble';
        a.until = now + AVALANCHE_WARN_MS;
        a.front = p.x - AVALANCHE_START_GAP - 90;
        this.sfx('rumble');
        this.shake(0.006, AVALANCHE_WARN_MS);
        this.toast('AVALANCHE! RUN!', true);
        audio.setHeat(1.2);
        const view = this.cameras.main.worldView;
        a.body = this.add.rectangle(0, 0, 10, 10, 0xc4d8f0).setOrigin(0).setDepth(DEPTH.decorFront);
        a.sprite = this.add.sprite(a.front, view.y, 'avalanche').setOrigin(0, 0).setDepth(DEPTH.decorFront).play('avalanche-roll');
        a.sprite.setVisible(false);
      } else if (a.state === 'rumble') {
        if (now > a.until) {
          a.state = 'running';
          a.front = Math.min(a.front, p.x - AVALANCHE_START_GAP);
          a.sprite!.setVisible(true);
        }
      } else if (a.state === 'running') {
        a.front += avalancheSpeed(p.x - a.front) * (dtMs / 1000);
        const view = this.cameras.main.worldView;
        // the picture's face leans: its leading edge is about 110 px in at the hero's height
        a.sprite!.setPosition(Math.round(a.front - 112), Math.round(view.y - 20));
        a.body!.setPosition(view.x - 60, view.y - 20).setSize(Math.max(0, a.front - 110 - view.x + 60), VIEW_H + 40);
        if (Math.random() < 0.5) this.fx('snowburst', a.front + Phaser.Math.Between(-20, 10), p.y - Phaser.Math.Between(-10, 120));
        if (Math.random() < dtMs / 260) this.shake(0.003, 200);
        if (Math.random() < dtMs / 900) this.sfx('rumble');
        for (const o of this.enemies.getChildren()) {
          const e = o as Enemy;
          if (!e.dead && e !== this.boss && e.x < a.front - 20 && e.x > a.front - 120) e.die();
        }
        if (p.alive && p.x < a.front + 4) {
          // caught: tumbled out of the front of it, bruised but moving
          if (p.hurt(1, a.front - 40, true)) this.onPlayerHurt();
          if (p.alive) {
            p.body.setVelocity(300, -300);
            a.front = p.x - AVALANCHE_RECOIL;
          }
        }
        if (!p.alive && now > a.until + 400) {
          // give the next try a clean mountain
          if (a.front > p.x + 260) this.settle(a, 'quiet');
        } else if (a.front >= a.end) {
          this.settle(a, 'spent');
          this.shake(0.016, 700);
          this.sfx('slam');
          this.toast('OUTRUN IT! NOT EVEN OUT OF BREATH. MUCH.', true);
          this.score += 500;
        }
      }
    }
  }

  private settle(a: Avalanche, to: 'quiet' | 'spent'): void {
    a.state = to;
    audio.setHeat(1);
    const { sprite, body } = a;
    a.sprite = a.body = null;
    for (let i = 0; i < 6; i++) this.fx('snowburst', a.front + Phaser.Math.Between(-30, 30), this.player.y - i * 24);
    this.tweens.add({ targets: [sprite, body], alpha: 0, duration: 900, onComplete: () => { sprite?.destroy(); body?.destroy(); } });
  }

  /** Water this cold is no place for a swim: get out, or lose a heart every couple of seconds. */
  private updateCold(now: number): void {
    if (!this.skin.coldWater) return;
    const p = this.player;
    if (!p.swimming) {
      this.coldAt = 0;
      return;
    }
    if (!this.coldAt) {
      this.coldAt = now + COLD_GRACE;
      this.toast('THAT WATER IS FREEZING! GET OUT, QUICK!', true);
    } else if (now > this.coldAt) {
      this.coldAt = now + COLD_TICK;
      const { x: vx, y: vy } = p.body.velocity;
      if (p.hurt(1, p.x, true)) this.onPlayerHurt();
      // it bites, but it doesn't throw you about
      if (p.alive) p.body.setVelocity(vx, vy);
    }
  }

  /** The troll king comes down so hard that the throne room floor goes with him. */
  breakFloor(): void {
    if (this.floorGone) return;
    this.floorGone = true;
    const L = this.level;
    const top = this.arena.floor / TILE;
    const x0 = this.arena.left / TILE;
    const x1 = this.arena.right / TILE;
    let below = top;
    const row = (y: number) => L.grid[y];
    const mid = Math.floor((x0 + x1) / 2);
    while (SOLID.has(row(below)[mid])) below++;
    for (let y = top; y < below; y++) {
      L.grid[y] = row(y).slice(0, x0) + '.'.repeat(x1 - x0) + row(y).slice(x1);
      for (let x = x0; x < x1; x++) {
        this.layer.removeTileAt(x, y, true, true);
        if ((x + y) % 2) continue;
        // chunks of floor, tumbling
        const chunk = this.add.image(x * TILE + 8, y * TILE + 8, 'boulder').setDepth(DEPTH.fx).setScale(0.6 + Math.random() * 0.7);
        this.tweens.add({ targets: chunk, y: chunk.y + 230 + Math.random() * 60, x: chunk.x + Phaser.Math.Between(-30, 30), angle: Phaser.Math.Between(-300, 300), duration: 850 + Math.random() * 300, ease: 'Quad.easeIn', onComplete: () => chunk.destroy() });
      }
    }
    // the planks that stood on it go too
    for (let y = top - 9; y < top; y++) for (let x = x0; x < x1; x++) if (row(y)[x] === '=') { L.grid[y] = row(y).slice(0, x) + '.' + row(y).slice(x + 1); this.layer.removeTileAt(x, y, true, true); }
    while (!SOLID.has(row(below)[mid])) below++;
    const floor = below * TILE;
    const drop = floor - this.arena.floor;
    this.arena.floor = floor;
    this.respawn = { x: this.respawn.x, y: floor };
    if (this.exit) this.exit.y += drop;
    this.player.invulnUntil = Math.max(this.player.invulnUntil, this.time.now + 1600);
    this.sfx('crack');
    this.sfx('smash');
    this.shake(0.025, 900);
    this.cameras.main.flash(180, 220, 240, 255);
    // the camera falls with everyone
    const cam = this.cameras.main;
    const from = cam.getBounds();
    const view = { y: from.y };
    this.tweens.add({ targets: view, y: floor + 3 * TILE - VIEW_H, duration: 800, ease: 'Quad.easeIn', onUpdate: () => cam.setBounds(from.x, view.y, from.width, VIEW_H) });
  }

  /** Stand on a slab: it shakes, then drops away; it comes back a few seconds later. */
  private updateCrumbles(now: number): void {
    const p = this.player;
    const pb = p.body;
    for (const c of this.crumbles) {
      const s = c.sprite;
      if (c.state === 'solid') {
        const on = p.alive && pb.bottom >= c.y - 2 && pb.bottom <= c.y + 3 && pb.right > c.x - 8 && pb.left < c.x + 8 && pb.velocity.y >= 0;
        if (on) {
          c.state = 'shake';
          c.until = now + 480;
          s.setFrame(1);
          this.sfx('icicle');
        }
      } else if (c.state === 'shake') {
        s.x = c.x + Math.sin(now / 18) * 1.2;
        if (now > c.until) {
          c.state = 'gone';
          c.until = now + 3200;
          (s.body as Phaser.Physics.Arcade.StaticBody).enable = false;
          this.fx('dust', c.x, c.y + 4);
          this.tweens.add({ targets: s, y: c.y + 40, alpha: 0, duration: 450, ease: 'Quad.easeIn' });
        }
      } else if (now > c.until) {
        // only come back when nobody is standing where it goes
        const inside = pb.right > c.x - 8 && pb.left < c.x + 8 && pb.bottom > c.y && pb.top < c.y + 6;
        if (inside) continue;
        c.state = 'solid';
        s.setPosition(c.x, c.y).setFrame(0).setAlpha(0);
        this.tweens.add({ targets: s, alpha: 1, duration: 250 });
        (s.body as Phaser.Physics.Arcade.StaticBody).enable = true;
      }
    }
  }

  /** Land on a taiko drum and it throws you high (hold jump for a little extra). */
  private updateDrums(now: number): void {
    const p = this.player;
    const pb = p.body;
    if (this.drumLaunch && (pb.velocity.y >= 0 || !p.alive)) {
      this.drumLaunch = false;
      pb.setMaxVelocityY(PHYSICS.maxFallSpeed);
    }
    for (const d of this.drums) {
      if (now < d.until) continue;
      const over = pb.right > d.x - 11 && pb.left < d.x + 11;
      if (p.alive && over && pb.velocity.y > 0 && pb.bottom >= d.top && pb.bottom <= d.top + 10) {
        const h = Math.max(32, pb.bottom - d.apex);
        p.bounce(false);
        // the hero's speed cap would clip the launch: lift it until they start to fall
        pb.setMaxVelocityY(2000);
        this.drumLaunch = true;
        pb.setVelocityY(-Math.sqrt(2 * PHYSICS.gravity * h) * (this.controls.held('jump') ? 1.06 : 1));
        d.until = now + 200;
        d.sprite.setFrame(1);
        this.time.delayedCall(150, () => d.sprite.setFrame(0));
        this.sfx('thud');
        this.fx('dust', d.x, d.top + 2);
      }
    }
  }

  /** Mountain gusts: petals stream in first (the warning), then the wind shoves you along. */
  private updateWinds(now: number, dtMs: number): void {
    const p = this.player;
    const pb = p.body;
    const view = this.cameras.main.worldView;
    for (const w of this.winds) {
      const t = (now / WIND_PERIOD + w.phase) % 1;
      const state = t < WIND_WARN ? 'calm' : t < WIND_GUST ? 'warn' : 'gust';
      const near = w.x1 > view.x - 40 && w.x0 < view.right + 40 && w.bottom > view.y && w.top < view.bottom;
      if (state !== w.state) {
        w.state = state;
        if (state === 'calm') w.em.stop();
        else if (near) {
          w.em.frequency = state === 'warn' ? 90 : 14;
          w.em.start();
          if (state === 'gust') this.sfx('whoosh');
        }
      }
      if (state === 'gust' && p.alive && pb.center.x > w.x0 && pb.center.x < w.x1 && pb.bottom > w.top && pb.top < w.bottom) {
        // heroes brace on the ground; in the air it carries you: time your jumps between the gusts
        const push = WIND_PUSH * (p.onGround ? 0.25 : 0.9);
        p.x += w.dir * push * (dtMs / 1000);
      }
    }
  }

  private addWater(area: WaterArea): Water {
    const w = area.x1 - area.x0;
    const body = this.add.rectangle(area.x0, area.high, w, area.bottom - area.high, 0x1a8ab8, 0.27).setOrigin(0).setDepth(DEPTH.fx + 3);
    const line = this.add.rectangle(area.x0, area.high, w, 2, 0x9ff0ff, 0.85).setOrigin(0).setDepth(DEPTH.fx + 4);
    const water = { area, body, line, foam: this.add.graphics().setDepth(DEPTH.fx + 4) };
    this.waters.push(water);
    return water;
  }

  /** The surface of the water at this spot, or null where there is none. */
  waterTop(x: number, y: number): number | null {
    const now = this.worldNow;
    for (const w of this.waters) if (depthIn(w.area, x, y, now) !== null) return surfaceY(w.area, now);
    return null;
  }

  /** Captain Dredge calls the tide: the arena fills to height y (the floor means dry). */
  floodArena(y: number): void {
    const { left, right, floor } = this.arena;
    this.arenaWater ??= this.addWater({ x0: left, x1: right, high: floor, low: floor, bottom: floor, phase: 0 });
    this.arenaWater.area.high = this.arenaWater.area.low = Math.min(floor, y);
  }

  /** The tide comes and goes, and the hero learns how deep they are. */
  private updateWaters(now: number): void {
    const p = this.player;
    const chest = p.body.center.y;
    let depth: number | null = null;
    for (const w of this.waters) {
      const y = surfaceY(w.area, now);
      const { x0, x1, bottom } = w.area;
      w.body.setPosition(x0, y).setSize(x1 - x0, bottom - y).setVisible(bottom - y > 2);
      w.line.setVisible(bottom - y > 2);
      w.line.setPosition(x0, y);
      const view = this.cameras.main.worldView;
      w.foam.clear();
      if (x1 > view.x && x0 < view.right && bottom - y > 2) {
        // little crests running along the surface
        w.foam.fillStyle(0xe8fcff, 0.9);
        for (let x = Math.max(x0, Math.floor(view.x / 8) * 8); x < Math.min(x1, view.right); x += 8) {
          const h = Math.sin(x * 0.09 + now / 420) + Math.sin(x * 0.041 - now / 610);
          if (h > 0.4) w.foam.fillRect(x, Math.round(y - h), Math.min(8, x1 - x), 1);
        }
      }
      const d = depthIn(w.area, p.body.center.x, chest, now);
      if (d !== null) depth = depth === null ? d : Math.max(depth, d);
    }
    p.waterDepth = depth;
  }

  spawnBossShockwave(x: number, y: number, dir: number): void {
    const s = this.hazards.create(x, y - 8, 'shockwave') as Phaser.Physics.Arcade.Sprite;
    s.play({ key: 'shockwave', repeat: -1 });
    s.setFlipX(dir < 0).setDepth(DEPTH.fx).setTint(this.theme.shockwaveTint);
    const b = s.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false).setSize(26, 12).setVelocityX(dir * 170);
    s.setData({ born: this.time.now, life: 2600 });
  }

  spawnBoulder(x: number, y: number, vx: number, vy: number): void {
    const s = this.hazards.create(x, y, this.theme.boss.projectile) as Phaser.Physics.Arcade.Image;
    s.setDepth(DEPTH.projectiles).setData({ fragile: true, born: this.time.now, life: 5000 });
    s.setVelocity(vx, vy);
    (s.body as Phaser.Physics.Arcade.Body).setCircle(8, 2, 2);
    this.tweens.add({ targets: s, angle: 360, duration: 900, repeat: -1 });
  }

  spawnIcicleRain(x: number): void {
    const top = this.theme.boss.fight && this.theme.boss.fight !== 'troll' ? this.cameras.main.worldView.y - 8 : (this.level.layout.dungeonTop + 1) * TILE;
    const shadow = this.add.image(x, this.arena.floor, 'shadow').setDepth(DEPTH.decorBack).setAlpha(0);
    this.tweens.add({ targets: shadow, alpha: 0.8, scaleX: { from: 0.4, to: 1 }, duration: 600 });
    this.time.delayedCall(650, () => {
      if (!this.scene.isActive()) return;
      const s = this.hazards.create(x, top, this.theme.boss.rain) as Phaser.Physics.Arcade.Image;
      s.setOrigin(0.5, 0).setDepth(DEPTH.projectiles).setData({ fragile: true, born: this.time.now, life: 3000, shadow });
      (s.body as Phaser.Physics.Arcade.Body).setSize(6, 20).setVelocityY(120);
      this.sfx('icicle');
    });
  }

  // ===================================================================== interactions
  private touchEnemy(e: Enemy): void {
    const p = this.player;
    if (!p.alive || e.dead || this.untouchable(e)) return;
    const now = this.time.now;
    // just bounced off this enemy: the overlap that follows is not a hit on you
    if (this.stompGrace.enemy === e && now < this.stompGrace.until) return;
    const pb = p.body;
    // A stomp: coming down onto it, and the hero's feet were above its head
    // last frame (checking last frame means fast falls and the frame after the
    // bounce are handled properly).
    const wasAbove = pb.prev.y + pb.height <= e.body.prev.y + 8 || pb.bottom <= e.body.top + 6;
    const goingDown = pb.velocity.y > 0 || pb.y > pb.prev.y;
    if (wasAbove && goingDown) {
      const boss = e instanceof Boss;
      if (e.stompable || boss) {
        this.strike(e, boss ? 1 : 2, p.facing, boss ? 0 : 60, `stomp${now}`);
        p.bounce(this.controls.held('jump') || boss);
        this.stompGrace = { enemy: e, until: now + 300 };
        this.sfx('stomp');
        this.fx('dust', p.x, p.y);
        return;
      }
    }
    if (p.state === 'special' && (p.def.special.kind === 'shieldBash' || p.def.special.kind === 'jabJabFury')) return;
    if (e instanceof Boss) {
      // walking into the troll just stops you; only his charge hurts
      if (!e.dangerous) return;
      this.hurtPlayer(e.ramDamage, e.x, true);
      return;
    }
    if (e.cfg.contact <= 0) return;
    this.hurtPlayer(e.cfg.contact, e.x);
    // blocked by Brooklyn's shield: the enemy bounces off and is staggered
    if (p.lastBlockAt === now) this.blow(e, 0, Math.sign(e.x - p.x) || p.facing, 200, `block${now}`);
  }

  private projectileHit(proj: Phaser.Physics.Arcade.Image, e: Enemy): void {
    if (!proj.active || e.dead) return;
    const dir = (proj.body as Phaser.Physics.Arcade.Body).velocity.x >= 0 ? 1 : -1;
    const hit = this.strike(e, proj.getData('damage'), dir, 90, proj.getData('tag'), proj.getData('by') ?? (proj.getData('kind') === 'bolt' ? 'sofia' : 'alisha'));
    if (hit && !proj.getData('pierce')) this.killProjectile(proj);
    // the Oni's sword turns shots aside
    else if (!hit && e instanceof Oni && e.blocks(dir)) this.killProjectile(proj);
  }

  private killProjectile(proj: Phaser.Physics.Arcade.Image): void {
    if (!proj.active) return;
    this.fx('spark', proj.x, proj.y);
    (proj.getData('glow') as Phaser.GameObjects.Image | undefined)?.destroy();
    proj.destroy();
  }

  private shatter(hz: Phaser.Physics.Arcade.Image): void {
    if (!hz.active) return;
    this.fx(this.theme.boss.burst, hz.x, hz.y);
    this.sfx('icicle');
    (hz.getData('shadow') as Phaser.GameObjects.Image | undefined)?.destroy();
    hz.destroy();
  }

  dropHeart(x: number, y: number): void {
    const s = this.physics.add.sprite(x, y, 'heart', 0) as unknown as Pickup;
    this.pickups.add(s);
    s.kind = 'heart';
    s.setDepth(DEPTH.pickups).setScale(1.5);
    const b = s.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(true).setVelocity((Math.random() - 0.5) * 60, -220).setBounce(0.3).setDrag(60, 0);
    this.physics.add.collider(s, this.layer);
    this.tweens.add({ targets: s, scale: 1.8, yoyo: true, repeat: -1, duration: 400, ease: 'Sine.easeInOut' });
    // fades away after a while if not picked up
    this.time.delayedCall(9000, () => {
      if (!s.active) return;
      this.tweens.add({ targets: s, alpha: 0, duration: 1000, onComplete: () => s.destroy() });
    });
  }

  private dropCoin(x: number, y: number): void {
    const tex = this.themeAt(x).coin.texture;
    const s = this.physics.add.sprite(x, y, tex) as unknown as Pickup;
    this.pickups.add(s);
    s.kind = 'coin';
    s.play(tex);
    s.setDepth(DEPTH.pickups);
    const b = s.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(true).setVelocity((Math.random() - 0.5) * 160, -200 - Math.random() * 100).setBounce(0.5).setDrag(40, 0);
    this.physics.add.collider(s, this.layer);
  }

  /** `friend`: somebody else picked it up, for all of us */
  private collect(item: Pickup, friend = false): void {
    if (!item.active) return;
    const p = this.player;
    if (!p.alive && !friend) return;
    if (item.secret && !this.secretsFound.has(`e${item.entityId}`)) {
      this.secretsFound.add(`e${item.entityId}`);
      this.addGauge(GAUGE_GAIN.secret);
    }
    switch (item.kind) {
      case 'coin':
        this.markTaken(item);
        this.coins++;
        this.score += 10;
        this.sfx('coin');
        if (this.coins % 100 === 0 && this.mates) {
          if (p.alive) this.heal(p.maxHealth);
          this.sfx('checkpoint');
          this.events.emit('toast', '100 COINS! FULL HEALTH');
        } else if (this.coins % 100 === 0) {
          this.lives++;
          this.sfx('checkpoint');
          this.events.emit('toast', 'EXTRA LIFE!');
        } else if (this.coins % 25 === 0 && p.alive && p.health < p.maxHealth) {
          // every 25 coins also heals a heart
          this.heal(1);
          this.sfx('potion');
        }
        break;
      case 'heart':
        if (p.health < p.maxHealth) {
          this.heal(1);
          this.sfx('potion');
        } else {
          this.score += 50;
          this.sfx('coin');
        }
        break;
      case 'gem':
        this.markTaken(item);
        this.addGauge(GAUGE_GAIN.gem);
        this.gems++;
        if (!friend) this.bark('treasure');
        this.score += 250;
        this.sfx('gem');
        break;
      case 'potion':
        if (p.health >= p.maxHealth && !friend) return;
        this.markTaken(item);
        if (friend) break;
        this.heal(2);
        this.sfx('potion');
        break;
      case 'core': {
        this.markTaken(item);
        this.cores++;
        this.score += 500;
        this.sfx('key');
        this.shake(0.004, 200);
        if (this.theme.relic.texture === 'beacon') {
          this.lightBeacon(item.x, item.y + 22);
          this.sfx('beacon');
        }
        const left = this.coresTotal - this.cores;
        const r = this.theme.relic;
        this.events.emit('toast', left > 0 ? `${r.name}! ${this.cores} OF ${this.coresTotal}` : `ALL ${r.plural}! THE ${r.gate} WILL OPEN`);
        break;
      }
      case 'key':
        this.markTaken(item);
        this.hasKey = true;
        this.score += 200;
        this.sfx('key');
        this.events.emit('toast', 'YOU FOUND THE GATE KEY!');
        break;
      case 'chest': {
        item.setFrame(1);
        item.kind = 'opened';
        this.markTaken(item);
        this.sfx('chest');
        for (let i = 0; i < 6; i++) this.dropCoin(item.x, item.y - 8);
        const gem = this.physics.add.sprite(item.x, item.y - 16, 'gem') as unknown as Pickup;
        this.pickups.add(gem);
        gem.kind = 'gem';
        gem.play('gem');
        gem.setDepth(DEPTH.pickups);
        (gem.body as Phaser.Physics.Arcade.Body).setAllowGravity(true).setVelocity(0, -260).setBounce(0.4);
        this.physics.add.collider(gem, this.layer);
        return;
      }
      default:
        return;
    }
    this.fx('spark', item.x, item.y);
    item.destroy();
  }

  private markTaken(item: Pickup): void {
    if (item.entityId === undefined) return;
    this.taken.add(item.entityId);
    this.mates?.coop?.took(item.entityId);
  }

  /** A friend collected, opened or beat this: so have we. */
  friendTook(id: number): void {
    if (this.taken.has(id)) return;
    const e = this.foeList().find((o) => o.entityId === id && !o.dead);
    if (e) {
      // far from here (or long ago): no need for the fireworks
      if (!(e instanceof Boss) && (this.quiet || Math.abs(e.x - this.player.x) > VIEW_W)) {
        this.taken.add(id);
        e.dead = true;
        e.destroy();
      } else e.die();
      return;
    }
    const item = (this.pickups.getChildren() as unknown as Pickup[]).find((o) => o.entityId === id && o.active);
    if (item) return this.quiet ? this.already(item) : this.collect(item, true);
    const g = this.gates.find((o) => o.entityId === id && !o.open && !o.boss);
    if (g) this.swingOpen(g);
    this.taken.add(id);
  }

  /** Won before I got here. It is in the count, but it was paid into the purse at the time. */
  private already(item: Pickup): void {
    this.taken.add(item.entityId!);
    if (item.secret) this.secretsFound.add(`e${item.entityId}`);
    if (item.kind === 'chest') {
      item.setFrame(1);
      item.kind = 'opened';
      return;
    }
    if (item.kind === 'coin') {
      this.coins++;
      this.banked++;
    } else if (item.kind === 'gem') {
      this.gems++;
      this.banked += GEM_VALUE;
    } else if (item.kind === 'key') this.hasKey = true;
    else if (item.kind === 'core') {
      this.cores++;
      if (this.theme.relic.texture === 'beacon') this.lightBeacon(item.x, item.y + 22);
    }
    item.destroy();
  }

  /** Straight to the last checkpoint, side by side. */
  startAtCheckpoint(): { x: number; y: number } {
    const p = this.player;
    p.body.reset(this.respawn.x + (this.mates?.lane ?? 0), this.respawn.y);
    this.cameras.main.centerOn(p.x, p.y);
    return { x: p.x, y: p.y };
  }

  /** A friend raised a checkpoint: it counts for everybody. */
  friendFlag(i: number): void {
    const c = this.checkpoints[i];
    if (!c || c.on) return;
    c.on = true;
    c.sprite.play('checkpoint-wave');
    if (c.x > this.respawn.x) this.respawn = { x: c.x, y: c.y };
    if (!this.quiet) this.bankCoins();
    this.sfx('checkpoint');
    if (this.player.alive) this.heal(this.player.maxHealth);
  }

  /** A friend has walked in on the boss: everybody is there. */
  joinBossFight(): void {
    this.startBossFight();
    const p = this.player;
    if (!this.bossActive || !p.alive || p.x > this.arena.left) return;
    this.ride?.reset();
    this.fx('puff', p.x, p.y);
    p.body.reset(this.respawn.x + (this.mates?.lane ?? 0), this.respawn.y);
    this.fx('puff', p.x, p.y);
    this.followHero();
  }

  finishTogether(): void {
    this.finish(true);
  }

  private barrierToast(): void {
    if (this.time.now < this.gateToastAt) return;
    this.gateToastAt = this.time.now + 2500;
    const msg = this.coresTotal > 0 && this.cores < this.coresTotal
      ? `GO BACK! THE GATE NEEDS ${this.coresTotal} ${this.theme.relic.plural} (YOU HAVE ${this.cores})`
      : 'NO WAY THROUGH UP HERE. THE GATE IS DOWN BELOW!';
    this.events.emit('toast', msg);
    this.sfx('shield');
  }

  private tryOpenGate(g: Gate): void {
    if (g.open || g.boss) return;
    const locked = this.coresTotal > 0 ? this.cores < this.coresTotal : !this.hasKey;
    // pressing against a locked gate says so once, not every frame
    if (locked && this.time.now < this.gateToastAt) return;
    this.gateToastAt = this.time.now + 2500;
    if (this.coresTotal > 0) {
      if (this.cores < this.coresTotal) {
        this.events.emit('toast', `THE GATE NEEDS ${this.coresTotal} ${this.theme.relic.plural} (YOU HAVE ${this.cores})`);
        return;
      }
    } else if (!this.hasKey) {
      this.events.emit('toast', 'LOCKED. FIND THE KEY!');
      return;
    }
    this.mates?.coop?.took(g.entityId);
    this.swingOpen(g);
  }

  private swingOpen(g: Gate): void {
    g.open = true;
    this.taken.add(g.entityId);
    this.hasKey = false;
    this.sfx('gate');
    this.shake(0.004, 500);
    g.sprite.body!.enable = false;
    if (g.wall) (g.wall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.tweens.add({ targets: g.sprite, y: g.sprite.y - 40, duration: 900, ease: 'Sine.easeOut' });
  }

  private onPlayerHurt(): void {
    this.shake(0.006, 160);
    this.combo.break();
    if (!this.player.alive) this.playerDied();
    else this.bark(this.player.health <= 1 ? 'low' : 'hurt');
  }

  private playerDied(): void {
    this.deaths++;
    // with friends nobody runs out of lives: a fall costs you time instead
    if (!this.mates) this.lives--;
    // a lost life counts straight away, so closing the game can't undo it
    const run = this.savedThisRun && this.lives > 0 ? loadRun() : null;
    if (run) saveRun({ ...run, lives: this.lives, deaths: this.deaths });
    this.cameras.main.stopFollow();
    // a friend may still pick us up
    if (this.mates?.coop?.fell()) return;
    this.time.delayedCall(1400, () => this.lives <= 0 ? this.finish(false) : this.backToCheckpoint());
  }

  backToCheckpoint(): void {
    if (this.levelDone) return;
    this.cameras.main.fadeOut(250);
    this.time.delayedCall(260, () => {
        this.ride?.reset();
        this.dark.refill();
        this.player.respawn(this.respawn.x + (this.bossActive ? this.mates?.lane ?? 0 : 0), this.respawn.y);
        this.cameras.main.startFollow(this.player, true, 0.12, 0.12, 0, CAMERA_RISE);
        this.cameras.main.fadeIn(300);
        this.time.delayedCall(500, () => this.bark('back'));
        // a fresh boss fight if you fall during it
        if (this.bossActive && this.boss && !this.boss.dead && !this.mates?.coop) this.boss.heroFell();
    });
  }

  private bossDefeated(): void {
    this.bossActive = false;
    if (this.arenaWall) (this.arenaWall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.score += 2000;
    audio.playMusic(null);
    this.sfx('victory');
    this.events.emit('toast', this.theme.boss.defeated);
    for (const g of this.gates) {
      if (g.boss) {
        g.sprite.body!.enable = false;
        this.tweens.add({ targets: g.sprite, y: g.sprite.y - 40, duration: 900 });
      }
    }
    if (this.exit) {
      this.exit.setVisible(true).setAlpha(0);
      (this.exit.body as Phaser.Physics.Arcade.Body).enable = true;
      this.tweens.add({ targets: this.exit, alpha: 1, duration: 800 });
      this.add.image(this.exit.x, this.exit.y - 28, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(1.4).setDepth(DEPTH.decorBack - 1);
      this.physics.add.overlap(this.player, this.exit, () => this.mates?.coop ? this.mates.coop.touchDoor() : this.finish(true));
    }
  }

  private startBossFight(): void {
    if (this.bossActive || !this.boss || this.boss.dead) return;
    this.bossActive = true;
    const co = this.mates?.coop;
    if (co) {
      this.boss.toughen(bossHearts(this.boss.look.hp, this.mates!.party.room!.seats.length));
      co.bossStarted();
    }
    const L = this.level;
    // the arena runs from just past the boss gate to the right-hand wall
    const gate = L.entities.find((e) => e.type === 'gate' && e.text === 'boss')!;
    const arenaLeft = (gate.x + 1) * TILE;
    const arenaRight = (L.width - 2) * TILE;
    const floor = L.layout.floor * TILE;
    this.arena = { left: arenaLeft, right: arenaRight, floor };
    for (const g of this.gates) {
      if (g.boss && g.open) {
        g.open = false;
        g.sprite.setFrame(0);
        g.sprite.body!.enable = true;
        (g.sprite.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
        this.sfx('gate');
      }
    }
    // seal the arena: the gate is only three tiles tall, but some arenas are
    // tall enough to double-jump over it, leaving the hero stuck off-screen
    const top = floor + 3 * TILE - VIEW_H;
    const wall = this.add.zone(arenaLeft - TILE / 2, (top + floor) / 2, TILE, floor - top + 2 * TILE);
    this.physics.add.existing(wall, true);
    this.physics.add.collider(this.player, wall);
    this.physics.add.collider(this.enemies, wall);
    this.physics.add.collider(this.balls, wall);
    this.arenaWall = wall;
    // frame the arena so the floor sits near the bottom of the screen
    this.cameras.main.setBounds(arenaLeft - 2 * TILE, floor + 3 * TILE - VIEW_H, arenaRight - arenaLeft + 4 * TILE, VIEW_H);
    this.respawn = { x: arenaLeft + 3 * TILE, y: floor };
    this.bossAwaited = true;
    this.player.invulnUntil = Infinity;
    if (co && !co.fightOn) {
      // everybody gets the page, and the fight waits until all of them have read it
      this.comic = 'due';
      return;
    }
    if (this.mates) {
      // nobody stops to read a comic in the middle of a race
      this.time.delayedCall(1, () => this.bossEntrance());
      return;
    }
    // the comic page comes down over the game; when it is torn away, there he is
    this.events.once(Phaser.Scenes.Events.RESUME, () => this.time.delayedCall(1, () => this.bossEntrance()));
    clearVirtualPad();
    this.scene.launch('comic', { level: this.levelNo, hero: this.heroId });
    this.scene.pause();
  }

  /** Playing together: his page, then a moment for whoever reads slowest. The world goes on underneath. */
  private bossPage(co: Coop): void {
    if (!this.bossAwaited || this.levelDone) return;
    // never on top of a menu; and if the others are fighting by the time it closes, straight in
    if (this.comic === 'due' && co.fightOn) {
      this.comic = null;
      co.turnPage(1);
    } else if (this.comic === 'due' && !this.menuOpen) {
      this.comic = 'open';
      clearVirtualPad();
      this.scene.launch('comic', { level: this.levelNo, hero: this.heroId, done: () => { this.comic = null; co.turnPage(1); } });
    }
    if (!this.comic && co.bossReady) this.bossEntrance();
  }

  private bossEntrance(): void {
    if (!this.boss || this.levelDone) return;
    this.mates?.coop?.turnPage(2);
    this.bossAwaited = false;
    audio.playMusic(this.theme.music.boss);
    // his entrance: the camera closes in on him while his name goes up
    this.introStarted = this.time.now;
    this.introUntil = this.time.now + INTRO_MS;
    this.player.invulnUntil = this.introUntil + 400;
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan(this.boss.x, this.boss.y - 40, 550, 'Sine.easeInOut');
    cam.zoomTo(INTRO_ZOOM, 550, 'Sine.easeInOut');
    this.events.emit('boss-intro');
    this.time.delayedCall(550, () => {
      if (!this.introUntil || !this.boss) return;
      this.boss.play(`${this.theme.boss.texture}-roar`, true);
      this.sfx('roar');
      this.shake(0.008, 700);
    });
  }

  /** Back to the hero, and the fight is on. */
  private endBossIntro(): void {
    this.introUntil = 0;
    this.player.invulnUntil = this.time.now + 600;
    const cam = this.cameras.main;
    cam.panEffect.reset();
    cam.zoomTo(1, 300, 'Sine.easeInOut', true);
    cam.startFollow(this.player, true, 0.12, 0.12, 0, CAMERA_RISE);
    this.events.emit('boss', true);
    const { boss } = this;
    if (boss && this.mates?.coop && !this.mates.coop.mine(boss)) boss.awaken();
    else boss?.wake();
  }

  /** Out of the race, by choice. */
  giveUp(): void {
    this.finish(false);
  }

  /** Beaten together counts like beaten alone: the stars, and the next level. Records stay for playing alone. */
  private keepProgress(): number {
    const n = this.levelNo;
    const s = settings();
    // (nobody knows how often you fell on the way to a checkpoint from another day)
    const deaths = this.mates!.party.room?.from ? Math.max(1, this.deaths) : this.deaths;
    const earned = starsFor({ secrets: this.secretsFound.size, secretsTotal: this.secretsTotal, deaths });
    savePartySave(null);
    saveSettings({
      stars: { ...s.stars, [n]: (s.stars[n] ?? 0) | earned },
      // (jumping ahead with a friend does not open everything in between)
      unlocked: n === s.unlocked && n < LEVELS.length ? n + 1 : s.unlocked,
    });
    return earned;
  }

  private finish(won: boolean): void {
    if (this.levelDone) return;
    this.levelDone = true;
    this.bankCoins();
    if (this.mates) {
      this.mates.done(won);
      const stars = won && this.mates.coop ? this.keepProgress() : 0;
      audio.playMusic(null);
      this.physics.world.pause();
      this.cameras.main.fadeOut(600, 0, 0, 0);
      this.time.delayedCall(620, () => {
        const result = { scene: 'party-result', data: { stars } };
        // the end of the story, and after the last level the credits, as when you play alone
        const next = this.levelNo >= LEVELS.length ? { scene: 'ending', data: { next: result } } : result;
        if (won && this.mates?.coop) withFilm(this, { level: this.levelNo, part: 'outro', next });
        else this.scene.start(result.scene, result.data);
      });
      return;
    }
    if (won) clearRun();
    else if (this.savedThisRun) {
      // out of lives: the run can still be picked up at its last checkpoint, with the score back at nothing
      const run = loadRun();
      if (run) saveRun({ ...run, lives: START_LIVES, score: 0, coins: 0, gauge: 0, deaths: this.deaths });
    }
    const stats: RunStats = {
      hero: this.heroId,
      solo: this.solo,
      bestCombo: this.combo.best,
      canContinue: !won && this.savedThisRun,
      level: this.levelNo,
      lastLevel: this.levelNo >= LEVELS.length,
      score: this.score + (won ? Math.max(0, 3000 - Math.floor(this.elapsed / 1000) * 5) + this.lives * 500 : 0),
      coins: this.coins,
      gems: this.gems,
      kills: this.kills,
      secrets: this.secretsFound.size,
      secretsTotal: this.secretsTotal,
      deaths: this.deaths,
      timeMs: this.elapsed,
    };
    audio.playMusic(null);
    if (!won) this.sfx('gameOver');
    this.physics.world.pause();
    this.cameras.main.fadeOut(700, 0, 0, 0);
    this.time.delayedCall(720, () => {
      const result = { scene: 'result', data: { won, stats } };
      // the very last film runs into the credits
      const next = won && stats.lastLevel ? { scene: 'ending', data: { next: result } } : result;
      if (won) withFilm(this, { level: this.levelNo, part: 'outro', next });
      else this.scene.start(next.scene, next.data);
    });
  }

  // ===================================================================== frame
  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    // friends keep moving whatever happens to time in here
    if (this.mates && !this.mates.update()) return;
    if (this.slowUntil && this.time.now > this.slowUntil) {
      this.slowUntil = 0;
      this.setSpeed(1);
    }
    if (this.time.now < this.hitStopUntil) return;
    this.controls.update();
    if (this.controls.pressed('pause') && !this.levelDone && !this.menuOpen) {
      this.openPause();
      return;
    }
    if (!this.levelDone) this.elapsed += dt;
    const waiting = this.menuOpen || !!this.mates?.holding;
    if (waiting || this.bossAwaited) this.player.invulnUntil = Math.max(this.player.invulnUntil, this.time.now + 120);

    // the six-hero strike holds the whole world still
    if (this.time.now < this.strikeUntil) return;

    const p = this.player;
    const intro = this.introUntil > 0 || this.bossAwaited;
    if (this.introUntil > 0) {
      const skip = this.time.now > this.introStarted + 500 && (this.controls.pressed('attack') || this.controls.pressed('confirm') || this.controls.pressed('jump'));
      if (skip || this.time.now > this.introUntil) this.endBossIntro();
    } else if (!this.levelDone && !this.ride?.riding && !waiting && !this.bossAwaited) this.teamControls();
    p.update(intro || waiting ? NO_INPUT : this.controls, dt);
    if (intro || waiting) p.setAlpha(1);
    // (a copy: some of them leave while we are looking)
    if (this.mates?.coop) {
      this.mates.coop.update(dt);
      this.bossPage(this.mates.coop);
    }
    else for (const o of [...this.enemies.getChildren()]) {
      const e = o as Enemy;
      e.update(dt);
      // knocked off into the void
      if (!e.dead && e.y > this.level.height * TILE + 64) e.die();
    }
    this.updateLight(dt);
    this.updateMachinery(dt);

    if (p.alive) {
      this.checkHazardTiles();
      this.checkCheckpoints();
      this.checkSections();
      this.checkSecrets();
      if (!this.bossActive && p.x > this.bossTriggerX && p.y > this.arenaCeiling) this.startBossFight();
      // safety net: never leave the hero stranded outside the arena mid-fight
      if (this.bossActive && p.x < this.arena.left - 4) {
        p.body.reset(this.arena.left + TILE, Math.min(p.y, this.arena.floor));
      }
      if (p.y > this.level.height * TILE + 64) {
        p.die();
        this.playerDied();
      }
    }
    this.updateIcicles();
    this.updateProjectiles(dt);
    this.updateBalls(dt);
    this.updateSigns();
    this.updateBackgrounds();
    // look a little ahead in the direction the hero faces, and down when they fall
    const cam = this.cameras.main;
    this.lookY = Phaser.Math.Linear(this.lookY, p.body.velocity.y > 280 ? -10 : CAMERA_RISE, 0.05);
    cam.followOffset.y = this.lookY;
    this.look = Phaser.Math.Linear(this.look, -p.facing * 36, 0.04);
    this.jolt *= 0.8;
    cam.followOffset.x = this.look - this.jolt * 6;
  }

  private teamControls(): void {
    const c = this.controls;
    if (c.pressed('tag')) this.tagTo(this.nextUp(1));
    else if (c.pressed('tagBack')) this.tagTo(this.nextUp(-1));
    const pick = c.pickedHero();
    if (pick !== null && !this.mates?.shoutKey(pick)) this.pickHero(pick);
    if (c.pressed('team')) this.teamStrike();
  }

  /** The next hero in the line-up, passing over any a friend is playing. */
  private nextUp(step: 1 | -1): HeroId {
    let id = nextHero(this.heroId, step);
    while (this.mates?.isTaken(id) && id !== this.heroId) id = nextHero(id, step);
    return id;
  }

  /** Swap straight to a hero by their place in the line-up (number keys, or tapping their face). */
  pickHero(i: number): void {
    if (HERO_ORDER[i] && !this.menuOpen && !this.mates?.holding && !this.ride?.riding && !this.introUntil && !this.bossAwaited && !this.levelDone && this.time.now >= this.strikeUntil) this.tagTo(HERO_ORDER[i]);
  }

  openPause(): void {
    // the page has its own SKIP, on the same key
    if (this.comic === 'open') return;
    audio.sfx('pause');
    clearVirtualPad();
    if (this.mates) this.menuOpen = true;
    else this.scene.pause();
    this.scene.launch('pause');
  }

  private checkHazardTiles(): void {
    const b = this.player.body;
    const pts: [number, number][] = [[b.left + 2, b.bottom + 1], [b.right - 2, b.bottom + 1], [b.center.x, b.bottom - 2], [b.left + 2, b.top + 4], [b.right - 2, b.top + 4]];
    for (const [x, y] of pts) {
      if (this.cellAt(x, y) === '^') {
        if (this.player.hurt(1, this.player.x - this.player.facing * 4, true)) {
          this.player.body.setVelocityY(-300);
          this.onPlayerHurt();
        }
        return;
      }
    }
  }

  private checkCheckpoints(): void {
    for (const [i, c] of this.checkpoints.entries()) {
      if (c.on) continue;
      if (Math.abs(this.player.x - c.x) < 18 && Math.abs(this.player.y - c.y) < 40) {
        c.on = true;
        c.sprite.play('checkpoint-wave');
        this.respawn = { x: c.x, y: c.y };
        this.sfx('checkpoint');
        this.heal(this.player.maxHealth);
        this.saveProgress();
        this.mates?.coop?.flag(i);
        this.events.emit('toast', this.mates ? this.mates.coop ? 'CHECKPOINT! SAVED FOR ALL OF YOU' : 'CHECKPOINT! HEALTH RESTORED' : 'CHECKPOINT! HEALTH RESTORED, GAME SAVED');
      }
    }
  }

  private checkSections(): void {
    const tx = this.player.x / TILE;
    const s = this.level.sections.find((sec) => tx >= sec.x0 && tx <= sec.x1) ?? null;
    if (s && s !== this.section) {
      this.section = s;
      this.enterWorld(this.themeAt(this.player.x));
      this.events.emit('section', s.name);
      // the first time here, one of the team has something to say
      const line = storyFor(this.levelNo).banter[this.level.sections.indexOf(s)];
      if (line && !this.visited.has(s.name)) this.time.delayedCall(2600, () => !this.bossActive && this.events.emit('say', line));
      this.visited.add(s.name);
    }
  }

  private checkSecrets(): void {
    const b = this.player.body;
    const t = this.fakeLayer.getTileAtWorldXY(b.center.x, b.center.y) ?? this.fakeLayer.getTileAtWorldXY(b.center.x, b.top + 6);
    const inside = !!t;
    const want = inside ? 0.3 : 1;
    this.fakeLayer.alpha = Phaser.Math.Linear(this.fakeLayer.alpha, want, 0.2);
    if (inside && !this.secretsFound.has('wall')) {
      this.addGauge(GAUGE_GAIN.secret);
      this.findRoom();
      this.mates?.coop?.flag(SECRET_ROOM);
    }
  }

  /** Whoever walks in finds it for everybody. */
  findRoom(): void {
    if (this.secretsFound.has('wall')) return;
    this.secretsFound.add('wall');
    if (this.quiet) return;
    this.sfx('secret');
    this.events.emit('toast', 'A SECRET ROOM!');
  }

  private updateIcicles(): void {
    const p = this.player;
    const now = this.time.now;
    for (const ic of this.icicles) {
      const s = ic.sprite;
      if (!s.active) continue;
      if (ic.state === 'hang') {
        if (Math.abs(p.x - s.x) < 30 && p.y > s.y && p.y - s.y < 160 && p.alive) {
          ic.state = 'shake';
          ic.until = now + 320;
          this.sfx('icicle');
        }
      } else if (ic.state === 'shake') {
        s.x += Math.sin(now / 15) * 0.8;
        if (now > ic.until) {
          ic.state = 'fall';
          const b = s.body as Phaser.Physics.Arcade.Body;
          b.setAllowGravity(true);
          s.setData('fragile', true);
          this.hazards.add(s);
          b.setAllowGravity(true);
        }
      }
    }
  }

  private updateProjectiles(dtMs: number): void {
    const now = this.time.now;
    for (const o of [...this.projectiles.getChildren(), ...this.hazards.getChildren()]) {
      const s = o as Phaser.Physics.Arcade.Image;
      const born = s.getData('born') as number | undefined;
      const life = s.getData('life') as number | undefined;
      const glow = s.getData('glow') as Phaser.GameObjects.Image | undefined;
      if (glow) glow.setPosition(s.x, s.y);
      if (s.getData('kind') === 'bolt' && s.active) this.steerBolt(s, dtMs);
      if (born !== undefined && life !== undefined && now - born > life) {
        glow?.destroy();
        (s.getData('shadow') as Phaser.GameObjects.Image | undefined)?.destroy();
        s.destroy();
      }
    }
  }

  /** Fill in a sign's message for the current controller and size its backing box. */
  private layoutSign(s: SignView): void {
    const msg = wrap(hint(s.raw), 26);
    if (msg === s.shown) return;
    s.shown = msg;
    const top = s.sprite.y - 52;
    s.text.setText(msg);
    s.text.setY(top - s.text.height / 2);
    s.bg.setSize(s.text.width + 12, s.text.height + 8);
    s.bg.setPosition(s.sprite.x, s.text.y + s.text.height / 2);
  }

  private updateSigns(): void {
    for (const s of this.signs) {
      const near = Math.abs(this.player.x - s.sprite.x) < 60 && Math.abs(this.player.y - s.sprite.y) < 60;
      if (near) this.layoutSign(s);
      const a = Phaser.Math.Linear(s.text.alpha, near ? 1 : 0, 0.15);
      s.text.setAlpha(a);
      s.bg.setAlpha(a);
    }
  }
}
