"use strict";
/* ============================================================
   world.js — the island of Arunika: geography, 12 landmarks,
   the road network, river/lake/forest/rice terrain, and the
   deterministic scenery (trees, houses, rocks, starfruit).
   Everything else reads this file; it depends on nothing.
   ============================================================ */

const ARUNIKA = window.ARUNIKA = {};

/* Deterministic scenery: same island every visit, no assets. */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261226);
ARUNIKA.rand = rand;

/* World is 2600x1750 units; the renderer squashes Y (oblique
   view) so tall landmarks stand up against the horizon. */
const WORLD = { w: 2600, h: 1750, cx: 1300, cy: 890, rx: 1210, ry: 790 };
ARUNIKA.WORLD = WORLD;

/* 12 landmarks, each with a structure the renderer draws big:
   harbor cranes, a market of lantern stalls, a striped
   lighthouse, a tiered shrine, a turning windmill, a falls
   mountain... `kind` picks the structure, `houses` the village. */
const LANDMARKS = [
  { name: "Tidebell Harbor",       x: 400,  y: 1290, icon: "⚓", kind: "harbor",    houses: 5 },
  { name: "Palmshade Village",     x: 700,  y: 1010, icon: "🌴", kind: "village",   houses: 8 },
  { name: "Emerald Rice Terraces", x: 1030, y: 1210, icon: "🌾", kind: "terraces",  houses: 3 },
  { name: "Lantern Market",        x: 1270, y: 860,  icon: "🏮", kind: "market",    houses: 3 },
  { name: "Coral Lighthouse",      x: 2280, y: 430,  icon: "🔦", kind: "lighthouse",houses: 1 },
  { name: "Bamboo Grove",          x: 620,  y: 540,  icon: "🎋", kind: "bamboo",    houses: 2 },
  { name: "Salt Flats",            x: 1960, y: 1300, icon: "🧂", kind: "salt",      houses: 2 },
  { name: "Misty Falls",           x: 1010, y: 400,  icon: "💧", kind: "falls",     houses: 2 },
  { name: "Sunken Shrine",         x: 1600, y: 540,  icon: "🏯", kind: "shrine",    houses: 1 },
  { name: "Windmill Hill",         x: 1830, y: 830,  icon: "🌀", kind: "windmill",  houses: 3 },
  { name: "Turtle Cove",           x: 380,  y: 830,  icon: "🐢", kind: "cove",      houses: 4 },
  { name: "Starfruit Orchard",     x: 1540, y: 1240, icon: "⭐", kind: "orchard",   houses: 3 },
];
const byName = Object.fromEntries(LANDMARKS.map((l) => [l.name, l]));
ARUNIKA.LANDMARKS = LANDMARKS;
ARUNIKA.byName = byName;

/* Roads: a ring plus spokes through the market. The safe route
   follows these; shortcuts cut across country between them. */
const PATHS = [
  ["Tidebell Harbor", "Palmshade Village"], ["Palmshade Village", "Lantern Market"],
  ["Lantern Market", "Windmill Hill"], ["Windmill Hill", "Salt Flats"],
  ["Salt Flats", "Starfruit Orchard"], ["Starfruit Orchard", "Emerald Rice Terraces"],
  ["Emerald Rice Terraces", "Tidebell Harbor"], ["Turtle Cove", "Palmshade Village"],
  ["Bamboo Grove", "Palmshade Village"], ["Misty Falls", "Lantern Market"],
  ["Lantern Market", "Sunken Shrine"], ["Sunken Shrine", "Coral Lighthouse"],
  ["Windmill Hill", "Coral Lighthouse"], ["Bamboo Grove", "Misty Falls"],
  ["Lantern Market", "Starfruit Orchard"], ["Turtle Cove", "Bamboo Grove"],
  ["Emerald Rice Terraces", "Lantern Market"],
];
ARUNIKA.PATHS = PATHS;

/* Terrain features the map and the ground both draw, so the
   map matches the world: river from the falls to the south
   sea (bridges where roads cross it), a lake by the shrine,
   forest belts, rice terraces, salt pans, orchard rows. */
const RIVER = [
  [1010, 430], [1080, 600], [1140, 760], [1180, 920],
  [1240, 1100], [1300, 1300], [1330, 1520], [1340, 1700],
];
const LAKE = { x: 1760, y: 600, rx: 170, ry: 92 };
const FORESTS = [
  { x: 620, y: 540, rx: 250, ry: 165 },   // bamboo grove belt
  { x: 2050, y: 1010, rx: 270, ry: 180 }, // east pinewood
  { x: 880, y: 660, rx: 200, ry: 130 },   // central woods
  { x: 1540, y: 1240, rx: 230, ry: 140 }, // orchard
];
const BRIDGES = [
  { x: 1155, y: 845, angle: -0.12 },  // market <-> palmshade road
  { x: 1215, y: 1045, angle: 0.5 },   // market <-> terraces road
  { x: 1305, y: 1310, angle: 0.05 },  // terraces <-> orchard road
];
ARUNIKA.RIVER = RIVER;
ARUNIKA.LAKE = LAKE;
ARUNIKA.FORESTS = FORESTS;
ARUNIKA.BRIDGES = BRIDGES;

function onIsland(x, y, margin) {
  const dx = (x - WORLD.cx) / (WORLD.rx - margin);
  const dy = (y - WORLD.cy) / (WORLD.ry - margin);
  return dx * dx + dy * dy < 1;
}
ARUNIKA.onIsland = onIsland;

/* Nearest walkable point: pull a coastal/sea point toward the
   island centre until it is on land (margin matches movement).
   Used by fast-travel, events and glider landing so the courier
   can never be stranded in the sea (Coral Lighthouse sits past
   the walkable ellipse). */
function safeLand(x, y) {
  if (onIsland(x, y, 46)) return { x, y };
  let lo = 0, hi = 1; // lo = sea side, hi = centre side
  for (let i = 0; i < 24; i++) {
    const t = (lo + hi) / 2;
    const px = x + (WORLD.cx - x) * t, py = y + (WORLD.cy - y) * t;
    if (onIsland(px, py, 46)) hi = t; else lo = t;
  }
  return { x: x + (WORLD.cx - x) * hi, y: y + (WORLD.cy - y) * hi };
}
ARUNIKA.safeLand = safeLand;

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/* What ground is under a point? Drives real movement rules:
   roads are fast, forest and mud slow you, the river ford
   soaks the parcel, bridges keep you dry. */
function terrainAt(x, y) {
  for (const lm of LANDMARKS)              // village plaza is firm ground
    if (Math.hypot(x - lm.x, y - lm.y) < 74) return "road";
  for (const b of BRIDGES) if (Math.hypot(x - b.x, y - b.y) < 62) return "bridge";
  for (let i = 0; i < RIVER.length - 1; i++) {
    if (distToSegment(x, y, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]) < 40)
      return "ford";
  }
  const dl = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
  if (dl < 1) return "ford";
  for (const [a, b] of PATHS) {
    const A = byName[a], B = byName[b];
    if (distToSegment(x, y, A.x, A.y, B.x, B.y) < 34) return "road";
  }
  for (const f of FORESTS) {
    if (((x - f.x) / f.rx) ** 2 + ((y - f.y) / f.ry) ** 2 < 1) return "forest";
  }
  if (Math.hypot(x - 1030, y - 1210) < 230) return "mud";      // rice terraces
  if (Math.hypot(x - 1960, y - 1300) < 220) return "salt";
  return "grass";
}
ARUNIKA.terrainAt = terrainAt;

/* Scenery generated once: four tree kinds, houses with colored
   roofs, rocks, glowing starfruit pickups along the way. */
const trees = [], rocks = [], houses = [], starfruit = [], flowers = [];
function inForest(x, y) {
  return FORESTS.some((f) => ((x - f.x) / f.rx) ** 2 + ((y - f.y) / f.ry) ** 2 < 1);
}
for (let i = 0; i < 2600; i++) {
  const x = rand() * WORLD.w, y = rand() * WORLD.h;
  if (!onIsland(x, y, 95)) continue;
  const t = terrainAt(x, y);
  if (t === "road" || t === "ford" || t === "bridge" || t === "mud" || t === "salt") continue;
  const dense = inForest(x, y);
  if (!dense && rand() < 0.62) continue;              // woods thick, meadows open
  if (LANDMARKS.some((l) => Math.hypot(x - l.x, y - l.y) < (dense ? 95 : 155))) continue;
  const kind = x < 800 && y > 700 ? "palm" : x > 1850 ? "pine"
    : rand() < 0.13 ? "pink" : "round";
  trees.push({ x, y, r: (kind === "pine" ? 13 : 16) + rand() * 17, kind, sway: rand() * Math.PI * 2 });
}
for (let i = 0; i < 120; i++) {
  const x = rand() * WORLD.w, y = rand() * WORLD.h;
  if (onIsland(x, y, 70)) rocks.push({ x, y, r: 6 + rand() * 13 });
}
const ROOFS = ["#b5543c", "#3c6eb5", "#7a4fa3", "#c98a2d", "#2e7d6b"];
for (const lm of LANDMARKS) {
  for (let i = 0; i < lm.houses; i++) {
    const a = rand() * Math.PI * 2, d = 108 + rand() * 92;
    const hx = lm.x + Math.cos(a) * d, hy = lm.y + Math.sin(a) * d * 0.7;
    if (!onIsland(hx, hy, 60)) continue;
    const ht = terrainAt(hx, hy);
    if (ht === "ford" || ht === "road" || ht === "bridge") continue;
    houses.push({ x: hx, y: hy, w: 46 + rand() * 26, roof: ROOFS[(i + lm.x) % ROOFS.length],
                  wall: ["#fdf6e3", "#f7e8c9", "#e8f0e4"][i % 3] });
  }
}
for (let i = 0; i < 26; i++) {
  let x, y, guard = 0;
  do { x = rand() * WORLD.w; y = rand() * WORLD.h; guard++; }
  while ((!onIsland(x, y, 130) || terrainAt(x, y) === "ford") && guard < 60);
  starfruit.push({ x, y, taken: false, bob: rand() * Math.PI * 2 });
}
for (let i = 0; i < 700; i++) {
  const x = rand() * WORLD.w, y = rand() * WORLD.h;
  if (onIsland(x, y, 80)) flowers.push({ x, y, c: ["#ffd54f", "#f48fb1", "#fff8e1", "#b39ddb"][i % 4] });
}
ARUNIKA.trees = trees;
ARUNIKA.rocks = rocks;
ARUNIKA.houses = houses;
ARUNIKA.starfruit = starfruit;
ARUNIKA.flowers = flowers;
