/**
 * A vertical list of menu options that works with keyboard, gamepad and
 * touch. Items can be plain actions or left/right adjustable values.
 */
import Phaser from 'phaser';
import type { Controls } from '../systems/controls';
import { audio } from '../audio/Audio';
import { text } from './text';
import { DEPTH } from '../config';

export interface MenuItem {
  label: string | (() => string);
  onSelect?: () => void;
  /** For sliders and toggles: called with -1 or +1. */
  onAdjust?: (dir: -1 | 1) => void;
}

export class Menu {
  private scene: Phaser.Scene;
  private items: MenuItem[];
  private labels: Phaser.GameObjects.BitmapText[] = [];
  private cursor: Phaser.GameObjects.BitmapText;
  private index = 0;
  private gap: number;
  private scale: number;
  enabled = true;

  constructor(scene: Phaser.Scene, x: number, y: number, items: MenuItem[], opts: { gap?: number; scale?: number; depth?: number } = {}) {
    this.scene = scene;
    this.items = items;
    this.gap = opts.gap ?? 18;
    this.scale = opts.scale ?? 1;
    const depth = opts.depth ?? DEPTH.hud + 10;
    items.forEach((it, i) => {
      const t = text(scene, x, y + i * this.gap, this.labelOf(it), { align: 'center', scale: this.scale, depth });
      t.setInteractive({ useHandCursor: true });
      // generous hit area for fingers
      t.input!.hitArea.setTo(-20, -6, t.width / this.scale + 40, t.height / this.scale + 12);
      t.on('pointerover', () => this.select(i));
      t.on('pointerup', (p: Phaser.Input.Pointer) => {
        this.select(i);
        if (it.onAdjust && !it.onSelect) {
          // tap left half to lower, right half to raise
          it.onAdjust(p.x < t.x ? -1 : 1);
          this.refresh();
        } else this.activate();
      });
      this.labels.push(t);
    });
    this.cursor = text(scene, 0, 0, '>', { font: 'gold', scale: this.scale, depth });
    this.refresh();
  }

  private labelOf(it: MenuItem): string {
    return (typeof it.label === 'function' ? it.label() : it.label).toUpperCase();
  }

  select(i: number): void {
    if (i === this.index) return;
    this.index = i;
    audio.sfx('menuMove');
    this.refresh();
  }

  refresh(): void {
    this.labels.forEach((t, i) => {
      t.setText(this.labelOf(this.items[i]));
      t.setFont(i === this.index ? 'font-gold' : 'font');
    });
    const cur = this.labels[this.index];
    this.cursor.setPosition(cur.x - cur.width / 2 - 12 * this.scale, cur.y);
    const bob = Math.sin(this.scene.time.now / 120) * 2;
    this.cursor.x += bob;
  }

  private activate(): void {
    const it = this.items[this.index];
    if (it.onSelect) {
      audio.sfx('menuSelect');
      it.onSelect();
    } else if (it.onAdjust) {
      it.onAdjust(1);
      this.refresh();
    }
  }

  update(c: Controls): void {
    if (!this.enabled) return;
    if (c.pressed('up')) this.select((this.index + this.items.length - 1) % this.items.length);
    if (c.pressed('down')) this.select((this.index + 1) % this.items.length);
    const it = this.items[this.index];
    if (it.onAdjust && (c.pressed('left') || c.pressed('right'))) {
      it.onAdjust(c.pressed('left') ? -1 : 1);
      audio.sfx('menuMove');
      this.refresh();
    }
    if (c.pressed('confirm') || (c.pressed('attack') && !c.pressed('confirm'))) this.activate();
    // animate the cursor
    const cur = this.labels[this.index];
    this.cursor.x = cur.x - cur.width / 2 - 12 * this.scale + Math.sin(this.scene.time.now / 120) * 2;
  }

  destroy(): void {
    this.labels.forEach((l) => l.destroy());
    this.cursor.destroy();
  }
}
