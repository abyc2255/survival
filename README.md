# Embervale

[![Embervale](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/abyc2255/survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/abyc2255/survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A top-down 2D survival game, made for the [best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200) on make.fun. You wake in a clearing with an axe and three nights ahead of you: chop trees and crack rocks, pick berries, build a campfire before dark, and hold it against the wolves until the dawn of Day 4.

## How to play

- **WASD / arrows** — walk. **Space / click** — swing the axe.
- **Q** — eat a berry. **E** — eat meat. **1** — campfire (5 wood, 2 stone). **2** — barricade (4 wood). Click to place.
- **Enter** — start / play again. **Esc / P** — pause.
- Hunger always falls; warmth falls at night unless you stand by a fire. Eat to stay strong, keep the fire lit, and let the wolves come to the light — they slow inside it.
- Win by living until dawn of Day 4. Lose to hunger, cold, or teeth.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome — no build step, no network requests, all sound synthesized in the browser:

```sh
node serve.ts        # serves game/ on http://localhost:8080 (dev helper, not part of the entry)
```

Or open the file directly: `game/index.html` plays from `file://`.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `buildDossier`.
- `game/index.html` + `game/src/` — the game itself, plain ES modules:
  - `config.js` — every tuning number in one place.
  - `random.js` — deterministic seeded random; one seed replays one game.
  - `world.js` — the clearing, the clock, win/lose rules, one step per tick.
  - `player.js` — movement, the axe, eating, building.
  - `wolves.js` — the pack: dusk spawns, the chase, the bite.
  - `shots.js` — the autopilot that stages the four screenshots.
  - `input.js` — keyboard and mouse, nothing else.
  - `render.js` — canvas drawing: clearing, night, firelight, HUD.
  - `sound.js` — synthesized sound, no audio files.
  - `main.js` — the browser loop, title / play / win / lose.
- `screenshots/` — four renders of the game's own code: title, day play, night, victory.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
