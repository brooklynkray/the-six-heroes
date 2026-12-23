import Phaser from 'phaser';
import { registerAllArt } from '../art/textures';
import { codeFrom } from '../net/wire';
import type { FilmPart } from './StoryScene';
import { VIEW_W, VIEW_H } from '../config';

/**
 * Draws every texture (all art is generated in code), then moves on. A small
 * loading bar shows while the art is built; on most devices it is instant.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    const g = this.add.graphics();
    g.fillStyle(0x0b0d26).fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle(0xf4c542).fillRect(VIEW_W / 2 - 60, VIEW_H / 2, 4, 4);
    // let the first frame paint before the heavier work
    this.time.delayedCall(30, () => {
      registerAllArt(this);
      const params = new URLSearchParams(location.search);
      // ?scene=select / ?play=michael / ?play=sofia&level=2 make testing quick
      const play = params.get('play');
      if (play) this.scene.start('game', { hero: play, level: Number(params.get('level') ?? 1) });
      // ?join=abc234 is an invitation from a friend
      else if (codeFrom(params.get('join') ?? '') || params.get('scene') === 'party') this.scene.start('party');
      else if (params.get('film')) {
        // ?film=2-intro plays one story film
        const [level, part] = params.get('film')!.split('-');
        this.scene.start('story', { level: Number(level), part: (part === 'outro' ? part : 'intro') as FilmPart, next: { scene: 'title' } });
      } else if (params.get('scene') === 'select') this.scene.start('select');
      else if (params.get('scene') === 'title') this.scene.start('title');
      else this.scene.start('movie');
    });
  }
}
