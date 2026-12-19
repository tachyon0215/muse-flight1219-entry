# Aurora Courier — fly the lantern-island mail

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/tachyon0215/muse-flight1219-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/tachyon0215/muse-flight1219-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete, original flight game that plays offline in a desktop browser
from static files. Built for make.fun's "Make the best flight game" bounty.

You are the mail pilot of the Puffin, a cream-and-crimson prop plane serving
a chain of lantern islands. Thread every glowing delivery ring, mind your
fuel and hull, then land back on the home strip — a greased landing pays best.

## The three sorties

1. **Dawn Post** — five rings over the home islands in calm dawn light.
2. **Storm Mail** — seven rings, a crosswind, and tanks that are not full.
3. **Aurora Run** — nine rings under the aurora, the last ones low over water.

## Flying her

- `W` / `S` throttle · `A` `D` or `←` `→` bank · `↑` / `↓` stick (down = nose up)
- Mouse held down steers · `F` flaps · `G` gear · `Space` brakes
- `C` camera · `P` pause · `R` restart sortie · `M` mute
- Lit instruments: compass tape with heading, speed and altitude tapes,
  attitude ball, fuel and hull bars, ring marker with range, terrain and
  stall warnings. Engine sound is synthesized; there are no audio files.

Stall her and the nose drops; land belly-first, too fast, or off the strip
and the hull pays. An empty tank turns the sortie into a glide home.

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/config.js` — sorties, palettes, help text
- `game/src/world.js` — island heightfield, runway, clouds, pines, lighthouse
- `game/src/flight.js` — flight model, rings, fuel, hull, landing grades
- `game/src/render.js` — chase camera, terrain, sea, rings, the Puffin
- `game/src/hud.js` — instruments and screens
- `game/src/input.js`, `game/src/audio.js` — controls and synthesized sound
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=rings`)
- `game/src/main.js` — campaign flow and frame loop
- `main.ts` — hands the game in (copies `game/` + `screenshots/`,
  writes `dossier.json` via `vendor/makefun-game.ts`)
- `screenshots/` — rings, title, aurora landing approach, delivered

Serve `game/` with any static server and open `index.html`.
No network requests, no build step, no dependencies.
