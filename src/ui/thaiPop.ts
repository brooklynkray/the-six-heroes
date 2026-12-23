import Phaser from 'phaser';
import type { ThaiPhrase } from '../art/thai';
import { DEPTH } from '../config';
import { text } from './text';
import { THAI_MEANING } from './thaiMeaning';

/** The words in Thai, how to say them, and what they mean, one under the other. */
export function thaiWords(scene: Phaser.Scene, phrase: ThaiPhrase, scale = 1): Phaser.GameObjects.Container {
  const { say, means } = THAI_MEANING[phrase];
  const img = scene.add.image(0, 0, `th-${phrase}`).setOrigin(0.5, 1).setScale(scale);
  const a = text(scene, 0, 3, say, { align: 'center', font: 'gold', scale });
  const b = text(scene, 0, 3 + 11 * scale, means, { align: 'center', scale });
  const w = Math.max(img.displayWidth, a.width, b.width) + 14;
  const top = -img.displayHeight - 5;
  const back = scene.add.rectangle(0, top, w, 21 * scale + 5 - top, 0x0b0d26, 0.78).setOrigin(0.5, 0).setStrokeStyle(1, 0xf4c542, 0.8);
  const c = scene.add.container(0, 0, [back, img, a, b]);
  return c.setSize(w, 21 * scale + 5 - top);
}

/** Sofia says something in Thai, right where she is. */
export function thaiPop(scene: Phaser.Scene, x: number, y: number, phrase: ThaiPhrase, holdMs = 1500): Phaser.GameObjects.Container {
  const view = scene.cameras.main.worldView;
  const c = thaiWords(scene, phrase);
  const half = c.width / 2 + 4;
  c.setPosition(Phaser.Math.Clamp(x, view.x + half, view.right - half), Math.max(view.y + 130, y)).setDepth(DEPTH.fx + 8).setScale(0.3);
  scene.tweens.add({ targets: c, scale: 1, duration: 200, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: c, y: c.y - 14, alpha: 0, delay: 200 + holdMs, duration: 350, onComplete: () => c.destroy() });
  return c;
}
