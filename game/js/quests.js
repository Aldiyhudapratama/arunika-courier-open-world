"use strict";
/* ============================================================
   quests.js — the courier's day: 6 deliveries between the
   12 landmarks, the route-choice system (safe road vs risky
   shortcut, with distance, terrain risk and a bonus for
   cutting across country), and 8 hidden discovery sites
   that reward leaving the road.
   ============================================================ */

const QUESTS = [
  { cargo: "a crate of lamp oil",              from: "Tidebell Harbor",       to: "Coral Lighthouse",    reward: 30 },
  { cargo: "two sacks of rice seed",           from: "Emerald Rice Terraces", to: "Palmshade Village",   reward: 25 },
  { cargo: "a wedding cake",                   from: "Lantern Market",        to: "Windmill Hill",       reward: 45 },
  { cargo: "a box of medicine",                from: "Turtle Cove",           to: "Misty Falls",         reward: 40 },
  { cargo: "a bundle of festival lanterns",    from: "Bamboo Grove",          to: "Lantern Market",      reward: 35 },
  { cargo: "one sealed parcel (do not shake)", from: "Sunken Shrine",         to: "Starfruit Orchard",   reward: 60 },
];
ARUNIKA.QUESTS = QUESTS;

/* Hidden places off the road. They sparkle only when you are
   near; finding one pays coins and marks it on your map. */
const DISCOVERIES = [
  { name: "Whispering Stone Circle", x: 880,  y: 610,  icon: "🗿", reward: 18 },
  { name: "Old Pirate Cache",        x: 300,  y: 1060, icon: "💰", reward: 25 },
  { name: "Moonlit Hot Spring",      x: 1210, y: 300,  icon: "♨",  reward: 18 },
  { name: "Giant Turtle Shell",      x: 470,  y: 700,  icon: "🐢", reward: 15 },
  { name: "Sky Lantern Tree",        x: 2050, y: 1010, icon: "🏮", reward: 20 },
  { name: "Sunken Bell",             x: 1760, y: 600,  icon: "🔔", reward: 22 },
  { name: "Crystal Cave Mouth",      x: 1420, y: 380,  icon: "💎", reward: 24 },
  { name: "Forgotten Watchtower",    x: 2200, y: 1120, icon: "🗼", reward: 20 },
];
for (const d of DISCOVERIES) d.found = false;
ARUNIKA.DISCOVERIES = DISCOVERIES;

/* --- route graph: Dijkstra over the road network --- */
const ROAD_GRAPH = {};
for (const lm of LANDMARKS) ROAD_GRAPH[lm.name] = [];
for (const [a, b] of PATHS) {
  const d = Math.hypot(byName[a].x - byName[b].x, byName[a].y - byName[b].y);
  ROAD_GRAPH[a].push({ to: b, d });
  ROAD_GRAPH[b].push({ to: a, d });
}
function shortestRoadPath(fromName, toName) {
  const dist = { [fromName]: 0 }, prev = {}, seen = new Set();
  while (true) {
    let node = null, best = Infinity;
    for (const n in dist) if (!seen.has(n) && dist[n] < best) { best = dist[n]; node = n; }
    if (node === null || node === toName) break;
    seen.add(node);
    for (const e of ROAD_GRAPH[node]) {
      const nd = dist[node] + e.d;
      if (dist[e.to] === undefined || nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = node; }
    }
  }
  const path = [toName];
  while (path[0] !== fromName) {
    if (!prev[path[0]]) return [fromName, toName];
    path.unshift(prev[path[0]]);
  }
  return path;
}
function nearestLandmark(p) {
  let best = LANDMARKS[0], bd = Infinity;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(p.x - lm.x, p.y - lm.y);
    if (d < bd) { bd = d; best = lm; }
  }
  return best;
}
function polylineLength(points) {
  let sum = 0;
  for (let i = 0; i < points.length - 1; i++)
    sum += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
  return sum;
}

/* The two routes to the current target, recomputed as you move:
   - SAFE: golden line along real roads (fast ground, dry parcel)
   - SHORTCUT: magenta line across country (shorter, but forest,
     mud and the river ford slow you and soak the parcel)
   Pressing F switches which one is highlighted and followed
   by the waypoint arrow. Delivering mostly off-road earns a
   shortcut bonus; a soaked parcel costs repair coins. */
function computeRoutes(player, target) {
  /* Start node = whichever landmark minimises walk-to-road +
     road-to-target, so the golden line never doubles back. */
  let roadNames = null, bestTotal = Infinity;
  for (const lm of LANDMARKS) {
    const names = shortestRoadPath(lm.name, target.name);
    const roadLen = polylineLength(names.map((n) => byName[n]));
    const total = Math.hypot(player.x - lm.x, player.y - lm.y) + roadLen;
    if (total < bestTotal) { bestTotal = total; roadNames = names; }
  }
  const safe = [{ x: player.x, y: player.y }];
  for (const n of roadNames) safe.push({ x: byName[n].x, y: byName[n].y });
  if (safe[safe.length - 1].x !== target.x) safe.push({ x: target.x, y: target.y });

  // Shortcut bends through one cross-country waypoint so it
  // visibly leaves the road instead of hugging it.
  const mx = (player.x + target.x) / 2, my = (player.y + target.y) / 2;
  const dx = target.x - player.x, dy = target.y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  /* Bend stays wide even when the road is direct (Market ->
     Windmill), so the magenta line really leaves the road;
     it is usually shorter, but the mud/ford risk is the price. */
  const bend = Math.max(95, Math.min(200, len * 0.24));
  const shortcut = [
    { x: player.x, y: player.y },
    { x: mx - (dy / len) * bend, y: my + (dx / len) * bend },
    { x: target.x, y: target.y },
  ];
  return {
    safe, shortcut,
    safeMetres: Math.round(polylineLength(safe) * 1.08 / 4),  // roads curve
    shortcutMetres: Math.round(polylineLength(shortcut) / 4),
  };
}
ARUNIKA.computeRoutes = computeRoutes;
ARUNIKA.shortestRoadPath = shortestRoadPath;

function currentQuest() { return QUESTS[ARUNIKA.state.questIndex] || null; }
function questTarget() {
  const q = currentQuest();
  if (!q) return null;
  return byName[ARUNIKA.state.carrying ? q.to : q.from];
}
ARUNIKA.currentQuest = currentQuest;
ARUNIKA.questTarget = questTarget;

/* --- achievements: small goals that reward exploring --- */
const ACHIEVEMENTS = [
  { id: "first-delivery", icon: "📦", name: "First Parcel",    desc: "Deliver your first parcel" },
  { id: "pristine",       icon: "🎁", name: "Pristine Post",   desc: "Deliver with parcel condition 95+" },
  { id: "shortcut",       icon: "⚡", name: "Shortcut Artist", desc: "Earn the off-road shortcut bonus" },
  { id: "explorer",       icon: "🧭", name: "Explorer",        desc: "Find 4 hidden places" },
  { id: "cartographer",   icon: "🗺", name: "Cartographer",    desc: "Find all 8 hidden places" },
  { id: "star-catcher",   icon: "🌠", name: "Star Catcher",    desc: "Collect a starfall shard" },
  { id: "friendly",       icon: "💬", name: "Island Friend",   desc: "Chat with 3 villagers" },
  { id: "speed",          icon: "🛵", name: "Tailwind",        desc: "Ride faster than 380 on the scooter" },
  { id: "rain-rider",     icon: "🌧", name: "Rain Rider",      desc: "Ride fast through the rain" },
  { id: "all-six",        icon: "🌅", name: "Day Complete",    desc: "Finish all six deliveries" },
  { id: "endless-3",      icon: "♾", name: "Never Off Duty",  desc: "Finish 3 endless deliveries" },
];
ARUNIKA.ACHIEVEMENTS = ACHIEVEMENTS;

/* --- endless deliveries after the six: generated courier work
   between random landmarks, reward scaled by road distance --- */
const ENDLESS_CARGO = [
  "a jar of wild honey", "fresh fish on ice", "a bag of coffee beans",
  "spare scooter parts", "a birthday cake", "rolls of batik cloth",
  "a crate of mangoes", "lamp wicks and oil", "a repaired kite",
  "seedlings in clay pots", "a stack of storybooks", "dried seaweed bundles",
];
function makeEndlessQuest(n) {
  const from = LANDMARKS[Math.floor(rand() * LANDMARKS.length)];
  let to = from;
  while (to === from) to = LANDMARKS[Math.floor(rand() * LANDMARKS.length)];
  const metres = Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 4);
  return {
    cargo: ENDLESS_CARGO[n % ENDLESS_CARGO.length],
    from: from.name, to: to.name,
    reward: 20 + Math.round(metres / 12),
    endless: true,
  };
}
ARUNIKA.makeEndlessQuest = makeEndlessQuest;
