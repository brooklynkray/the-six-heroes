/**
 * On-screen controls for phones and tablets.
 *
 * Touches are read straight from the browser (touchstart/move/end), not
 * polled once a frame, so:
 *  - a quick tap always counts, even if it starts and ends between frames;
 *  - any number of fingers work at once (run right AND jump);
 *  - the whole screen is used, including the black bars beside the game on
 *    wide phones, which is where thumbs naturally rest.
 *
 * The left part of the screen is the move pad (left half / right half, and a
 * thumb can rock or slide between them). The right part belongs to JUMP, HIT
 * and POW: a touch goes to whichever button is nearest, so there are no dead
 * gaps between them. The drawn buttons just show where things are.
 */
import Phaser from 'phaser';
import { virtualPad, virtualTaps, type Action } from '../systems/controls';
import { VIEW_W, VIEW_H, DEPTH } from '../config';

const W = VIEW_W;
const H = VIEW_H;
import { text } from './text';

import { BUTTONS, actionAt, TOUCH_PAUSE } from './touchZones';

export { TOUCH_PAUSE };

export class TouchControls {
  private scene: Phaser.Scene;
  private gfx: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.BitmapText[] = [];
  private teamLabel: Phaser.GameObjects.BitmapText | null = null;
  /** finger id -> what it is pressing */
  private fingers = new Map<number, Action | null>();
  private enabled = true;
  private canvas: HTMLCanvasElement;
  private readonly onTouch = (e: TouchEvent) => this.handle(e);

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.canvas = scene.game.canvas;
    this.gfx = scene.add.graphics().setDepth(DEPTH.hud + 5).setScrollFactor(0);
    for (const b of BUTTONS) {
      if (!b.label) continue;
      const t = text(scene, b.x, b.y - 4, b.label, { align: 'center', depth: DEPTH.hud + 6 });
      t.setScrollFactor(0).setAlpha(0.9);
      this.labels.push(t);
      if (b.action === 'team') this.teamLabel = t;
    }
    const opts: AddEventListenerOptions = { passive: false };
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) window.addEventListener(type, this.onTouch as EventListener, opts);
    this.draw();
  }

  /** Turn off while a menu is open so taps there do not also move the hero. */
  setEnabled(on: boolean): void {
    if (on === this.enabled) return;
    this.enabled = on;
    this.fingers.clear();
    this.apply();
    this.gfx.setAlpha(on ? 1 : 0.3);
    this.labels.forEach((l) => l.setAlpha(on ? 0.9 : 0.25));
  }

  /** The six-hero strike is charged, so its button is showing. */
  private get teamReady(): boolean {
    return !!this.scene.registry.get('teamReady');
  }

  private toGame(t: Touch): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((t.clientX - r.left) / r.width) * W, y: ((t.clientY - r.top) / r.height) * H };
  }

  private handle(e: TouchEvent): void {
    if (!this.enabled) return;
    const ending = e.type === 'touchend' || e.type === 'touchcancel';
    for (const t of Array.from(e.changedTouches)) {
      if (ending) {
        this.fingers.delete(t.identifier);
        continue;
      }
      const p = this.toGame(t);
      const a = actionAt(p.x, p.y, this.teamReady);
      const before = this.fingers.get(t.identifier);
      this.fingers.set(t.identifier, a);
      // a new press (finger down, or slid onto a different button) always counts
      if (a && a !== before) virtualTaps.add(a);
    }
    // stop the page from scrolling, zooming or long-press selecting while playing
    if (e.cancelable && e.type !== 'touchend') e.preventDefault();
    this.apply();
  }

  private apply(): void {
    const on = new Set(this.fingers.values());
    for (const b of BUTTONS) virtualPad[b.action] = this.enabled && on.has(b.action);
  }

  update(): void {
    this.draw();
  }

  private draw(): void {
    const g = this.gfx;
    g.clear();
    this.teamLabel?.setVisible(this.teamReady);
    for (const b of BUTTONS) {
      if (b.action === 'team' && !this.teamReady) continue;
      const on = virtualPad[b.action];
      g.fillStyle(on ? b.tint : 0x0b0d26, on ? 0.5 : 0.38);
      g.fillCircle(b.x, b.y, b.r);
      g.lineStyle(2, b.tint, on ? 1 : 0.6);
      g.strokeCircle(b.x, b.y, b.r);
      g.fillStyle(0xffffff, on ? 1 : 0.85);
      if (b.action === 'left') g.fillTriangle(b.x - 14, b.y, b.x + 9, b.y - 14, b.x + 9, b.y + 14);
      if (b.action === 'right') g.fillTriangle(b.x + 14, b.y, b.x - 9, b.y - 14, b.x - 9, b.y + 14);
      if (b.action === 'pause') {
        g.fillRect(b.x - 5, b.y - 6, 3, 12);
        g.fillRect(b.x + 2, b.y - 6, 3, 12);
      }
    }
    // POW glows when the special is charged
    const pulse = 0.5 + 0.5 * Math.sin(this.scene.time.now / 120);
    for (const b of BUTTONS) {
      const ready = b.action === 'special' ? !!this.scene.registry.get('powReady') : b.action === 'team' && this.teamReady;
      if (!ready) continue;
      g.lineStyle(3, b.tint, 0.5 + pulse * 0.5);
      g.strokeCircle(b.x, b.y, b.r + 3 + pulse * 2);
    }
  }

  destroy(): void {
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) window.removeEventListener(type, this.onTouch as EventListener);
    this.fingers.clear();
    for (const b of BUTTONS) virtualPad[b.action] = false;
    this.gfx.destroy();
    this.labels.forEach((l) => l.destroy());
  }
}
