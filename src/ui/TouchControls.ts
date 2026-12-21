/**
 * On-screen controls for phones and tablets. Each frame we look at every
 * finger currently down and light up the buttons under them, so sliding a
 * thumb from left to right just works and several fingers can press at once.
 * Buttons sit in the bottom corners, away from the middle of the action.
 */
import Phaser from 'phaser';
import { virtualPad, type Action } from '../systems/controls';
import { VIEW_W, VIEW_H, DEPTH } from '../config';
import { text } from './text';

interface Btn {
  action: Action;
  x: number;
  y: number;
  r: number;
  label: string;
  gfx: Phaser.GameObjects.Graphics;
  tint: number;
}

export class TouchControls {
  private scene: Phaser.Scene;
  private buttons: Btn[] = [];
  private visible = true;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.input.addPointer(4);
    const H = VIEW_H;
    const W = VIEW_W;
    const defs: [Action, number, number, number, string, number][] = [
      ['left', 52, H - 50, 32, '<', 0xffffff],
      ['right', 130, H - 50, 32, '>', 0xffffff],
      ['jump', W - 56, H - 62, 34, 'JUMP', 0x9fe3ff],
      ['attack', W - 132, H - 40, 27, 'HIT', 0xffd86a],
      ['special', W - 118, H - 112, 23, 'POW', 0xff8ac8],
      ['pause', W - 26, 58, 16, 'II', 0xffffff],
    ];
    for (const [action, x, y, r, label, tint] of defs) {
      const gfx = scene.add.graphics().setDepth(DEPTH.hud + 5).setScrollFactor(0);
      const b: Btn = { action, x, y, r, label, gfx, tint };
      this.buttons.push(b);
      const t = text(scene, x, y - 4, label, { align: 'center', depth: DEPTH.hud + 6 });
      t.setScrollFactor(0).setAlpha(0.85);
      if (label.length > 2) t.setScale(1);
      else t.setScale(2).setY(y - 8);
    }
    this.draw(new Set());
  }

  setVisible(v: boolean): void {
    this.visible = v;
    for (const b of this.buttons) b.gfx.setVisible(v);
    if (!v) this.release();
  }

  release(): void {
    for (const b of this.buttons) virtualPad[b.action] = false;
  }

  update(): void {
    if (!this.visible) return;
    const active = new Set<Action>();
    const pointers = this.scene.input.manager.pointers;
    for (const p of pointers) {
      if (!p.isDown) continue;
      // The left/right pair works as one strip, so a thumb can rock between them.
      const left = this.buttons[0];
      const right = this.buttons[1];
      if (p.y > left.y - 60 && p.x < right.x + 50) {
        active.add(p.x < (left.x + right.x) / 2 ? 'left' : 'right');
        continue;
      }
      for (const b of this.buttons) {
        if (b.action === 'left' || b.action === 'right') continue;
        if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 10) active.add(b.action);
      }
    }
    for (const b of this.buttons) virtualPad[b.action] = active.has(b.action);
    this.draw(active);
  }

  private draw(active: Set<Action>): void {
    for (const b of this.buttons) {
      const on = active.has(b.action);
      b.gfx.clear();
      b.gfx.fillStyle(on ? b.tint : 0x0b0d26, on ? 0.45 : 0.32);
      b.gfx.fillCircle(b.x, b.y, b.r);
      b.gfx.lineStyle(2, b.tint, on ? 0.95 : 0.55);
      b.gfx.strokeCircle(b.x, b.y, b.r);
    }
  }

  destroy(): void {
    this.release();
    for (const b of this.buttons) b.gfx.destroy();
  }
}
