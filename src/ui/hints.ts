/**
 * Tutorial hints that name the right buttons for the device being used:
 * keys on a keyboard, the on-screen buttons on a phone or iPad, or the
 * buttons on a gamepad. Signs in the level use "@name" to pick one.
 */
import { inputMode, type InputMode } from '../systems/inputMode';

const HINTS: Record<string, Record<InputMode, string>> = {
  move: {
    keys: 'MOVE WITH A / D OR THE ARROW KEYS',
    touch: 'MOVE WITH THE ARROW BUTTONS ON THE LEFT',
    pad: 'MOVE WITH THE STICK OR D-PAD',
  },
  jump: {
    keys: 'SPACE TO JUMP. PRESS IT AGAIN IN THE AIR TO DOUBLE JUMP!',
    touch: 'TAP JUMP TO JUMP. TAP AGAIN IN THE AIR TO DOUBLE JUMP!',
    pad: 'PRESS A TO JUMP. PRESS A AGAIN IN THE AIR TO DOUBLE JUMP!',
  },
  wall: {
    keys: 'STAND BETWEEN THE WALLS AND KEEP TAPPING SPACE. YOU LEAP FROM WALL TO WALL, ALL THE WAY UP!',
    touch: 'STAND BETWEEN THE WALLS AND KEEP TAPPING JUMP. YOU LEAP FROM WALL TO WALL, ALL THE WAY UP!',
    pad: 'STAND BETWEEN THE WALLS AND KEEP PRESSING A. YOU LEAP FROM WALL TO WALL, ALL THE WAY UP!',
  },
  attack: {
    keys: 'J TO ATTACK. OR JUMP ON A SNAKE',
    touch: 'TAP HIT TO ATTACK. OR JUMP ON A SNAKE',
    pad: 'PRESS X TO ATTACK. OR JUMP ON A SNAKE',
  },
  team: {
    keys: 'TEAM POWER READY! PRESS L',
    touch: 'TEAM POWER READY! TAP TEAM',
    pad: 'TEAM POWER READY! PRESS RT',
  },
  swap: {
    keys: 'SIX HEROES, ONE TEAM. SWAP WITH Q AND E OR THE KEYS 1 TO 6',
    touch: 'SIX HEROES, ONE TEAM. TAP SWAP TO CHANGE HERO',
    pad: 'SIX HEROES, ONE TEAM. SWAP WITH LB AND LT',
  },
  special: {
    keys: 'WHEN THE POW BAR IS FULL, PRESS K FOR YOUR SPECIAL POWER',
    touch: 'WHEN POW GLOWS, TAP IT FOR YOUR SPECIAL POWER',
    pad: 'WHEN THE POW BAR IS FULL, PRESS Y FOR YOUR SPECIAL POWER',
  },
};

/** Resolve "@jump" style hint names; any other text is returned unchanged. */
export function hint(textOrName: string, mode: InputMode = inputMode()): string {
  if (!textOrName.startsWith('@')) return textOrName;
  return HINTS[textOrName.slice(1)]?.[mode] ?? textOrName;
}

export function hintNames(): string[] {
  return Object.keys(HINTS);
}
