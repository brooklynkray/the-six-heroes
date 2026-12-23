/** A little speech bubble over somebody's head. Place the container at their feet; it goes away by itself. */
import Phaser from 'phaser';
import { DEPTH } from '../config';
import { text, wrap } from './text';

export function speechBubble(scene: Phaser.Scene, x: number, y: number, line: string, edge = 0xf4f0ff): Phaser.GameObjects.Container {
  const msg = wrap(line.toUpperCase(), 20);
  const lines = msg.split('\n');
  const w = Math.max(...lines.map((l) => l.length)) * 6 + 9;
  const h = lines.length * 10 + 5;
  const c = scene.add.container(x, y).setDepth(DEPTH.decorFront + 6);
  c.add(scene.add.rectangle(0, -58 - h / 2, w, h, 0x0b0d26, 0.88).setStrokeStyle(1, edge, 0.9));
  c.add(scene.add.triangle(0, -55, 0, 0, 8, 0, 4, 6, edge, 0.9));
  c.add(text(scene, 0, -54 - h, msg, { align: 'center' }));
  c.setScale(0.4);
  scene.tweens.add({ targets: c, scale: 1, duration: 130, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: c, alpha: 0, delay: 1500 + msg.length * 28, duration: 200, onComplete: () => c.destroy() });
  return c;
}
