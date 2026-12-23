/** A chunky button for fingers and mice, as on the hero select screen. */
import type Phaser from 'phaser';
import { addPanel } from '../art/textures';
import { text } from './text';

export interface Button {
  set(label: string, on?: boolean): void;
  show(on: boolean): void;
}

export function button(scene: Phaser.Scene, x: number, y: number, w: number, label: string, fn: () => void, h = 28): Button {
  const b = scene.add.image(x, y, addPanel(scene, w, h, 0x2b2f5c)).setInteractive({ useHandCursor: true });
  const t = text(scene, x, y - 4, label, { font: 'gold', align: 'center' });
  b.on('pointerup', fn);
  b.on('pointerover', () => t.setFont('font'));
  b.on('pointerout', () => t.setFont('font-gold'));
  return {
    set: (s, on = true) => {
      t.setText(s.toUpperCase()).setAlpha(on ? 1 : 0.4);
      b.setAlpha(on ? 1 : 0.6);
    },
    show: (on) => {
      b.setVisible(on);
      t.setVisible(on);
    },
  };
}
