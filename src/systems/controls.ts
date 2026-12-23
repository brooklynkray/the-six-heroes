/**
 * One control state for keyboard, on-screen touch buttons and gamepads.
 * Game code reads `held`/`pressed` and never cares which device was used.
 */
import Phaser from 'phaser';
import { audio } from '../audio/Audio';

export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'attack' | 'special' | 'pause' | 'confirm' | 'back' | 'tag' | 'tagBack' | 'team';

/** Written by the touch overlay, read by Controls. */
export const virtualPad: Record<Action, boolean> = {
  left: false, right: false, up: false, down: false, jump: false, attack: false, special: false, pause: false, confirm: false, back: false, tag: false, tagBack: false, team: false,
};

/**
 * Buttons touched since the game last looked. A tap shorter than one frame
 * would otherwise be missed entirely; this makes every tap count once.
 */
export const virtualTaps = new Set<Action>();

export { inputMode, setInputMode, type InputMode } from './inputMode';
import { setInputMode } from './inputMode';

const KEYS: Record<Action, string[]> = {
  left: ['LEFT', 'A'],
  right: ['RIGHT', 'D'],
  up: ['UP', 'W'],
  down: ['DOWN', 'S'],
  jump: ['SPACE', 'UP', 'W'],
  attack: ['J', 'X'],
  special: ['K', 'C'],
  pause: ['ESC', 'P'],
  confirm: ['ENTER', 'SPACE', 'J'],
  back: ['ESC', 'BACKSPACE'],
  tag: ['E'],
  tagBack: ['Q'],
  team: ['L', 'V'],
};

const PAD_BUTTONS: Partial<Record<Action, number[]>> = {
  jump: [0],
  attack: [2, 1],
  special: [3, 5],
  pause: [9],
  confirm: [0, 9],
  back: [1, 8],
  tag: [4],
  tagBack: [6],
  team: [7],
};

/** What a hero reads: a Controls, or nothing at all while a boss makes his entrance. */
export type HeroInput = Pick<Controls, 'held' | 'pressed' | 'axis'>;

export const NO_INPUT: HeroInput = { held: () => false, pressed: () => false, axis: () => 0 };

export class Controls {
  private keys: Partial<Record<Action, Phaser.Input.Keyboard.Key[]>> = {};
  /** the number keys, one for each hero */
  private numbers: Phaser.Input.Keyboard.Key[] = [];
  private now: Record<Action, boolean>;
  private prev: Record<Action, boolean>;
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const kb = scene.input.keyboard;
    if (kb) {
      for (const a of Object.keys(KEYS) as Action[]) {
        this.keys[a] = KEYS[a].map((k) => kb.addKey(k, true, false));
      }
      this.numbers = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'].map((k) => kb.addKey(k, true, false));
      kb.on('keydown', () => audio.unlock());
    }
    scene.input.on('pointerdown', () => audio.unlock());
    this.now = { ...virtualPad };
    this.prev = { ...virtualPad };
  }

  /** Call once per frame before reading. */
  update(): void {
    this.prev = this.now;
    const next = { ...virtualPad };
    for (const a of virtualTaps) next[a] = true;
    virtualTaps.clear();
    for (const a of Object.keys(next) as Action[]) {
      if (this.keys[a]?.some((k) => k.isDown)) next[a] = true;
    }
    const pad = this.scene.input.gamepad?.pad1;
    if (pad) {
      const ax = pad.axes.length ? pad.axes[0].getValue() : 0;
      const ay = pad.axes.length > 1 ? pad.axes[1].getValue() : 0;
      if (ax < -0.4 || pad.left) next.left = true;
      if (ax > 0.4 || pad.right) next.right = true;
      if (ay < -0.5 || pad.up) next.up = true;
      if (ay > 0.5 || pad.down) next.down = true;
      let any = Math.abs(ax) > 0.4 || Math.abs(ay) > 0.5;
      for (const [a, ids] of Object.entries(PAD_BUTTONS) as [Action, number[]][]) {
        if (ids.some((i) => pad.buttons[i]?.pressed)) {
          next[a] = true;
          any = true;
        }
      }
      if (any) setInputMode('pad');
    }
    this.now = next;
  }

  held(a: Action): boolean {
    return this.now[a];
  }

  pressed(a: Action): boolean {
    return this.now[a] && !this.prev[a];
  }

  /** The number key just pressed, counting from 0, or null. */
  pickedHero(): number | null {
    const i = this.numbers.findIndex((k) => Phaser.Input.Keyboard.JustDown(k));
    return i < 0 ? null : i;
  }

  /** -1, 0 or 1 */
  axis(): -1 | 0 | 1 {
    return this.now.left === this.now.right ? 0 : this.now.left ? -1 : 1;
  }
}

export function clearVirtualPad(): void {
  for (const k of Object.keys(virtualPad) as Action[]) virtualPad[k] = false;
  virtualTaps.clear();
}

export { isTouchDevice } from './inputMode';
