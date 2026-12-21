# The Five Heroes

A medieval fantasy pixel-art platformer starring five friends.
Pick your hero, battle through **The Frozen Kingdom** and defeat **Grimfrost, the Frost Troll King**.

**▶ Play it in your browser:** https://brooklynkray.github.io/the-five-heroes/

![Title screen](docs/screenshots/title.png)

| Choose your hero | The Snake Dungeon |
|---|---|
| ![Select](docs/screenshots/select.png) | ![Dungeon](docs/screenshots/play-dungeon.png) |

## The heroes

| Hero | Homeland | Style | Special |
|---|---|---|---|
| **Brooklyn** | 🇬🇧 United Kingdom | Tattooed sword-and-shield warrior. Good at everything. | **Shield Charge**: barge through enemies behind the shield |
| **Floyd** | 🇿🇦 South Africa | The heavyweight. A mountain of muscle with a war hammer. | **Ground Smash**: a shockwave that flattens everything nearby |
| **Alisha** | 🇿🇦 South Africa | Fast archer who fights from range. | **Arrow Storm**: five arrows at once |
| **Sofia** | 🇹🇭 Thailand | Lotus mage with homing magic. | **Lotus Nova**: a blast of light that also heals her |
| **Michael** | 🇬🇩 Grenada | Jab Jab warrior from the Spice Isle, painted and wrapped in chains. | **Jab Jab Fury**: whirls his chains in a storm around him |

Michael's look is inspired by **Jab Jab**, the J'ouvert carnival tradition of Grenada. The dark paint, horns and
broken chains celebrate freedom and resistance to slavery. He is a hero, never a villain.

## The Frozen Kingdom

1. **The Castle Entrance**: learn to run, jump and fight
2. **The Frozen Courtyard**: slippery ice, falling icicles, bats
3. **The Snake Dungeon**: snakes, skeletons and spiders
4. **The Underground Chambers**: find the gate key; a secret room hides behind a cracked wall
5. **Grimfrost's Throne**: a three-phase boss fight

Collect coins (100 coins gives an extra life), gems and potions. Open chests and find the secrets.

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move | A / D or ← → | Stick / D-pad | Left and right buttons |
| Jump (hold for higher) | Space, W or ↑ | A | JUMP |
| Attack | J or X | X | HIT |
| Special (when POW is full) | K or C | Y | POW |
| Pause | Esc / P | Start | ❚❚ |
| Fullscreen | F | | Fullscreen in the menu |
| Mute | M | | Pause menu |

**Fullscreen on phones and iPad:** on Android and iPad, use *Fullscreen* in the menu. On iPhone, tap
*Share → Add to Home Screen*. The game then opens fullscreen like an app.

## Development

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests (movement, settings, art, and that the level can be completed)
npm run build      # type-check and production build into dist/
```

Add `?play=floyd` to the URL to jump straight into the level as a hero, `?scene=select` to open the hero
select screen, or `?debug` to show physics bodies.

Built with [Phaser 3](https://phaser.io), TypeScript and Vite. Every push to `main` is tested and
deployed to GitHub Pages by `.github/workflows/deploy.yml`.

### How the art works

There are no image files. All the pixel art (heroes, portraits, enemies, tiles, backgrounds, the logo
and the font) is drawn by code in `src/art/` onto a small `Pix` canvas, then turned into Phaser
textures at start-up. Music and sound effects are synthesised with the Web Audio API in `src/audio/`.
Everything is original, with no third-party assets.

To export every sprite sheet as PNG files (for example, to check or retouch them):

```bash
node scripts/export-art.mjs docs/art 1     # second argument = scale
```

| Sheet | Frame size | Animations |
|---|---|---|
| Heroes | 48×48 | idle 0–3, run 4–9, jump 10, fall 11, attack 12–15, hurt 16–17, special 18–21 |
| Portraits | 80×96 | one frame |
| Snake | 40×24 | move, attack, hurt |
| Skeleton | 48×48 | move 0–3, attack 4–6, hurt 7 |
| Bat, Spider | 32×24 | see `src/art/enemies.ts` |
| Boss | 96×96 | idle, walk, slam, throw, roar, hurt, rage |
| Tiles | 16×16 | see `TILE_IDS` in `src/art/world.ts` |

### Project layout

```
src/
  art/         procedural pixel art (heroes, portraits, enemies, world, logo, font)
  audio/       synthesised music and sound effects
  characters/  hero definitions, movement maths, the Player
  enemies/     snakes, skeletons, bats, spiders and the boss
  levels/      level builder, The Frozen Kingdom, reachability checker
  scenes/      boot, title, select, game, HUD, pause, results
  systems/     controls (keyboard, gamepad, touch), settings, fullscreen
  ui/          bitmap text, menus, touch buttons
tests/         Vitest unit tests
```

Private reference photos used to design the characters live in `references/`. That folder is in
`.gitignore` and is never committed.
