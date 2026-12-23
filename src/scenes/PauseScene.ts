import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls, clearVirtualPad } from '../systems/controls';
import { withFilm } from './StoryScene';
import { Menu } from '../ui/Menu';
import { text } from '../ui/text';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { settings, saveSettings } from '../systems/settings';
import type { GameScene } from './GameScene';
import { Party } from '../net/party';
import { fullscreenAction, fullscreenLabel } from '../systems/fullscreen';

/** Pause menu: resume, volume, fullscreen, restart or quit. */
export class PauseScene extends Phaser.Scene {
  private controls!: Controls;
  private menu!: Menu;
  private ready = false;

  constructor() {
    super('pause');
  }

  create(): void {
    this.ready = false;
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x05040c, 0.6).setOrigin(0);
    this.add.image(VIEW_W / 2, VIEW_H / 2, addPanel(this, 260, 210));
    const game = this.scene.get('game') as GameScene;
    const race = !!game.mates;
    text(this, VIEW_W / 2, 92, race ? (game.mates!.coop ? 'STILL GOING!' : 'STILL RACING!') : 'PAUSED', { font: 'gold', scale: 2, align: 'center' });
    const vol = (k: 'music' | 'sfx', d: -1 | 1) => {
      saveSettings({ [k]: Math.round(Math.min(1, Math.max(0, settings()[k] + d * 0.1)) * 10) / 10 });
      audio.applyVolumes();
      if (k === 'sfx') audio.sfx('coin');
    };
    this.menu = new Menu(this, VIEW_W / 2, 124, [
      { label: 'RESUME', onSelect: () => this.resume() },
      { label: () => `MUSIC < ${Math.round(settings().music * 10)} >`, onAdjust: (d) => vol('music', d) },
      { label: () => `SOUND < ${Math.round(settings().sfx * 10)} >`, onAdjust: (d) => vol('sfx', d) },
      { label: () => (settings().muted ? 'UNMUTE' : 'MUTE ALL'), onSelect: () => { audio.toggleMute(); this.menu.refresh(); } },
      { label: () => fullscreenLabel(this), onSelect: () => { fullscreenAction(this); this.time.delayedCall(300, () => this.menu.refresh()); } },
      ...(race
        ? [{ label: game.mates!.coop ? 'STOP THIS LEVEL' : 'GIVE UP THIS RACE', onSelect: () => { this.resume(); game.giveUp(); } }, { label: 'LEAVE THE PARTY', onSelect: () => { Party.current?.leave(); this.quit(); } }]
        : [{ label: 'RESTART LEVEL', onSelect: () => this.restart() }, { label: 'QUIT TO TITLE', onSelect: () => this.quit() }]),
    ], { gap: 18 });
    this.controls = new Controls(this);
    // ignore the key press that opened the menu
    this.time.delayedCall(150, () => (this.ready = true));
  }

  private resume(): void {
    clearVirtualPad();
    // the press that closed the menu must not reach the hero, or open it again
    const game = this.scene.get('game') as GameScene;
    if (game.menuOpen) game.events.once(Phaser.Scenes.Events.POST_UPDATE, () => (game.menuOpen = false));
    this.scene.stop();
    this.scene.resume('game');
  }

  private restart(): void {
    const game = this.scene.get('game') as Phaser.Scene & { player?: { def: { id: string } }; levelNo: number };
    const hero = game.player?.def.id;
    const level = game.levelNo;
    this.scene.stop();
    this.scene.stop('hud');
    this.scene.stop('game');
    withFilm(this, { level, part: 'intro', next: { scene: 'game', data: { hero, level } } });
  }

  private quit(): void {
    this.scene.stop('hud');
    this.scene.stop('game');
    this.scene.start('title');
  }

  update(): void {
    this.controls.update();
    if (!this.ready) return;
    if (this.controls.pressed('pause')) {
      this.resume();
      return;
    }
    this.menu.update(this.controls);
  }
}
