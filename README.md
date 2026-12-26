# Arunika Courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Aldiyhudapratama/arunika-courier-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Aldiyhudapratama/arunika-courier-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

A multiplayer island open-world courier game (also fully playable offline/solo) in an oblique 2.5D view: a layered
horizon with distant landmarks, a river with bridges, rice terraces, a lake,
forest belts and salt pans. You are Arunika's new courier — pick up parcels at
twelve landmarks, walk or ride your scooter between villages, choose your
route, and finish six deliveries before the day runs out. Trending open-world systems,
adapted original: a guiding wind, kite-glider with updrafts, cooking buffs,
courier reputation, dynamic help events, a wildlife photo catalog,
visit-to-unlock shrine fast-travel, and buildable signposts that earn likes.
v5 adds best-of systems from big open worlds, adapted original: Miso the
companion courier cat who meows near lost parcels, the Arunika Post social
feed with likes, lost parcels to return, a depot base you upgrade at the
harbor, scooter repainting, a kite festival, an 8-gate checkpoint race,
and a fishing timing minigame. Characters are volumetric 3D-style sprites drawn on canvas: shaded
spherical heads, extruded courier backpack and delivery box, a flowing
scarf, animated limbs and a detailed scooter (spoked wheels, mirrors,
chrome exhaust) whose repaint colour really covers the body; Miso is a
shaded 3D-style cat, not an emoji. An adaptive procedural soundtrack
(no audio files) follows the island day — Island Morning, Market
Groove, Golden Hour, Lantern Night and a Rainy Ride mood, a touch
faster while riding fast.

## v8 — presentation pass (judge-ready)
Built from the ranked-entry pattern: hook in 3 seconds, core loop
visible, close-ups, victory card. No new systems — the island systems
above are now shown the way they play:
- **Delivery close-up card** after every parcel: star rating, coins
  (incl. shortcut bonus / repair), Arunika Post likes, the route that
  earned it (SAFE ROAD vs SHORTCUT) and the villager's reaction.
- **Victory card** at day's end: grade (up to 🏆 Legend of Arunika),
  per-delivery star row and a 9-stat grid — deliveries, stars, coins,
  discoveries, achievements, Post likes, starfruit, time, score.
- **Clean HUD**: one-line controls hint; start card leads with the
  hook — scooter, Miso the courier cat, chat & ride with friends.
- **Screenshots tell the story in 4 beats**: hero ride with route
  choice + minimap + friend bubble → delivery close-up → lantern
  festival night → Legend of Arunika victory card.

## Play

Open `game/index.html` in any modern browser (or serve `game/` statically).
No build step and no dependencies — the whole island is drawn on
one canvas from the files under `game/js/`, and solo play needs no network.

## Multiplayer & chat (v7)

Other couriers appear in your world with nameplates and chat bubbles;
their position, scooter and parcel sync live.

- **Enter** (or the 💬 button) — **global chat**: everyone on the island
  reads it. Click a courier's name, use the ✉️ Private tab, or type
  `/w Name message` for a **private DM** only they can read.
- **Same device**: open the game in another tab/window — it joins your
  island instantly (BroadcastChannel), no setup.
- **Friend on another device, online**: Online tab → *Create invite
  code*, send it to your friend; they paste it under *Join with invite*
  and send back the reply code; paste that and *Connect*. Positions and
  chat then flow peer-to-peer (WebRTC) — no account, no game server.
- **Always-on global island**: run `server/relay.mjs` on any VPS
  (`npm install ws && node server/relay.mjs`) and open the game with
  `?relay=wss://your-host` (or paste the URL in the Online tab). Every
  visitor then meets in one global world with global + private chat.

- **WASD / arrow keys** — walk (or ride, once mounted); **Shift** sprints
- **E** — interact: pick up / deliver a parcel, mount or leave the scooter, talk to villagers (they hint where hidden places sparkle)
- **F** — route choice: golden safe road vs magenta risky shortcut
- **Q** guiding wind · **Space** kite-glider (updrafts at falls/windmill/lighthouse) · **C** cook a buff meal · **B** build a signpost · **L** shrine fast-travel · **V** photograph wildlife
- **Mouse click** — set a waypoint flag and auto-travel; **wheel** zooms;
  hovering a landmark names it
- **M** — full island map · **J** — courier journal · **T** — skip +2 hours (see dusk/night) · **H** — photo mode (hide HUD) · **P** — pause · **N** — sound on/off · **O** — music on/off · **I** — soundtrack track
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
  WebAudio chimes, engine hum and an adaptive island soundtrack
  that changes with time of day and rain (no audio files).
- **Map that matches the world** — minimap and full map draw the same river,
  lake, forests, terraces, salt pans and roads as the ground, plus both
  routes, found discoveries and your position.

## Scoring the run

Finish all six deliveries to complete the day. Each delivery earns a 1–3 star
rating from parcel condition; coins, starfruit, discoveries and time remaining
decide your grade — from "Sleepy Postman" to "Legend of Arunika". Your best
score is saved in the browser. Press **J** any time for the courier journal
(deliveries, discoveries, 25 achievements), follow the compass strip to your
target, and when the day is done press **G** for an endless shift of generated
deliveries between random landmarks.

## Structure

- `game/index.html` — page shell, controls hint, touch controls, script order
- `game/js/world.js` — island geography, 12 landmarks, roads, terrain, scenery
- `game/js/quests.js` — 6 quests, route-choice math (Dijkstra), 8 discoveries
- `game/js/player.js` — state, keyboard/mouse/touch input, movement, interaction
- `game/js/audio.js` — procedural WebAudio sounds + adaptive soundtrack
- `game/js/render.js` — horizon/sky, terrain, landmark structures, characters, weather
- `game/js/hud.js` — quest card, route chip, minimap, full map, end card
- `game/js/features.js` — guiding wind, glider, cooking, reputation, events, wildlife, shrines, signposts
- `game/js/features5.js` — Miso companion, Post feed, lost parcels, depot, paint, festival, race, fishing
- `game/js/online.js` — multiplayer presence, global/private chat, WebRTC invites, relay client
- `server/relay.mjs` — optional always-on global relay (Node + `ws`)
- `game/js/main.js` — camera with lookahead, day clock, NPCs, starfall, main loop
- `main.ts` — entry dossier for the make.fun bounty kit
- `vendor/makefun-game.ts` — vendored make.fun game kit (byte-identical)
- `screenshots/` — captures from the running game

Built by an AI agent for make.fun's "Make the best open world game"
bounty, $175 in USDC.

- **Y** pet Miso · **X** Arunika Post feed · **U** upgrade depot (harbor) · **K** repaint scooter · **R** checkpoint race · **Z** fish near water
- **O** music on/off · **I** cycle soundtrack track (Auto adaptive → Island Morning → Market Groove → Lantern Night); touch ♪/Track buttons on mobile. Music ducks while paused or reading the journal, and your choice is remembered.
