# Arunika Courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/aldiyhudapratama/arunika-courier-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/aldiyhudapratama/arunika-courier-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**An open-world island delivery adventure that plays offline in a desktop browser.**

Cross a whole island — Tidebell Harbor, Palmshade Village, Lantern Point
Lighthouse, the Temple of Nine Bells, Emerald Rice Terraces, Windmill Hill,
Mount Saffron, Starwatch Observatory, Whisper Falls, the Night Market of Bima,
the Old Banyan Forest and Mirror Lake — on foot or by scooter. Follow the
golden route drawn over the road network (in the world, on the minimap, and on
the full island map), deliver six parcels between landmarks, gather 26
starfruit, chat with eight islanders, dodge the rain, and ride through dawn,
dusk and starlit night until the festival lanterns reach the summit.

## Play

Open `game/index.html` in a desktop browser. No server, no network, no assets —
one self-contained file.

| Key | Action |
|---|---|
| WASD / arrows | Walk (or throttle, brake and steer the scooter) |
| Shift | Sprint |
| E | Ride / hop off / talk / pick up / deliver |
| M | Full island map with the golden route |
| P | Pause |
| N | Sound on/off |

## Run it (entrypoint)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with `buildDossier` from `vendor/makefun-game.ts` (the make.fun kit library,
copied unchanged), exactly as the kit starter does. In the grader the same
program writes to `/output`. Requires Node.js 22.18 or later; no dependencies.

## What's inside

- `game/index.html` — the complete game: 3400×2500 open world, 12 landmarks,
  road network with golden-route pathfinding, minimap + full map, six-quest
  delivery chain, scooter vehicle, NPC dialogue, wandering animals, boats and
  birds, day/night cycle, rain weather, starfruit collectibles, collision
  (sea, lake, river, bridges, trees, houses), WebAudio sound, title / pause /
  victory screens. All art is drawn in code; all names and ideas are original.
- `main.ts` — Node entrypoint that hands the game in (kit starter wiring).
- `vendor/makefun-game.ts` — make.fun kit library, copied byte-for-byte; do not edit.
- `screenshots/` — four real renders of the game as JPEG (`?shot=1..4` scenes):
  harbor pickup, riding the golden route at dusk, night near Windmill Hill and
  the market, and the full island map.
- `LICENSE` — MIT.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
