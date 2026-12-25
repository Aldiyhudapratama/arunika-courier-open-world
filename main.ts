// Arunika Courier — make.fun bounty entry point.
//
// The game itself is game/index.html: one offline file holding an island
// open world (12 landmarks, 6 courier quests, walk + scooter, NPC
// villagers, a day-night cycle, rain, and a minimap). This program only
// writes the entry dossier the scorer expects, using the vendored kit
// exactly as its header prescribes.

import { writeFileSync } from "node:fs";
import { buildDossier } from "./vendor/makefun-game.ts";

const dossier = buildDossier("/output", {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync("/output/dossier.json", dossier);
