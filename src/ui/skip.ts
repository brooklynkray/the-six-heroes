/** The SKIP button every film has, naming the key for whatever is being played with. */
import Phaser from 'phaser';
import { VIEW_W } from '../config';
import { inputMode } from '../systems/inputMode';
import { text } from './text';

const LABEL = { keys: 'SKIP (ESC)', touch: 'SKIP >>', pad: 'SKIP (B)' } as const;

export function addSkip(scene: Phaser.Scene, onSkip: () => void, depth = 60): Phaser.GameObjects.Container {
  const label = text(scene, 0, -4, LABEL[inputMode()], { font: 'ice', align: 'center' });
  const w = label.width + 18;
  const box = scene.add.rectangle(0, 0, w, 18, 0x0b0d26, 0.8).setStrokeStyle(1, 0x9fe3ff, 0.7).setInteractive({ useHandCursor: true });
  // easy to hit with a thumb: the button reaches well past what is drawn
  box.input!.hitArea.setTo(-24, -14, w + 48, 46);
  box.on('pointerup', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
    e.stopPropagation();
    onSkip();
  });
  return scene.add.container(VIEW_W - w / 2 - 8, 15, [box, label]).setDepth(depth);
}
