# THE FIRST ONE

*An unfinished world needs a first one.*

A Game Boy Color-style action platformer built by Julian + Enzo. A regular kid
gets pulled into the Old World — an abandoned, half-finished video game — and
becomes its reluctant hero, purely because he was the first one to ever arrive.

## The rules of the world

- **The Patch Blade** absorbs the power of anything it defeats. Beat one strong
  enemy and your sword instantly fights at its level (max, not additive — noobs
  can beat pros by hunting one elite).
- **Bosses give you NOTHING.** No pickups, no weapons in the arena. Your own
  blade and your own timing are all you get.
- White flash = parryable. Red flash = roll away. Every telegraphed attack
  gives you at least 18 frames of warning.

## Controls

| iPhone | Keyboard | Action |
|---|---|---|
| A | Space / Z | jump |
| B | X / J | attack, talk, confirm |
| R (moving) | C / K / Shift | dodge roll (i-frames!) |
| R (standing) | C / K / Shift | parry stance |
| — | Esc / P | pause |

## Running it

```bash
npm install
npm run dev        # serves on your network — open the URL on the iPhone
npm test           # unit tests
npm run build      # production build in dist/ (deploy to any static host)
node scripts/make-icons.mjs   # regenerate the app icons
```

On the iPhone: open the dev URL (or the deployed URL) in Safari →
Share → **Add to Home Screen**. It runs fullscreen and works offline.

Debug mode: add `?debug` to the URL — hitboxes, FPS, plus `&warp=w1-04`,
`&tier=5`, `&sword` to jump around.

## HEY ENZO — you can edit this game

- **Monsters** live in `src/data/sprites.ts`. They're drawn with text!
  `.` = transparent, `1`-`4` = darkest to brightest color. Change some numbers,
  save, and the game reloads with your new monster.
- **Rooms** live in `src/data/levels/world1.ts`. `#` is ground, `.` is air,
  `-` is a platform, `^` is spikes, `B` is a breakable secret wall, `W` is
  wireframe blocks. Numbers place monsters and things. Draw a new room!
- **What monsters say** lives in `src/data/dialogue/world1.ts`.
- **How strong monsters are** lives in `src/data/enemies.ts` (the `tier` is
  how much power your sword steals).
- **The music** lives in `src/data/music/songs.ts` — the numbers are piano keys.

Break something? `git checkout .` puts it back. You can't hurt anything.

## Architecture (for future us)

- `src/engine/` — game-agnostic: fixed-timestep loop, 320×180 integer-scaled
  renderer, input (touch + keyboard, buffered), tilemap physics (swept AABB),
  camera, string-art sprite baker, WebAudio chiptune synth, versioned saves.
  Never imports from `game/` or `data/`.
- `src/game/` — the game: player state machine, combat resolution (hitstop,
  parry, riposte), enemy AIs, boss phases, dialogue runner, props, HUD, scenes.
  Touches content only through registries.
- `src/data/` — ALL content. Adding world 2 = adding files here.

New enemy = one class in `src/game/enemies.ts` + one line in `ENEMY_SPAWNS`
+ one entry in `src/data/enemies.ts` + a sprite. That's it.
