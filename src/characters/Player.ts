/**
 * A playable hero. Reads a HeroDef for stats and abilities; movement feel
 * comes from characters/movement.ts; the world is reached only through the
 * GameWorld interface.
 */
import Phaser from 'phaser';
import { PHYSICS, DEPTH } from '../config';
import { HEROES, type HeroDef, type HeroId } from './definitions';
import { stepHorizontal, stepJump, stepWall, newJumpState, newWallState, type JumpState, type Surface } from './movement';
import { HERO_W, HERO_H, type HeroAnim } from '../art/heroes';
import type { HeroInput } from '../systems/controls';
import { heartsFor, TAG_SAFE_MS } from '../systems/team';
import { stepSwim, SWIM } from '../systems/water';
import type { GameWorld } from '../systems/world';
import { has, maxHearts } from '../systems/upgrades';

type State = 'normal' | 'attack' | 'special' | 'hurt' | 'dead';

export class Player extends Phaser.Physics.Arcade.Sprite {
  def: HeroDef;
  health: number;
  facing: 1 | -1 = 1;
  state: State = 'normal';
  invulnUntil = 0;
  /** Time (scene clock) when the special is ready again. */
  specialReadyAt = 0;
  private attackReadyAt = 0;
  private stateUntil = 0;
  private jump: JumpState = newJumpState();
  private wasOnGround = true;
  private world: GameWorld;
  private dashTag = 0;
  private furyTick = 0;
  private attackSeq = 0;
  /** sword combo: swings in a row, and when the last one started */
  private combo = 0;
  /** Mimi's kicks and Michael's Fury, counted for their upgrades */
  private kicks = 0;
  private furyHits = 0;
  private lastSwingAt = 0;
  /** time of the last shield block (GameScene knocks the attacker back) */
  lastBlockAt = -1;
  /** Set while Floyd is slamming down from the air. */
  private slamming = false;
  /** the exact share of hearts left, so swapping heroes back and forth never gains or loses any */
  private wounds = { health: 0, ratio: 1 };
  /** depth of the hero's chest under water in pixels, or null on dry land (GameScene sets it) */
  waterDepth: number | null = null;
  /** being carried: whoever is doing the carrying decides where the hero is (NagaRide) */
  riding = false;
  private wasSwimming = false;
  private strokeAt = 0;
  private wall = newWallState();
  /** crossing between two close walls, or hanging on one: tapping jump is all it takes */
  private leaping = false;
  /** how long the player has been steering away from the wall they hang on */
  private letGo = 0;
  private steerLockUntil = 0;
  /** the pose shown until this moment: a landing or a somersault */
  private flourishUntil = 0;
  private fallSpeed = 0;
  private backswing = false;
  private stepAt = 0;

  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene, world: GameWorld, x: number, y: number, id: HeroId) {
    super(scene, x, y, `hero-${id}`, 0);
    this.def = HEROES[id];
    this.world = world;
    this.health = this.maxHealth;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.player);
    this.fitBody();
    this.body.setMaxVelocityY(PHYSICS.maxFallSpeed);
    this.play(`${id}-idle`);
  }

  private fitBody(): void {
    const { w, h } = this.def.body;
    this.body.setSize(w, h);
    this.body.setOffset((HERO_W - w) / 2, HERO_H - h - 1);
  }

  get maxHealth(): number {
    return maxHearts(this.def.id);
  }

  /** Free to hand over to a team mate? Not mid-special, hurt or down. */
  get canTag(): boolean {
    return this.state === 'normal' || this.state === 'attack';
  }

  /** Another hero takes over on the spot, with the same share of hearts and POW. */
  become(id: HeroId): void {
    const now = this.scene.time.now;
    const charge = this.specialCharge;
    if (this.health !== this.wounds.health) this.wounds.ratio = this.health / this.maxHealth;
    this.def = HEROES[id];
    this.health = this.wounds.health = heartsFor(this.wounds.ratio, id, this.maxHealth);
    this.specialReadyAt = now + (1 - charge) * this.def.special.cooldownMs;
    this.attackReadyAt = now;
    this.combo = 0;
    this.flourishUntil = 0;
    this.state = 'normal';
    this.setTexture(`hero-${id}`, 0);
    this.fitBody();
    // a broader hero beside a wall: step out of it
    const side = this.def.body.w / 2;
    const y = this.y - 18;
    const wall = (x: number) => '#ID'.includes(this.world.cellAt(x, y));
    if (wall(this.x - side)) this.x += 3;
    else if (wall(this.x + side)) this.x -= 3;
    this.invulnUntil = Math.max(this.invulnUntil, now + TAG_SAFE_MS);
    this.anim('idle', false);
  }

  get alive(): boolean {
    return this.state !== 'dead';
  }

  get onGround(): boolean {
    return this.body.blocked.down || this.body.touching.down;
  }

  get invulnerable(): boolean {
    return this.scene.time.now < this.invulnUntil || this.state === 'special' && this.def.special.kind !== 'lotusNova' && this.def.special.kind !== 'arrowVolley' && this.def.special.kind !== 'hatTrick';
  }

  /** 0..1 how charged the special is. */
  get specialCharge(): number {
    const left = this.specialReadyAt - this.scene.time.now;
    return left <= 0 ? 1 : 1 - left / this.def.special.cooldownMs;
  }

  private anim(name: HeroAnim, ignoreIfPlaying = true): void {
    this.play(`${this.def.id}-${name}`, ignoreIfPlaying);
  }

  /** Under water, and not being thrown about by a special or a hit. */
  get swimming(): boolean {
    return this.waterDepth !== null && this.waterDepth > 0 && this.alive;
  }

  /** Vertical movement under water. Returns true when it took over from jumping. */
  private swim(c: HeroInput, now: number, dt: number): boolean {
    const body = this.body;
    const wet = this.swimming && !this.slamming;
    if (wet !== this.wasSwimming) {
      this.wasSwimming = wet;
      body.setAllowGravity(!wet);
      this.world.fx('splash', this.x, this.y - 18);
      this.world.sfx('splash');
      // back in the air: the double jump is ready again
      if (!wet) this.jump = { ...newJumpState(), rising: body.velocity.y < 0 };
    }
    if (!wet) return false;
    const can = this.state === 'normal' || this.state === 'attack';
    const s = stepSwim(body.velocity.y, {
      pressed: can && c.pressed('jump'),
      held: can && c.held('jump'),
      sinceStroke: now - this.strokeAt,
      depth: this.waterDepth ?? 0,
    }, dt);
    body.setVelocityY(s.vy);
    if (s.leap) this.world.sfx('jump');
    if (s.stroke) {
      this.strokeAt = now;
      this.world.sfx('stroke');
      this.world.fx('bubbles', this.x, this.y - 20);
    }
    return true;
  }

  private surface(): Surface {
    if (!this.onGround) return 'air';
    const below = this.world.cellAt(this.body.center.x, this.body.bottom + 2);
    return below === 'I' ? 'ice' : 'ground';
  }

  update(c: HeroInput, dtMs: number): void {
    if (this.state === 'dead') return;
    const now = this.scene.time.now;
    const dt = dtMs / 1000;
    const body = this.body;

    // flicker while invulnerable
    this.setAlpha(now < this.invulnUntil && Math.floor(now / 70) % 2 ? 0.35 : 1);

    if (this.state !== 'normal' && now >= this.stateUntil && !this.slamming) {
      this.state = 'normal';
      body.setAllowGravity(!this.wasSwimming);
    }

    if (this.riding) {
      body.setVelocity(0, 0);
      return;
    }

    const ground = this.onGround;
    if (ground && !this.wasOnGround && body.velocity.y >= 0) {
      this.world.fx('dust', this.x, this.y);
      if (this.fallSpeed > 230 && this.state === 'normal') {
        this.anim('land', false);
        this.flourishUntil = now + 120;
        this.world.sfx('land');
        // you feel it when Floyd comes down
        if (this.def.id === 'floyd') this.world.shake(0.004, 90);
      } else this.flourishUntil = 0;
      if (this.slamming) this.finishSlam();
    }
    this.wasOnGround = ground;
    this.fallSpeed = body.velocity.y;

    // --- horizontal movement
    let dir = c.axis();
    if (this.leaping) dir = this.leap(dir, ground, dtMs);
    if (this.state === 'hurt') dir = 0;
    const locked = now < this.steerLockUntil;
    let top = this.def.speed * (this.swimming ? SWIM.speed : 1);
    if (this.state === 'attack' && ground) top *= 0.35;
    if (this.state === 'special' && this.def.special.kind === 'jabJabFury') top *= 0.6;
    if (this.state === 'special' && this.def.special.kind === 'shieldBash') {
      body.setVelocityX(this.facing * 330);
    } else if (this.state !== 'hurt' && !locked) {
      body.setVelocityX(stepHorizontal(body.velocity.x, dir, top, this.surface(), dt));
    }
    if (dir !== 0 && this.state === 'normal' && !locked) this.facing = dir;
    this.setFlipX(this.facing < 0);

    // --- jumping
    const swam = this.swim(c, now, dt);
    const canJump = this.state === 'normal' || this.state === 'attack';
    const w = stepWall(this.wall, {
      pressed: this.state === 'normal' && c.pressed('jump'),
      touching: this.state === 'normal' && !swam && !locked ? this.wallAhead(dir) : 0,
      leaping: this.leaping,
    }, ground || swam, body.velocity.y, dtMs);
    if (w.slide) {
      const ice = this.world.cellAt(this.wallX(this.wall.side), this.y - 14) === 'I';
      body.setVelocityY(Math.min(body.velocity.y, this.leaping ? PHYSICS.wallCling : ice ? PHYSICS.wallSlideIce : PHYSICS.wallSlide));
      if (now > this.stepAt) {
        this.stepAt = now + 110;
        this.world.fx('dust', this.x + this.wall.side * (this.def.body.w / 2 + 1), this.y - 4);
      }
    }
    if (w.jumpFrom) {
      this.facing = w.jumpFrom > 0 ? -1 : 1;
      body.setVelocity(this.facing * PHYSICS.wallJumpPush, -PHYSICS.wallJumpVelocity);
      this.steerLockUntil = now + PHYSICS.wallJumpLockMs;
      this.letGo = 0;
      this.leaping = !!this.world.climbAt(this.x, this.y);
      this.jump.rising = true;
      this.flourishUntil = 0;
      this.world.sfx('jump');
      this.world.fx('puff', this.x - this.facing * 8, this.y - 6);
    }
    // on the way across, a press is saved for the wall: never spent on a double jump
    const j = swam || w.jumpFrom || (this.leaping && !ground) ? { jump: false, cut: false, double: false } : stepJump(this.jump, { pressed: canJump && c.pressed('jump'), held: c.held('jump') }, ground, body.velocity.y, dtMs);
    if (j.jump && j.double) {
      // between two close walls: over to the one you face
      if (this.state === 'normal' && this.world.climbAt(this.x, this.y)) {
        this.leaping = true;
        this.letGo = 0;
        body.setVelocityX(this.facing * PHYSICS.wallJumpPush);
      }
      // never slower than you are already going: a drum's launch must not be cut short
      body.setVelocityY(Math.min(body.velocity.y, -PHYSICS.doubleJumpVelocity));
      this.world.sfx('doubleJump');
      this.world.fx('puff', this.x, this.y);
      if (this.state === 'normal') {
        this.anim('flip', false);
        this.flourishUntil = now + 300;
      }
    } else if (j.jump) {
      body.setVelocityY(-PHYSICS.jumpVelocity);
      this.world.sfx('jump');
    } else if (j.cut && !this.world.climbAt(this.x, this.y)) {
      body.setVelocityY(body.velocity.y * PHYSICS.jumpCutMultiplier);
    }

    // --- attacks
    if (c.pressed('attack') && this.state === 'normal' && now >= this.attackReadyAt) this.attack();
    if (c.pressed('special') && (this.state === 'normal' || this.state === 'attack') && now >= this.specialReadyAt) this.special();

    // ongoing specials
    if (this.state === 'special') this.updateSpecial(now);

    // --- animation
    if (this.state !== 'normal') return;
    const vx = body.velocity.x;
    const vy = body.velocity.y;
    if (swam) this.anim(Math.abs(vx) > 25 || dir !== 0 ? 'swim' : 'tread');
    else if (w.slide) this.anim('wall');
    else if (now < this.flourishUntil && (ground ? Math.abs(vx) < 60 : true)) return;
    else if (!ground) this.anim(vy < -110 ? 'jump' : vy < 90 ? 'apex' : 'fall');
    else if (dir !== 0 && vx * dir < -40) {
      this.anim('skid');
      this.kickUpDust(now, 60);
    } else if (Math.abs(vx) > 12) {
      this.anim('run');
      if (Math.abs(vx) > 100) this.kickUpDust(now, 260);
    } else this.anim('idle');
  }

  private kickUpDust(now: number, every: number): void {
    if (now < this.stepAt) return;
    this.stepAt = now + every;
    this.world.fx('step', this.x - this.facing * 5, this.y);
  }

  /** Steering while leaping: on to the next wall and hang on to it, and out by yourself at the top. */
  private leap(dir: -1 | 0 | 1, ground: boolean, dtMs: number): -1 | 0 | 1 {
    const shaft = this.world.climbAt(this.x, this.y);
    const busy = this.state !== 'normal' && this.state !== 'attack';
    // steering away has to be meant: a thumb still holding the last direction is not
    this.letGo = dir === -this.facing && this.wallAhead(this.facing) ? this.letGo + dtMs : 0;
    if (!shaft || ground || busy || this.swimming || this.letGo > PHYSICS.wallLetGoMs) {
      this.leaping = false;
      return dir;
    }
    // chest over the edge at the top: scramble out
    if (this.facing === shaft.out && this.y >= shaft.top && this.y < shaft.top + 26 && (this.facing > 0 ? this.body.blocked.right : this.body.blocked.left)) {
      this.body.setVelocityY(Math.min(this.body.velocity.y, -230));
    }
    if (this.y >= shaft.top) return this.facing;
    // over the top: one last leap, towards the way out
    if (this.facing !== shaft.out) {
      this.body.setVelocity(shaft.out * PHYSICS.wallJumpPush, Math.min(this.body.velocity.y, -240));
    }
    return shaft.out;
  }

  private wallX(side: number): number {
    return side > 0 ? this.body.right + 3 : this.body.left - 3;
  }

  /** The wall the hero is pushing into, if it is tall enough to slide down. */
  private wallAhead(dir: -1 | 0 | 1): -1 | 0 | 1 {
    if (!dir || this.onGround || !(dir > 0 ? this.body.blocked.right : this.body.blocked.left)) return 0;
    const solid = (up: number) => '#ID'.includes(this.world.cellAt(this.wallX(dir), this.y - up));
    return solid(6) && solid(24) ? dir : 0;
  }

  // ----------------------------------------------------------- attacking
  private attack(): void {
    const a = this.def.attack;
    const now = this.scene.time.now;
    this.attackReadyAt = now + a.cooldownMs;
    this.state = 'attack';
    this.stateUntil = now + 230;
    // swings alternate, down and then back up, while they keep coming
    this.backswing = now - this.lastSwingAt < 650 && !this.backswing;
    this.anim(this.backswing ? 'attack2' : 'attack', false);
    const seq = ++this.attackSeq;
    const dir = this.facing;
    const chained = now - this.lastSwingAt < 650;
    this.lastSwingAt = now;
    // Brooklyn's combo: the third swing in quick succession is a power slash
    let power = false;
    if (this.def.perks?.combo || (this.def.id === 'floyd' && has('quake'))) {
      this.combo = chained ? this.combo + 1 : 1;
      if (this.combo >= 3) {
        power = true;
        this.combo = 0;
      }
    }
    if (a.kind === 'melee') {
      this.world.sfx(power ? 'smash' : this.def.id === 'floyd' ? 'hammer' : this.def.id === 'michael' ? 'chain' : 'sword');
      // step into the swing, unless that would be off a ledge
      if (this.onGround && '#ID='.includes(this.world.cellAt(this.x + dir * 26, this.y + 4))) this.body.setVelocityX(dir * (power ? 190 : 130));
      // the strike lands on the third frame, as the blade comes round
      this.scene.time.delayedCall(60, () => {
        if (!this.alive) return;
        const b = this.body;
        // tall enough to hit bats swooping at your head, and a little behind you too
        const long = this.def.id === 'michael' && has('longchain') ? 20 : 0;
        const reach = (power ? a.reach + 14 : a.reach) + long;
        if (long) this.world.fx('slash', this.x + dir * 46, this.y - 22, dir < 0);
        if (power && this.def.id === 'floyd') {
          this.world.fx('shockwave', this.x + dir * 34, this.y, dir < 0);
          this.world.hitEnemiesInRadius(this.x + dir * 30, this.y - 8, 60, 2, 200, 'special', `quake${seq}`, true);
          this.world.shake(0.01, 180);
        }
        if (power && this.def.id === 'brooklyn' && has('beam')) {
          this.world.spawnWave(this.x + dir * 26, this.y - 22, dir, a.damage, 'brooklyn');
          this.world.sfx('nova');
        }
        const area = new Phaser.Geom.Rectangle(dir > 0 ? b.right - 8 : b.left - reach, b.top - 18, reach + 8, b.height + 22);
        if (power) {
          this.world.fx('slash', this.x + dir * 32, this.y - 24, dir < 0);
          this.world.fx('spark', this.x + dir * 30, this.y - 22);
        }
        const r = this.world.hitEnemies(area, power ? a.damage * 2 : a.damage, power ? a.knockback * 1.6 : a.knockback, dir, 'melee', `atk${seq}`);
        if (r.hits === 0) return;
        // heavier weapons stop the world for longer and jolt the camera harder
        const heft = this.def.id === 'floyd' ? 1.7 : this.def.id === 'michael' ? 1.25 : 1;
        this.world.hitStop(power ? 120 : (r.kills > 0 ? 75 : 50) * heft);
        this.world.kick(dir, (power ? 7 : 3) * heft);
        if (power) this.world.shake(0.008, 140);
      });
    } else if (a.kind === 'ball') {
      // the kick connects on the second frame
      this.scene.time.delayedCall(70, () => {
        if (!this.alive) return;
        const blaze = has('blazer') && ++this.kicks % 3 === 0;
        this.world.spawnBall(this.x + dir * 12, this.y - 8, dir, blaze ? a.damage * 2 : a.damage, blaze ? a.reach * 1.35 : a.reach, blaze);
        this.world.sfx(blaze ? 'smash' : 'kick');
      });
    } else if (a.kind === 'arrow') {
      this.scene.time.delayedCall(90, () => {
        if (!this.alive) return;
        this.world.spawnArrow(this.x + dir * 14, this.y - 22, dir * a.reach, 0, a.damage, true, has('pierce'));
        this.world.sfx('arrow');
      });
      if (has('double')) this.scene.time.delayedCall(160, () => {
        if (!this.alive) return;
        this.world.spawnArrow(this.x + dir * 14, this.y - 25, dir * a.reach, 0, a.damage, true, true);
      });
    } else {
      this.scene.time.delayedCall(90, () => {
        if (!this.alive) return;
        this.world.spawnBolt(this.x + dir * 16, this.y - 28, dir, a.damage, a.reach);
        this.world.sfx('magic');
      });
      if (has('twin')) this.scene.time.delayedCall(210, () => {
        if (this.alive) this.world.spawnBolt(this.x + dir * 16, this.y - 38, dir, 1, a.reach);
      });
    }
  }

  private special(): void {
    const s = this.def.special;
    const now = this.scene.time.now;
    this.specialReadyAt = now + s.cooldownMs;
    this.state = 'special';
    this.anim('special', false);
    const dir = this.facing;
    const tag = `sp${++this.dashTag}`;
    switch (s.kind) {
      case 'shieldBash':
        this.stateUntil = now + 380;
        this.body.setVelocityY(Math.min(this.body.velocity.y, 0));
        this.world.sfx('shield');
        this.world.fx('dust', this.x, this.y);
        break;
      case 'groundSmash':
        this.stateUntil = now + 420;
        this.world.sfx('hammer');
        if (!this.onGround) {
          this.slamming = true;
          this.body.setVelocityY(560);
        } else {
          this.scene.time.delayedCall(220, () => this.finishSlam());
        }
        break;
      case 'arrowVolley':
        this.stateUntil = now + 320;
        this.scene.time.delayedCall(120, () => {
          if (!this.alive) return;
          for (let i = -2; i <= 2; i++) {
            const ang = i * 0.16;
            this.world.spawnArrow(this.x + dir * 14, this.y - 24, Math.cos(ang) * dir * 400, Math.sin(ang) * 400, this.def.attack.damage + 1, false, has('pierce'));
          }
          this.world.sfx('volley');
        });
        break;
      case 'hatTrick':
        this.stateUntil = now + 420;
        this.scene.time.delayedCall(110, () => {
          if (!this.alive) return;
          this.world.spawnHatTrick(this.x + dir * 12, this.y - 10, dir, this.def.attack.damage + 1, has('fivestar') ? 5 : 3);
          this.world.sfx('kick');
          this.world.shake(0.004, 120);
        });
        break;
      case 'lotusNova':
        this.stateUntil = now + 380;
        this.scene.time.delayedCall(150, () => {
          if (!this.alive) return;
          this.world.fx('ring-lotus', this.x, this.y - 22);
          const bloom = has('bloom');
          if (bloom) for (const d of [-46, 46]) this.world.fx('ring-lotus', this.x + d, this.y - 22);
          this.world.hitEnemiesInRadius(this.x, this.y - 22, bloom ? 138 : 92, 3, 200, 'special', tag);
          this.world.heal(bloom ? 2 : 1);
          this.world.sfx('nova');
          this.world.shake(0.004, 150);
        });
        break;
      case 'jabJabFury':
        this.stateUntil = now + (has('carnival') ? 1900 : 1200);
        this.furyTick = this.furyHits = 0;
        this.world.sfx('fury');
        break;
    }
    this.dashTag++;
    this.furyTag = tag;
  }

  private furyTag = '';

  private updateSpecial(now: number): void {
    const s = this.def.special.kind;
    if (s === 'shieldBash') {
      const b = this.body;
      const area = new Phaser.Geom.Rectangle(this.facing > 0 ? b.right - 6 : b.left - 14, b.top, 20, b.height);
      const r = this.world.hitEnemies(area, 2, 320, this.facing, 'special', this.furyTag);
      if (r.hits) this.world.shake(0.006, 100);
      if (Math.floor(now / 50) % 2) this.world.fx('dust', this.x - this.facing * 10, this.y);
    } else if (s === 'jabJabFury') {
      if (now >= this.furyTick) {
        this.furyTick = now + 160;
        // a fresh tag every tick so the whirl keeps hitting
        const r = this.world.hitEnemiesInRadius(this.x, this.y - 20, has('longchain') ? 62 : 50, 1, 220, 'special', `fury${now}`);
        const before = this.furyHits;
        this.furyHits += r.hits;
        // the crowd lifts him: three hits in one Fury is a heart, once
        if (has('carnival') && before < 3 && this.furyHits >= 3) this.world.heal(1);
        this.world.sfx('chain');
      }
      // keep the spin animation looping for the whole fury
      if (!this.anims.isPlaying) this.anim('special', false);
    }
  }

  private finishSlam(): void {
    this.slamming = false;
    if (!this.alive) return;
    this.world.fx('shockwave', this.x + 26, this.y);
    this.world.fx('shockwave', this.x - 26, this.y, true);
    this.world.hitEnemiesInRadius(this.x, this.y - 8, 110, 3, 260, 'special', `smash${this.scene.time.now}`, true);
    if (has('aftershock')) for (const d of [-1, 1]) this.world.spawnWave(this.x + d * 40, this.y - 8, d, 2, 'floyd');
    this.world.shake(0.012, 260);
    this.world.sfx('smash');
    this.stateUntil = this.scene.time.now + 200;
  }

  // ----------------------------------------------------------- damage
  /** Returns true if the hit landed. */
  /**
   * Can the shield take this hit? Brooklyn only: standing or running (not
   * mid-swing, hurt or using a special), facing where the hit comes from.
   */
  canBlock(fromX: number): boolean {
    if (!this.def.perks?.shield || this.state !== 'normal' || !this.alive) return false;
    const side = Math.sign(fromX - this.x);
    return side === 0 || side === this.facing;
  }

  /**
   * Take a hit. Returns true if it hurt. `unblockable` is for spikes,
   * shockwaves, things falling from above and the boss's charge.
   */
  hurt(amount: number, fromX: number, unblockable = false): boolean {
    if (!this.alive || this.invulnerable) return false;
    if (!unblockable && this.canBlock(fromX)) {
      const now = this.scene.time.now;
      this.lastBlockAt = now;
      // a short grace so one attack is not blocked and then lands next frame
      this.invulnUntil = now + 220;
      this.body.setVelocityX((this.x < fromX ? -1 : 1) * 120);
      this.world.sfx('shield');
      this.world.fx('spark', this.x + this.facing * 12, this.y - 20);
      if (has('riposte')) {
        const b = this.body;
        this.world.fx('slash', this.x + this.facing * 28, this.y - 22, this.facing < 0);
        this.world.hitEnemies(new Phaser.Geom.Rectangle(this.facing > 0 ? b.right - 8 : b.left - 44, b.top - 14, 52, b.height + 18), 2, 260, this.facing, 'special', `riposte${now}`);
        this.world.kick(this.facing, 3);
      }
      return false;
    }
    this.health = Math.max(0, this.health - amount);
    this.invulnUntil = this.scene.time.now + PHYSICS.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * 170, -230);
    this.slamming = false;
    this.body.setAllowGravity(!this.wasSwimming);
    if (this.health <= 0) {
      this.die();
    } else {
      this.state = 'hurt';
      this.stateUntil = this.scene.time.now + 320;
      this.anim('hurt', false);
      this.world.sfx('hurt');
    }
    return true;
  }

  die(): void {
    if (this.state === 'dead') return;
    this.state = 'dead';
    this.health = 0;
    this.anim('hurt', false);
    this.body.setVelocity(0, -320);
    this.body.checkCollision.none = true;
    this.setAlpha(1);
    this.world.sfx('die');
  }

  /** Bounce after landing on an enemy. Holding jump bounces higher. */
  bounce(high: boolean): void {
    this.body.setVelocityY(-(high ? PHYSICS.jumpVelocity * 0.95 : PHYSICS.stompBounce));
    this.jump.rising = high;
    // bouncing off an enemy gives the double jump back, so stomps can chain
    this.jump.airJumps = PHYSICS.airJumps;
  }

  respawn(x: number, y: number): void {
    this.riding = false;
    this.state = 'normal';
    this.health = this.maxHealth;
    this.body.checkCollision.none = false;
    this.body.reset(x, y);
    this.wasSwimming = false;
    this.wall = newWallState();
    this.leaping = false;
    this.steerLockUntil = this.flourishUntil = 0;
    this.waterDepth = null;
    this.body.setAllowGravity(true);
    this.slamming = false;
    this.invulnUntil = this.scene.time.now + 1500;
    this.specialReadyAt = 0;
    this.anim('idle', false);
  }
}
