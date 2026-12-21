import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../systems/controls';
import { Menu } from '../ui/Menu';
import { text } from '../ui/text';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { settings, saveSettings } from '../systems/settings';
import { HEROES } from '../characters/definitions';
import type { RunStats } from './GameScene';
import { openSupport } from '../systems/support';

export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Victory or game over, with the run's stats and a best score. */
export class ResultScene extends Phaser.Scene {
  private controls!: Controls;
  private menu!: Menu;

  constructor() {
    super('result');
  }

  create(data: { won: boolean; stats: RunStats }): void {
    const { won, stats } = data;
    const def = HEROES[stats.hero];
    const best = settings().bestScore;
    const newBest = stats.score > best;
    if (newBest) saveSettings({ bestScore: stats.score });
    if (won && (settings().bestTimeMs === 0 || stats.timeMs < settings().bestTimeMs)) saveSettings({ bestTimeMs: stats.timeMs });

    this.add.image(0, 0, won ? 'bg-sky' : 'bg-dungeon').setOrigin(0).setAlpha(won ? 1 : 0.7);
    if (won) {
      this.add.particles(0, -10, 'dot-gold', {
        x: { min: 0, max: VIEW_W }, lifespan: 4000, speedY: { min: 40, max: 90 }, speedX: { min: -30, max: 30 },
        frequency: 40, scale: { min: 1, max: 2 }, rotate: { min: 0, max: 360 },
      });
    }
    this.add.image(VIEW_W / 2, VIEW_H / 2, addPanel(this, 420, 300));
    text(this, VIEW_W / 2, 26, won ? 'VICTORY!' : 'GAME OVER', { font: won ? 'gold' : 'white', scale: 3, align: 'center' });
    text(this, VIEW_W / 2, 56, won ? `${def.name} HAS SAVED THE FROZEN KINGDOM!` : `${def.name} WILL RISE AGAIN...`, { font: 'ice', align: 'center' });

    this.add.image(150, 132, `portrait-${def.id}`).setScale(1);
    const hero = this.add.sprite(150, 262, `hero-${def.id}`).setOrigin(0.5, 1).setScale(1.5);
    hero.play(won ? `${def.id}-special` : `${def.id}-hurt`);
    if (won) this.time.addEvent({ delay: 1400, loop: true, callback: () => hero.play(`${def.id}-special`) });

    const rows: [string, string][] = [
      ['SCORE', `${stats.score}`],
      ['COINS', `${stats.coins}`],
      ['GEMS', `${stats.gems}`],
      ['ENEMIES', `${stats.kills}`],
      ['SECRETS', `${stats.secrets} / ${stats.secretsTotal}`],
      ['TIME', formatTime(stats.timeMs)],
    ];
    rows.forEach(([k, v], i) => {
      const y = 86 + i * 18;
      const a = text(this, 236, y, k, { font: 'gold' }).setAlpha(0);
      const b = text(this, 500, y, v, { align: 'right' }).setAlpha(0);
      this.tweens.add({ targets: [a, b], alpha: 1, delay: 200 + i * 160, duration: 200, onStart: () => audio.sfx('coin') });
    });
    if (newBest) {
      const nb = text(this, 368, 200, 'NEW BEST SCORE!', { font: 'gold', align: 'center' });
      this.tweens.add({ targets: nb, alpha: 0.3, yoyo: true, repeat: -1, duration: 300 });
    }

    this.menu = new Menu(this, VIEW_W / 2, 252, [
      { label: 'PLAY AGAIN', onSelect: () => this.scene.start('game', { hero: stats.hero }) },
      { label: 'CHOOSE ANOTHER HERO', onSelect: () => this.scene.start('select') },
      { label: 'TITLE SCREEN', onSelect: () => this.scene.start('title') },
    ], { gap: 18 });
    if (won) {
      // a small, optional thank-you link
      const sup = text(this, VIEW_W / 2, VIEW_H - 14, 'ENJOYED IT? BUY ME A COFFEE', { font: 'ice', align: 'center' }).setAlpha(0.85);
      sup.setInteractive({ useHandCursor: true });
      sup.on('pointerover', () => sup.setFont('font-gold'));
      sup.on('pointerout', () => sup.setFont('font-ice'));
      sup.on('pointerup', () => openSupport());
    }
    this.controls = new Controls(this);
    this.cameras.main.fadeIn(500);
    audio.playMusic(won ? 'title' : null);
    if (won) audio.sfx('victory');
  }

  update(): void {
    this.controls.update();
    this.menu.update(this.controls);
  }
}
