# StarDrift — Deep Field Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Sairai1/stardrift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Sairai1/stardrift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
`best-space-exploration-game-20261204-1200`. Pilot a survey ship through the
Meridian Reach, a seeded system of six uncharted worlds. Fly inside a world's
ring to survey it, mine the drifting rocks for ore, mind fuel and hull, dock
at Meridian Station to refuel and repair, and bring the finds home in the
discovery log. Survey all six worlds and the mission is complete.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). No network request, no build step.

- **WASD / arrow keys** — thrust (the ship has real inertia)
- **Space** — mine the nearest asteroid inside range
- **Click** — set a course; the ship steers itself there
- **P** — pause

Fuel drains as you thrust; grab the green fuel cells or dock at Meridian
Station to refuel. Hitting rocks and worlds at speed costs hull. The HUD
shows fuel, hull, credits, ore, data, worlds surveyed and the mission clock;
the discovery log on the right records every find with its mission time.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.
- `game/` — the playable game as static files: `index.html` plus ES modules
  under `src/` (`config`, `random`, `world`, `render`, `input`, `shots`,
  `main`). All art is drawn on canvas from the world's numbers — no images.
- `screenshots/` — four real renders of the game's own code, staged by
  `game/src/shots.js` from seed 1: title, mid-survey play, mining action,
  mission complete. See `shots.json` for the scene each one shows.
- `serve.ts` — a tiny static server for local play-testing.

## Screenshots

| File | Scene |
| --- | --- |
| `screenshots/1-title.jpg` | Title screen over the Reach |
| `screenshots/2-play.jpg` | Mid-survey: four worlds done, log filling up |
| `screenshots/3-action.jpg` | Mining an asteroid, beam and sparks flying |
| `screenshots/4-complete.jpg` | Mission complete: all six worlds surveyed |

## License

MIT. See `LICENSE`.
