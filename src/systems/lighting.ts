/**
 * Light and dark. A sheet of shadow lies over the world, and everything that
 * glows cuts a hole in it: torches, beacons, spells, burning footballs, and a
 * little around the heroes so nobody is ever lost.
 *
 * Every glow in the game is an image whose texture is called "glow-...", so
 * this finds its lamps by itself: whatever adds a glow lights up the room.
 * The sheet is drawn at half size, which is plenty for something this soft.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H, DEPTH } from '../config';

const HALF = 0.5;
/** shadow sits over the world but under sparks, damage numbers and signs */
const SHADE_DEPTH = DEPTH.fx - 1;
/** slower than this for a few seconds, and the shadows are switched off for good */
const TOO_SLOW_FPS = 42;

type Glow = Phaser.GameObjects.Image;

export class Lighting {
  private scene: Phaser.Scene;
  private sheet: Phaser.GameObjects.RenderTexture;
  /** one brush for each light, kept and reused: they are all drawn in a single go */
  private brushes: Phaser.GameObjects.Image[] = [];
  private glows = new Set<Glow>();
  private flashUntil = 0;
  private slowFor = 0;
  private level = 0;
  enabled = true;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    Lighting.makeBrush(scene);
    this.sheet = scene.add.renderTexture(0, 0, VIEW_W * HALF, VIEW_H * HALF).setOrigin(0).setScale(1 / HALF).setScrollFactor(0).setDepth(SHADE_DEPTH);
    const add = (o: Phaser.GameObjects.GameObject) => {
      const img = o as Glow;
      if (img.texture?.key.startsWith('glow-')) this.glows.add(img);
    };
    const remove = (o: Phaser.GameObjects.GameObject) => this.glows.delete(o as Glow);
    scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, add);
    scene.events.on(Phaser.Scenes.Events.REMOVED_FROM_SCENE, remove);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, add);
      scene.events.off(Phaser.Scenes.Events.REMOVED_FROM_SCENE, remove);
      this.glows.clear();
      this.brushes.forEach((b) => b.destroy());
    });
  }

  /** A white disc that fades out: full light in the middle, none at the rim. */
  private static makeBrush(scene: Phaser.Scene): void {
    if (scene.textures.exists('light-brush')) return;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    scene.textures.addCanvas('light-brush', c);
  }

  /** Lightning: for a moment there are no shadows at all. */
  flash(ms: number): void {
    this.flashUntil = this.scene.time.now + ms;
  }

  /**
   * Draw this frame's shadow. `dark` is how deep it is (0-1); `extra` are
   * lights that are not glows: the heroes, bosses, anything that must be seen.
   */
  update(dark: number, colour: number, extra: readonly { x: number; y: number; r: number; power?: number }[], dtMs: number): void {
    if (!this.enabled) return;
    // a phone that can't keep up is better off without
    const fps = this.scene.game.loop.actualFps;
    this.slowFor = fps < TOO_SLOW_FPS ? this.slowFor + dtMs : 0;
    if (this.slowFor > 4000) {
      this.enabled = false;
      this.sheet.setVisible(false);
      return;
    }
    const now = this.scene.time.now;
    const want = now < this.flashUntil ? 0 : dark;
    this.level = Phaser.Math.Linear(this.level, want, want < this.level ? 0.5 : 0.06);
    this.sheet.setVisible(this.level > 0.02);
    if (!this.sheet.visible) return;
    const view = this.scene.cameras.main.worldView;
    this.sheet.clear();
    this.sheet.fill(colour, this.level);
    let n = 0;
    const cut = (x: number, y: number, r: number, power: number) => {
      if (x + r < view.x || x - r > view.right || y + r < view.y || y - r > view.bottom) return;
      const brush = (this.brushes[n] ??= this.scene.make.image({ key: 'light-brush', add: false }));
      n++;
      brush.setPosition((x - view.x) * HALF, (y - view.y) * HALF).setScale((r * HALF) / 64).setAlpha(Math.min(1, power));
    };
    for (const g of this.glows) {
      if (!g.visible || g.alpha < 0.05 || g.scrollFactorX !== 1) continue;
      // flames are never quite still
      const flicker = 1 + Math.sin(now / 90 + g.x) * 0.03 + Math.sin(now / 37 + g.y) * 0.02;
      cut(g.x, g.y, Math.max(40, g.displayWidth * 0.95) * flicker, 0.55 + g.alpha * 0.4);
    }
    for (const e of extra) cut(e.x, e.y, e.r, e.power ?? 1);
    if (n) this.sheet.erase(this.brushes.slice(0, n));
  }
}
