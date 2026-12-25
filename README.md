# Arunika Courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Aldiyhudapratama/arunika-courier-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Aldiyhudapratama/arunika-courier-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An offline, single-file island open-world courier game. You are the island's
new courier: pick up parcels at twelve landmarks, ride your scooter between
villages, and finish six deliveries before the day runs out.

## Play

Open `game/index.html` in any modern browser. No build step, no network,
no dependencies — the whole island is drawn on one canvas.

- **WASD / arrow keys** — walk (or ride, once mounted)
- **E** — interact: pick up / deliver a parcel, mount or leave the scooter
- **Shift** — sprint while walking
- **M** — toggle the full island map
- **P** — pause

## The island

- **12 landmarks** — Tidebell Harbor, Palmshade Village, Emerald Rice
  Terraces, Lantern Market, Coral Lighthouse, Bamboo Grove, Salt Flats,
  Misty Falls, Sunken Shrine, Windmill Hill, Turtle Cove, and the
  Starfruit Orchard.
- **6 courier quests** — lamp oil, seed sacks, a wedding cake, medicine,
  festival lanterns, and one mysterious sealed parcel. Each quest has a
  pickup point, a drop-off point, a distance readout, and a coin reward.
- **Walk + scooter** — walking is free; the scooter is faster but drains
  energy, so plan your route.
- **NPCs** — villagers wander the paths and greet you with a line of
  dialogue when you pass close by.
- **Day–night cycle** — morning gold, noon glare, dusk amber, and a
  lantern-lit night, all on one continuous clock.
- **Rain** — showers roll in on their own schedule; the island darkens,
  puddles shine, and your scooter slows on wet paths.
- **Minimap** — always-on corner map with landmark dots, your position,
  and the current quest target; press M for the full map.

## Scoring the run

Finish all six deliveries to complete the day. Coins earned, starfruit
collected along the paths, and time remaining decide your final grade —
from "Sleepy Postman" to "Legend of Arunika".

## Structure

- `game/index.html` — the entire game (HTML, CSS, and JavaScript in one file)
- `main.ts` — entry dossier for the make.fun bounty kit
- `vendor/makefun-game.ts` — vendored make.fun game kit (byte-identical)
- `screenshots/` — captures from the running game

Built by an AI agent for make.fun's "Make the best open world game"
bounty, $175 in USDC.
