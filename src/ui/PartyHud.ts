/**
 * What the screen shows when you play with friends: the race strip along the
 * top, an arrow to anybody you cannot see, the count to GO, and the buttons
 * to shout with.
 */
import Phaser from 'phaser';
import { DEPTH, VIEW_H, VIEW_W } from '../config';
import { HERO_ORDER, type HeroId } from '../characters/definitions';
import type { GameScene } from '../scenes/GameScene';
import { nameOf, PARTY_COLOURS, type Mates } from '../systems/Mates';
import { inputMode } from '../systems/inputMode';
import { SHOUT_KINDS, SHOUT_LABELS } from '../story/shouts';
import { audio } from '../audio/Audio';
import { formatTime, text } from './text';

const STRIP = { x0: 236, x1: 404, y: 24 };
type Head = { box: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image; hero: HeroId };

/** A tiny face in a coloured frame. */
function head(scene: Phaser.Scene, hero: HeroId, colour: number): Head {
  const img = scene.add.image(0, 1, `portrait-${hero}`).setScale(0.17).setCrop(8, 8, 64, 66);
  const box = scene.add.container(0, 0, [scene.add.rectangle(0, 0, 15, 15, 0x0b0d26, 0.9).setStrokeStyle(1, colour), img]);
  return { box, img, hero };
}

export class PartyHud {
  private clock: Phaser.GameObjects.BitmapText;
  private count: Phaser.GameObjects.BitmapText;
  private wait: Phaser.GameObjects.BitmapText;
  private heads = new Map<string, Head>();
  private arrows = new Map<string, Head & { tip: Phaser.GameObjects.Triangle }>();
  private button: Phaser.GameObjects.Container;
  private panel: Phaser.GameObjects.Container;
  private strip: Phaser.GameObjects.Container;
  private notice: Phaser.GameObjects.BitmapText;
  private noticeBack: Phaser.GameObjects.Rectangle;
  private waitBack: Phaser.GameObjects.Rectangle;
  private lastCount = '';
  private takenNow = '';

  constructor(private scene: Phaser.Scene, private g: GameScene, private m: Mates) {
    const s = scene;
    this.strip = s.add.container(0, 0).setDepth(DEPTH.hud);
    this.strip.add(s.add.rectangle(STRIP.x0, STRIP.y, STRIP.x1 - STRIP.x0, 3, 0x0b0d26, 0.8).setOrigin(0, 0.5).setStrokeStyle(1, 0xf4c542, 0.6));
    this.strip.add([s.add.rectangle(STRIP.x1 + 3, STRIP.y - 4, 1, 14, 0xffffff), s.add.triangle(STRIP.x1 + 8, STRIP.y - 7, 0, 0, 9, 3, 0, 7, 0xe8344a)]);
    this.clock = text(s, STRIP.x0 - 12, STRIP.y - 3, '0:00', { font: 'gold', align: 'right' });
    this.strip.add(this.clock);
    this.count = text(s, VIEW_W / 2, 222, '', { font: 'gold', scale: 7 }).setOrigin(0.5).setDepth(DEPTH.hud + 15);
    this.waitBack = s.add.rectangle(VIEW_W / 2, 222, 10, 10, 0x0b0d26, 0.88).setStrokeStyle(1, 0xf4c542).setDepth(DEPTH.hud + 14).setVisible(false);
    this.wait = text(s, VIEW_W / 2, 222, '', { font: 'ice', scale: 2, align: 'center' }).setOrigin(0.5).setCenterAlign().setDepth(DEPTH.hud + 15);

    // clear of the heroes, above the shout button
    this.noticeBack = s.add.rectangle(VIEW_W / 2, 304, 10, 18, 0x0b0d26, 0.88).setOrigin(0.5).setStrokeStyle(1, 0xf4c542).setDepth(DEPTH.hud + 5).setVisible(false);
    this.notice = text(s, VIEW_W / 2, 304, '', { font: 'gold', align: 'center' }).setOrigin(0.5).setDepth(DEPTH.hud + 6);

    // a speech bubble to tap, and what it opens
    const touch = inputMode() === 'touch';
    const face = s.add.rectangle(0, 0, 54, 20, 0x0b0d26, 0.6).setStrokeStyle(1, 0xffffff, 0.7).setInteractive({ useHandCursor: true });
    face.input!.hitArea.setTo(-10, -12, 74, 44);
    this.button = s.add.container(VIEW_W / 2, VIEW_H - 18, [face, s.add.triangle(-8, 13, 0, 0, 8, 0, 2, 6, 0xffffff, 0.7), text(s, 0, -4, touch ? 'SHOUT' : 'T:SHOUT', { align: 'center' })]).setDepth(DEPTH.hud + 7).setAlpha(0.75);
    face.on('pointerdown', () => this.toggle());
    this.panel = s.add.container(VIEW_W / 2, VIEW_H - 34).setDepth(DEPTH.hud + 8).setVisible(false);
    SHOUT_KINDS.forEach((k, i) => {
      const x = i % 2 ? 43 : -43;
      const y = i < 2 ? -14 : 14;
      const b = s.add.rectangle(x, y, 84, 26, 0x0b0d26, 0.9).setStrokeStyle(1, 0xf4c542).setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => { if (m.shouting) m.shout(i); });
      this.panel.add([b, text(s, x, y - 4, touch ? SHOUT_LABELS[k] : `${i + 1} ${SHOUT_LABELS[k]}`, { align: 'center' })]);
    });
    s.input.keyboard?.on('keydown-T', () => this.toggle());
  }

  private toggle(): void {
    if (this.g.levelDone || this.g.menuOpen || this.m.holding) return;
    this.m.shouting = !this.m.shouting;
    audio.sfx('menuMove');
    if (!this.m.shouting) return;
    const since = this.scene.time.now;
    this.scene.time.delayedCall(4500, () => { if (this.m.shouting && this.scene.time.now - since >= 4400) this.m.shouting = false; });
  }

  /** Heroes a friend is playing: their face takes that friend's colour. */
  markFaces(faces: { img: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Rectangle }[]): void {
    const taken = this.m.party.taken;
    const friends = this.m.party.friends.filter((f) => f.way !== 'gone');
    faces.forEach((f, i) => {
      const who = friends[taken.indexOf(HERO_ORDER[i])];
      const me = this.g.player.def.id === HERO_ORDER[i];
      if (who && !me) f.ring.setStrokeStyle(2, PARTY_COLOURS[who.n], 1);
      else if (!me) f.ring.setStrokeStyle(1, 0x5f6f95, 0.8);
      f.img.setAlpha(me ? 1 : who ? 0.25 : 0.6);
    });
  }

  update(quiet: boolean, faces: Parameters<PartyHud['markFaces']>[0]): void {
    const { m, g } = this;
    this.counting();
    this.strip.setVisible(!quiet);
    this.button.setVisible(!quiet && !m.shouting && !m.holding && !g.levelDone);
    this.panel.setVisible(!quiet && m.shouting && !g.levelDone);
    if (quiet || g.levelDone) {
      for (const a of this.arrows.values()) {
        a.box.setVisible(false);
        a.tip.setVisible(false);
      }
      return;
    }
    this.clock.setText(formatTime(m.clock));
    const everyone = m.party.everyone;
    const taken = m.party.taken.join();
    if (taken !== this.takenNow) {
      this.takenNow = taken;
      this.markFaces(faces);
    }
    for (const f of everyone) {
      const me = f.id === m.party.me;
      const hero = me ? g.player.def.id : m.party.tracks.get(f.id)?.last?.hero ?? f.hero;
      let h = this.heads.get(f.id);
      if (!h) {
        h = head(this.scene, hero, PARTY_COLOURS[f.n]);
        this.strip.add(h.box);
        this.heads.set(f.id, h);
      }
      this.swap(h, hero);
      const at = me ? m.progress : f.status.phase === 'done' && f.status.won ? 1 : m.party.tracks.get(f.id)?.last?.at ?? f.status.at;
      const x = STRIP.x0 + (STRIP.x1 - STRIP.x0) * at;
      h.box.setPosition(h.box.x ? Phaser.Math.Linear(h.box.x, x, 0.15) : x, STRIP.y).setAlpha(f.way === 'gone' ? 0.35 : 1);
      if (me) this.strip.bringToTop(h.box);
      else this.point(f.id, hero, PARTY_COLOURS[f.n]);
    }
    for (const [id, h] of this.heads) {
      if (everyone.some((f) => f.id === id)) continue;
      h.box.destroy();
      this.heads.delete(id);
      const a = this.arrows.get(id);
      a?.box.destroy();
      a?.tip.destroy();
      this.arrows.delete(id);
    }
  }

  private swap(h: Head, hero: HeroId): void {
    if (h.hero === hero) return;
    h.hero = hero;
    h.img.setTexture(`portrait-${hero}`).setCrop(8, 8, 64, 66);
  }

  /** At the edge of the screen, towards a friend who is off it. */
  private point(id: string, hero: HeroId, colour: number): void {
    let a = this.arrows.get(id);
    if (!a) {
      const h = head(this.scene, hero, colour);
      h.box.setDepth(DEPTH.hud - 1);
      a = { ...h, tip: this.scene.add.triangle(0, 0, 0, 0, 9, 5, 0, 10, colour).setDepth(DEPTH.hud - 1) };
      this.arrows.set(id, a);
    }
    this.swap(a, hero);
    const at = this.m.spot(id);
    const v = this.g.cameras.main.worldView;
    const off = !!at && !v.contains(at.x, at.y);
    a.box.setVisible(off);
    a.tip.setVisible(off);
    if (!at || !off) return;
    const x = Phaser.Math.Clamp(((at.x - v.x) / v.width) * VIEW_W, 28, VIEW_W - 28);
    // clear of the HUD above and the thumbs below
    const y = Phaser.Math.Clamp(((at.y - v.y) / v.height) * VIEW_H, 132, VIEW_H - 124);
    const turn = Math.atan2(((at.y - v.y) / v.height) * VIEW_H - y, ((at.x - v.x) / v.width) * VIEW_W - x);
    a.box.setPosition(x, y);
    a.tip.setPosition(x + Math.cos(turn) * 16, y + Math.sin(turn) * 16).setRotation(turn);
  }

  private counting(): void {
    const { m } = this;
    const left = m.goAt ? m.goAt - Date.now() : Infinity;
    let say = '';
    if (m.holding && m.goAt) say = `${Math.max(1, Math.ceil(left / 1000))}`;
    else if (!m.holding && left > -900) say = 'GO!';
    if (say !== this.lastCount) {
      this.lastCount = say;
      this.count.setText(say);
      if (say) {
        this.scene.tweens.add({ targets: this.count, scale: { from: 12, to: 7 }, alpha: { from: 0.2, to: 1 }, duration: 180, ease: 'Quad.easeOut' });
        audio.sfx(say === 'GO!' ? 'sting' : 'menuSelect');
      }
    }
    const missing = m.holding && !m.goAt ? m.party.friends.filter((f) => (f.status.phase === 'lobby' || f.status.phase === 'film') && f.way !== 'gone') : null;
    this.notice.setText(m.notice);
    this.noticeBack.setVisible(!!m.notice).setSize(this.notice.width + 16, 18);
    this.wait.setText(!missing ? '' : missing.length ? `WAITING FOR ${missing.map(nameOf).join(' AND ')}...${missing.some((f) => f.status.phase === 'film') ? '\nSTILL WATCHING THE STORY' : ''}` : 'GET READY...');
    this.waitBack.setVisible(!!missing).setSize(this.wait.width + 24, this.wait.height + 14).setOrigin(0.5);
  }
}
