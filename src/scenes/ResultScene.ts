import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../systems/controls';
import { Menu, type MenuItem } from '../ui/Menu';
import { text, formatTime } from '../ui/text';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { settings, saveSettings } from '../systems/settings';
import { HEROES } from '../characters/definitions';
import type { RunStats } from './GameScene';
import { openSupport } from '../systems/support';
import { STAR, starsFor } from '../systems/stars';
import { loadRun } from '../systems/runSave';
import { withFilm } from './StoryScene';
import { levelDef, LEVELS } from '../levels';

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
    const n = stats.level;
    const earned = won ? starsFor(stats) : 0;
    const oldTime = settings().times[n];
    const newTime = won && (!oldTime || stats.timeMs < oldTime);
    if (won) {
      const solo = settings().solo[n] ?? [];
      saveSettings({
        stars: { ...settings().stars, [n]: (settings().stars[n] ?? 0) | earned },
        times: newTime ? { ...settings().times, [n]: stats.timeMs } : settings().times,
        solo: stats.solo && !solo.includes(stats.solo) ? { ...settings().solo, [n]: [...solo, stats.solo] } : settings().solo,
      });
    }
    const theme = levelDef(stats.level).theme;
    const next = won && !stats.lastLevel ? levelDef(stats.level + 1) : null;
    if (next && settings().unlocked < next.n) saveSettings({ unlocked: next.n });

    this.add.image(0, 0, won ? (stats.lastLevel ? 'bg-dawn' : theme.sky) : theme.inside).setOrigin(0).setAlpha(won ? 1 : 0.7);
    if (won) {
      this.add.particles(0, -10, 'dot-gold', {
        x: { min: 0, max: VIEW_W }, lifespan: 4000, speedY: { min: 40, max: 90 }, speedX: { min: -30, max: 30 },
        frequency: 40, scale: { min: 1, max: 2 }, rotate: { min: 0, max: 360 },
      });
    }
    this.add.image(VIEW_W / 2, VIEW_H / 2, addPanel(this, 420, 300));
    text(this, VIEW_W / 2, 26, won ? 'VICTORY!' : 'GAME OVER', { font: won ? 'gold' : 'white', scale: 3, align: 'center' });
    text(this, VIEW_W / 2, 56, won ? `${def.name} ${theme.victory}` : `${def.name} WILL RISE AGAIN...`, { font: 'ice', align: 'center' });

    this.add.image(150, 132, `portrait-${def.id}`).setScale(1);
    const hero = this.add.sprite(150, 262, `hero-${def.id}`).setOrigin(0.5, 1).setScale(1.5);
    hero.play(won ? `${def.id}-cheer` : `${def.id}-hurt`);

    const rows: [string, string][] = [
      ['SCORE', `${stats.score}`],
      [theme.coin.name, `${stats.coins}`],
      ['GEMS', `${stats.gems}`],
      ['ENEMIES', `${stats.kills}`],
      ['SECRETS', `${stats.secrets} / ${stats.secretsTotal}`],
      ['BEST COMBO', `${stats.bestCombo} HITS`],
      ['TIME', `${formatTime(stats.timeMs)}${newTime && oldTime ? ' NEW BEST!' : ''}`],
    ];
    rows.forEach(([k, v], i) => {
      const y = 82 + i * 14;
      const a = text(this, 236, y, k, { font: 'gold' }).setAlpha(0);
      const b = text(this, 500, y, v, { align: 'right' }).setAlpha(0);
      this.tweens.add({ targets: [a, b], alpha: 1, delay: 200 + i * 160, duration: 200, onStart: () => audio.sfx('coin') });
    });
    if (newBest) {
      const nb = text(this, 368, 180, 'NEW BEST SCORE!', { font: 'gold', align: 'center' });
      this.tweens.add({ targets: nb, alpha: 0.3, yoyo: true, repeat: -1, duration: 300 });
    }

    if (won) this.showStars(earned, stats.solo ? `${def.name} DID IT ALONE!` : 'SIX HEROES, ONE TEAM!');

    const items: MenuItem[] = [
      { label: 'PLAY AGAIN', onSelect: () => withFilm(this, { level: stats.level, part: 'intro', next: { scene: 'game', data: { hero: stats.hero, level: stats.level } } }) },
      { label: 'CHOOSE ANOTHER HERO', onSelect: () => this.scene.start('select') },
      { label: 'TITLE SCREEN', onSelect: () => this.scene.start('title') },
    ];
    items.splice(1, 0, { label: `MICHAEL'S RUM SHOP (${settings().purse} COINS)`, onSelect: () => this.scene.start('shop', { hero: stats.hero }) });
    if (next) items.unshift({ label: `NEXT LEVEL: ${next.name}`, onSelect: () => withFilm(this, { level: next.n, part: 'intro', next: { scene: 'game', data: { hero: stats.hero, level: next.n } } }) });
    const run = stats.canContinue ? loadRun() : null;
    if (run) items.unshift({ label: 'TRY AGAIN FROM THE CHECKPOINT', onSelect: () => this.scene.start('game', { resume: run }) });
    if (won && stats.lastLevel) {
      text(this, VIEW_W / 2, 70, `ALL ${LEVELS.length} LEVELS BEATEN! THE MORNING IS BACK!`, { font: 'gold', align: 'center' });
    }
    this.menu = new Menu(this, VIEW_W / 2, items.length > 4 ? 248 : 252, items, { gap: items.length > 4 ? 14 : 16 });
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

  /** Three stars: finished, every secret, no lives lost. The ones won here stamp down one by one. */
  private showStars(earned: number, line: string): void {
    const goals: [number, string][] = [[STAR.cleared, 'CLEARED'], [STAR.secrets, 'ALL SECRETS'], [STAR.flawless, 'NO LIVES LOST']];
    goals.forEach(([bit, label], i) => {
      const x = 282 + i * 88;
      const got = (earned & bit) !== 0;
      this.add.image(x, 206, 'star').setScale(2).setTint(0x30305a);
      text(this, x, 220, label, { align: 'center', font: got ? 'gold' : 'white' }).setAlpha(got ? 1 : 0.45);
      if (!got) return;
      const s = this.add.image(x, 206, 'star').setScale(7).setAlpha(0);
      this.tweens.add({ targets: s, scale: 2, alpha: 1, delay: 1400 + i * 320, duration: 240, ease: 'Quad.easeIn', onComplete: () => { audio.sfx('gem'); this.cameras.main.shake(90, 0.004); } });
    });
    text(this, 370, 234, line, { font: 'ice', align: 'center' });
  }

  update(): void {
    this.controls.update();
    this.menu.update(this.controls);
  }
}
