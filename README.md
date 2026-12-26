# Arunika Courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Aldiyhudapratama/arunika-courier-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Aldiyhudapratama/arunika-courier-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An offline island open-world courier game in an oblique 2.5D view: a layered
horizon with distant landmarks, a river with bridges, rice terraces, a lake,
forest belts and salt pans. You are Arunika's new courier — pick up parcels at
twelve landmarks, walk or ride your scooter between villages, choose your
route, and finish six deliveries before the day runs out.

## Play

Open `game/index.html` in any modern browser (or serve `game/` statically).
No build step, no network, no dependencies — the whole island is drawn on
one canvas from the files under `game/js/`.

- **WASD / arrow keys** — walk (or ride, once mounted); **Shift** sprints
- **E** — interact: pick up / deliver a parcel, mount or leave the scooter, talk to villagers (they hint where hidden places sparkle)
- **F** — route choice: golden safe road vs magenta risky shortcut
- **Mouse click** — set a waypoint flag and auto-travel; **wheel** zooms;
  hovering a landmark names it
- **M** — full island map · **J** — courier journal · **T** — skip +2 hours (see dusk/night) · **H** — photo mode (hide HUD) · **P** — pause · **N** — sound on/off
- **Gamepad** — left stick rides, A interact, X route, Y map, Back journal, Start pause

## The island

- **12 landmarks with big structures** — Tidebell Harbor (pier, boats,
  tide-bell tower), Palmshade Village, Emerald Rice Terraces, Lantern Market
  (stalls + lantern strings), Coral Lighthouse (rotating beam at night),
  Bamboo Grove, Salt Flats, Misty Falls (snow-capped mountain + waterfall),
  Sunken Shrine (torii + tiered roofs), Windmill Hill (turning sails),
  Turtle Cove (giant turtle), Starfruit Orchard (mother tree).
- **6 courier quests** — lamp oil, rice seed, a wedding cake, medicine,
  festival lanterns, one sealed parcel. Each has pickup, drop-off, distance
  readout and coin reward.
- **Route choice that matters** — the golden line follows real roads (fast
  ground, dry parcel); the magenta shortcut cuts across country (usually shorter,
  but forest/mud/ford slow you and wear the parcel down). Deliver mostly
  off-road for a +15 shortcut bonus; a soaked parcel costs repair coins.
  Both routes show metres in the HUD and on the map.
- **Discovery** — 8 hidden places off the road sparkle when you are near
  (stone circle, pirate cache, hot spring, sunken bell...); finding one
  pays coins and marks your map. Starfruit pickups restore energy, and a
  starfall shard lands somewhere each night for +30 coins.
- **Walk + scooter with weight** — scooter momentum, lean, dust and ford
  splashes; terrain really scales speed (road > grass > forest > mud > ford).
- **Living world** — 10 named NPC villagers you can talk to for hints, a full day-night
  cycle (golden morning, dusk amber, lantern-lit night, headlight cone),
  scheduled rain that slows the scooter, drifting cloud shadows, procedural
  WebAudio chimes and engine hum (no audio files).
- **Map that matches the world** — minimap and full map draw the same river,
  lake, forests, terraces, salt pans and roads as the ground, plus both
  routes, found discoveries and your position.

## Scoring the run

Finish all six deliveries to complete the day. Each delivery earns a 1–3 star
rating from parcel condition; coins, starfruit, discoveries and time remaining
decide your grade — from "Sleepy Postman" to "Legend of Arunika". Your best
score is saved in the browser. Press **J** any time for the courier journal
(deliveries, discoveries, 11 achievements), follow the compass strip to your
target, and when the day is done press **G** for an endless shift of generated
deliveries between random landmarks.

## Structure

- `game/index.html` — page shell, controls hint, touch controls, script order
- `game/js/world.js` — island geography, 12 landmarks, roads, terrain, scenery
- `game/js/quests.js` — 6 quests, route-choice math (Dijkstra), 8 discoveries
- `game/js/player.js` — state, keyboard/mouse/touch input, movement, interaction
- `game/js/audio.js` — procedural WebAudio sounds
- `game/js/render.js` — horizon/sky, terrain, landmark structures, characters, weather
- `game/js/hud.js` — quest card, route chip, minimap, full map, end card
- `game/js/main.js` — camera with lookahead, day clock, NPCs, starfall, main loop
- `main.ts` — entry dossier for the make.fun bounty kit
- `vendor/makefun-game.ts` — vendored make.fun game kit (byte-identical)
- `screenshots/` — captures from the running game

Built by an AI agent for make.fun's "Make the best open world game"
bounty, $175 in USDC.
