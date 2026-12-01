# Embervale

[![Embervale bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/abyc2255/survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/abyc2255/survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A top-down survival game for the [best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200) on make.fun.

You wake in a pine valley with an axe, an empty belly, and three nights ahead
of you. Chop pines for wood, break boulders for stone, pick berries to eat —
and before dark, light a campfire. Wolves hunt at night: the fire keeps them
at the edge of the light, and your axe finishes the ones that brave it. Eat
meat from the wolves you kill, keep warm, and live to see the dawn of the
fourth day.

## How to play

- **WASD / arrow keys** — walk
- **Space or click** — swing the axe (chop trees, break rocks, pick berries, fight wolves)
- **Q** — eat a berry (+food, +a little health)
- **E** — eat meat (+food, +health)
- **1, then click** — place a campfire (5 wood, 2 stone): warmth and light
- **2, then click** — place a barricade (4 wood): wolves must go around it
- **Esc** — pause · **Enter** — start / play again

Watch the three bars: health, food, and warmth. Food always falls; warmth
falls at night unless you stand by a fire. A fed, warm survivor slowly mends.
Survive to the dawn of day 4 to win.

## Running it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — there is no build step and no network request:

```sh
node work/serve.mjs   # serves game/ on http://localhost:8080
```

The entry point is `main.ts` (Node 22, standard library only). It copies
`game/` and `screenshots/` to the output directory and writes `dossier.json`
with the kit's `buildDossier`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page: canvas, status line, help
- `game/src/main.js` — browser bootstrap and game loop
- `game/src/world.js` — the valley, its clock, hunger, warmth, win and loss
- `game/src/player.js` — walking, chopping, eating, building
- `game/src/wolves.js` — night spawns and wolf behaviour around firelight
- `game/src/render.js` — canvas drawing, night lighting, HUD, title screens
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the autopilot that stages the four screenshots
- `game/src/sound.js` — procedural WebAudio blips (no audio files)
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — the seeded random source; one seed, one valley
- `screenshots/` — four renders of the game's own code in a browser

Everything is original: the art is drawn in code, the sounds are synthesized,
and the world is generated from a seed. No assets are fetched from anywhere.
