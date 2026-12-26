// Arunika Courier — make.fun bounty entry point.
//
// The game itself lives under game/: index.html plus js/ modules split
// by job (world, quests, player, audio, render, hud, main) holding an
// island open world (12 landmarks, 6 courier quests with safe-road vs
// shortcut route choice, walk + scooter, discoveries, talkative NPC
// villagers, a quest journal with achievements and star ratings, an
// endless delivery shift, gamepad support, a day-night cycle, rain,
// and a terrain-true map).
//
// The grader runs `node /bot/main.ts` with a read-only bot directory,
// an unrelated working directory, and an empty output directory. So this
// program must find its own files beside itself (never via the cwd),
// copy game/ and screenshots/ into the output directory, and only then
// build the dossier from that output copy. Locally, MAKEFUN_OUTPUT_DIR
// stands in for /output and MAKEFUN_BOT_DIR may point at the entry root:
//   mkdir -p /tmp/out-test
//   MAKEFUN_OUTPUT_DIR=/tmp/out-test node main.ts

import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// Entry root: where game/ and screenshots/ live, beside this file.
const botDir = resolve(
  process.env.MAKEFUN_BOT_DIR ?? dirname(fileURLToPath(import.meta.url)),
);
// Where the grader collects the result.
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

mkdirSync(outDir, { recursive: true });

// Copy the payload across, replacing any stale copy so the dossier
// always describes exactly what sits in the output directory. Skipped
// only when output and entry root are the same directory.
if (outDir !== botDir) {
  for (const name of ["game", "screenshots"]) {
    rmSync(join(outDir, name), { recursive: true, force: true });
    cpSync(join(botDir, name), join(outDir, name), { recursive: true });
  }
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(outDir, "dossier.json"), dossier);
