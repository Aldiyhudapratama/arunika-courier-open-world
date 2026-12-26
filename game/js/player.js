"use strict";
/* ============================================================
   player.js — game state, input (keyboard + mouse waypoint +
   wheel zoom + touch), weighted movement (scooter momentum,
   lean and dust; terrain slows you for real), and the E-key
   interaction: pick up, deliver, mount, discover.
   ============================================================ */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let viewW = 0, viewH = 0;
function resize() {
  viewW = canvas.width = window.innerWidth;
  viewH = canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();
ARUNIKA.canvas = canvas;
ARUNIKA.ctx = ctx;
ARUNIKA.view = () => ({ w: viewW, h: viewH });

const NPC_DEFS = [
  ["Sinta the fisher", "Tidebell Harbor", "The tide bells rang twice today, courier!"],
  ["Pak Raka", "Palmshade Village", "Mind the ford after rain — parcels hate wet feet."],
  ["Mira the baker", "Lantern Market", "That wedding cake? Ride gentle, ride proud."],
  ["Old Wira", "Windmill Hill", "Shortcut through the pines is quick... and muddy."],
  ["Nara", "Turtle Cove", "Turtles nested at the cove again last night."],
  ["Bimo", "Bamboo Grove", "Festival lanterns tonight at the market!"],
  ["Sari", "Emerald Rice Terraces", "Rice seed in, harvest out. Thank you!"],
  ["Keeper Lumo", "Coral Lighthouse", "Lamp oil keeps Arunika safe. Hurry, friend."],
  ["Dewi", "Starfruit Orchard", "Starfruit is sweetest right off the tree."],
  ["Tama", "Misty Falls", "Heard a star fall last night. Look for the glow!"],
];

const state = {};
ARUNIKA.state = state;
function resetGame() {
  state.player = { x: 700, y: 1060, vx: 0, vy: 0, face: 1, walkPhase: 0, lean: 0 };
  state.scooter = { x: 762, y: 1085, angle: -0.4 };
  state.riding = false;
  state.questIndex = 0;
  state.carrying = false;
  state.parcelCondition = 100;      // mud and fords wear it down
  state.routeMode = "safe";         // "safe" | "shortcut" (F key)
  state.offRoadMetres = 0;          // tracked while carrying
  state.onRoadMetres = 0;
  state.coins = 20;
  state.energy = 100;
  state.delivered = 0;
  state.discovered = 0;
  state.clock = 0.335;              // 0 = midnight, ~08:02 golden morning
  state.elapsed = 0;
  state.paused = false;
  state.showMap = false;
  state.finished = false;
  state.toast = "";
  state.toastUntil = 0;
  state.waypoint = null;            // mouse click-to-move flag
  state.hover = null;               // landmark under the mouse
  state.mouse = { x: 0, y: 0 };
  state.zoom = 0.84;
  state.starfall = null;            // {x,y,until} night event
  state.particles = [];
  state.stars = 0;                  // delivery rating stars (max 3 each)
  state.ratings = [];
  state.achievements = {};          // id -> true
  state.talked = {};                // villager name -> true
  state.journal = false;            // J / Tab quest journal overlay
  state.photo = false;              // H photo mode hides the HUD
  state.endless = false;            // G after finishing: generated deliveries
  state.endlessDone = 0;
  state.padVec = { x: 0, y: 0 };    // gamepad left stick
  state.toastQueue = [];
  state.deliveryCard = null;        // close-up card after each delivery (v8)
  try { state.bestScore = +(localStorage.getItem("arunika-best") || 0); }
  catch (e) { state.bestScore = 0; }
  QUESTS.length = 6;                // drop generated endless quests
  state.started = false;            // start card until first input
  state.pickupSafeMetres = 0;
  if (ARUNIKA.resetStarfall) ARUNIKA.resetStarfall();
  if (ARUNIKA.snapCamera) ARUNIKA.snapCamera();
  for (const s of starfruit) s.taken = false;
  for (const d of DISCOVERIES) d.found = false;
  state.npcs = NPC_DEFS.map(([name, home, line], i) => ({
    name, line, home: byName[home],
    x: byName[home].x + 55, y: byName[home].y + 38,
    tx: byName[home].x, ty: byName[home].y,
    hue: (i * 47 + 15) % 360, wait: rand() * 3, saidAt: -99, phase: rand() * 6,
  }));
}
ARUNIKA.resetGame = resetGame;
resetGame();

function toast(msg, seconds, priority) {
  if (!priority && state.toast && state.elapsed < state.toastUntil) {
    if (state.toastQueue.length < 4) state.toastQueue.push([msg, seconds || 3.5]);
    return;
  }
  state.toast = msg;
  state.toastUntil = state.elapsed + (seconds || 3.5);
}
function unlock(id) {
  if (state.achievements[id]) return;
  state.achievements[id] = true;
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (a) { toast("🏅 Achievement: " + a.icon + " " + a.name + " — " + a.desc, 3.6);
           ARUNIKA.sfx && ARUNIKA.sfx("discover"); }
}
ARUNIKA.unlock = unlock;
ARUNIKA.toast = toast;
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
ARUNIKA.dist = dist;

/* ---------- keyboard ---------- */
const keys = {};
window.addEventListener("keydown", (e) => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; // typing in chat
  const k = e.key.toLowerCase();
  keys[k] = true;
  state.started = true;
  if (e.repeat) return;              // holding a key must not re-toggle
  ARUNIKA.audioUnlock && ARUNIKA.audioUnlock();
  if (k === "e") interact();
  if (k === "f") toggleRoute();
  if (k === "m") state.showMap = !state.showMap;
  if (k === "p") state.paused = !state.paused;
  if (k === "n") ARUNIKA.toggleSound && ARUNIKA.toggleSound();
  if (k === "j" || k === "tab") state.journal = !state.journal;
  if (k === "h") { state.photo = !state.photo;
                   document.getElementById("hint").style.display = state.photo ? "none" : ""; }
  if (k === "g" && state.finished) startEndless();
  if (k === "t" && !state.finished) {   // skip +2h: see dusk/night systems
    state.clock = (state.clock + 2 / 24) % 1;
    state.elapsed += 50;                // time bonus pays for the skip
    toast("⏩ Time skips ahead two hours…", 2.2);
  }
  if (k === "escape") { state.journal = false; state.showMap = false; state.photo = false;
                        document.getElementById("hint").style.display = ""; }
  if (k === "r" && state.finished) resetGame();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) e.preventDefault();
});
window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
window.addEventListener("blur", () => {   // alt-tab must not leave keys stuck
  for (const k in keys) keys[k] = false;
  touchVec.x = touchVec.y = 0;
  state.padVec.x = state.padVec.y = 0;
});

function toggleRoute() {
  state.routeMode = state.routeMode === "safe" ? "shortcut" : "safe";
  const t = questTarget();
  if (t) {
    const r = computeRoutes(state.player, t);
    toast(state.routeMode === "safe"
      ? "Safe road highlighted — " + r.safeMetres + " m, dry parcel"
      : "⚠ Shortcut highlighted — " + r.shortcutMetres + " m, mud & ford risk, +15 bonus", 3.2);
  }
  ARUNIKA.sfx && ARUNIKA.sfx("click");
}
ARUNIKA.toggleRoute = toggleRoute;

/* ---------- mouse: click waypoint, wheel zoom, hover names ---------- */
document.addEventListener("pointerdown", () => {
  state.started = true;
  ARUNIKA.audioUnlock && ARUNIKA.audioUnlock();
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch" || e.button !== 0) return;
  if (state.showMap || state.journal) return;   // clicks on UI are not waypoints
  const w = ARUNIKA.screenToWorld(e.clientX, e.clientY);
  if (onIsland(w.x, w.y, 40)) {
    state.waypoint = { x: w.x, y: w.y };
    ARUNIKA.sfx && ARUNIKA.sfx("click");
  }
});
canvas.addEventListener("pointermove", (e) => {
  state.mouse.x = e.clientX; state.mouse.y = e.clientY;
  const w = ARUNIKA.screenToWorld(e.clientX, e.clientY);
  state.hover = LANDMARKS.find((l) => Math.hypot(w.x - l.x, w.y - l.y) < 85) || null;
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  state.zoom = Math.max(0.55, Math.min(1.18, state.zoom * (e.deltaY < 0 ? 1.09 : 0.92)));
}, { passive: false });

/* ---------- touch controls ---------- */
const touchVec = { x: 0, y: 0 };
const isTouch = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
if (isTouch) document.body.classList.add("touch");
ARUNIKA.isTouch = isTouch;
(function setupTouch() {
  const stick = document.getElementById("stick");
  const knob = document.getElementById("knob");
  let stickId = null;
  function setKnob(dx, dy) {
    knob.style.transform = "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px))";
  }
  function moveStick(e) {
    const r = stick.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 8, d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    setKnob(dx, dy);
    touchVec.x = Math.abs(dx) < 8 ? 0 : dx / max;
    touchVec.y = Math.abs(dy) < 8 ? 0 : dy / max;
  }
  stick.addEventListener("pointerdown", (e) => {
    stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); e.preventDefault();
  });
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
  const endStick = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null; touchVec.x = 0; touchVec.y = 0; setKnob(0, 0);
  };
  stick.addEventListener("pointerup", endStick);
  stick.addEventListener("pointercancel", endStick);
  function bindButton(id, fn) {
    const el = document.getElementById(id);
    el.addEventListener("pointerdown", (e) => { el.classList.add("on"); fn(); e.preventDefault(); });
    const release = () => el.classList.remove("on");
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("pointerleave", release);
  }
  bindButton("btnInteract", () => { if (state.finished) resetGame(); else interact(); });
  bindButton("btnRoute", toggleRoute);
  bindButton("btnMap", () => { state.showMap = !state.showMap; });
  bindButton("btnPause", () => { state.paused = !state.paused; });
  bindButton("btnJournal", () => { state.journal = !state.journal; });
})();

/* ---------- interaction ---------- */
function interact() {
  if (state.paused || state.finished) return;
  const p = state.player, q = currentQuest();
  const target = questTarget();
  const atTarget = q && dist(p, target) < 92;
  if (atTarget) {
    if (state.riding) { state.riding = false;
      state.scooter.x = p.x + 30; state.scooter.y = p.y + 12; p.vx = p.vy = 0; }
    if (!state.carrying) {
      state.carrying = true;
      state.parcelCondition = 100;
      state.offRoadMetres = 0; state.onRoadMetres = 0;
      state.pickupSafeMetres = computeRoutes(p, byName[q.to]).safeMetres;
      toast("📦 Picked up " + q.cargo + " — to " + q.to + "! F picks your route.", 4, true);
      ARUNIKA.sfx && ARUNIKA.sfx("pickup");
    } else {
      deliver(q);
    }
    return;
  }
  if (!state.riding && dist(p, state.scooter) >= 62) {
    const npc = state.npcs.find((n) => dist(p, n) < 80 && state.elapsed - (n.talkedAt || -99) > 4);
    if (npc) {
      npc.talkedAt = state.elapsed;
      state.talked[npc.name] = true;
      if (Object.keys(state.talked).length >= 3) unlock("friendly");
      const hidden = DISCOVERIES.filter((d) => !d.found)
        .sort((a, b) => dist(p, a) - dist(p, b))[0];
      let hint = "";
      if (hidden) {
        const dirs = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
        const ang = Math.atan2(hidden.y - p.y, hidden.x - p.x);
        const dir = dirs[Math.round(((ang * 180 / Math.PI) + 360) / 45) % 8];
        hint = " (Psst — something sparkles " + Math.round(dist(p, hidden) / 4) + " m " + dir + ".)";
      }
      toast("💬 " + npc.name + ": \u201c" + npc.line + "\u201d" + hint, 5);
      ARUNIKA.sfx && ARUNIKA.sfx("click");
      return;
    }
  }
  if (!state.riding && dist(p, state.scooter) < 62) {
    state.riding = true;
    toast("🛵 On the scooter. E to hop off, F for route choice.", 2.6);
    ARUNIKA.sfx && ARUNIKA.sfx("mount");
    return;
  }
  if (state.riding) {
    state.riding = false;
    state.scooter.x = p.x + 30; state.scooter.y = p.y + 12;
    p.vx = p.vy = 0;
    toast("Parked the scooter.", 1.8);
  }
}
ARUNIKA.interact = interact;

function startEndless() {
  state.endless = true;
  state.finished = false;
  QUESTS.push(makeEndlessQuest(state.endlessDone));
  toast("♾ Endless shift! New parcels keep coming — " +
        currentQuest().cargo + " at " + currentQuest().from + ".", 5);
  ARUNIKA.sfx && ARUNIKA.sfx("pickup");
}
ARUNIKA.startEndless = startEndless;

function deliver(q) {
  state.carrying = false;
  const total = state.offRoadMetres + state.onRoadMetres;
  const shortcutBonus = total > 120 && state.offRoadMetres / total > 0.55 &&
    (!state.pickupSafeMetres || total <= state.pickupSafeMetres * 1.3) ? 15 : 0;
  const repair = state.parcelCondition < 85 ? Math.round((85 - state.parcelCondition) / 3) : 0;
  const pay = q.reward + shortcutBonus - repair;
  state.coins += pay;
  state.delivered++;
  const rating = state.parcelCondition >= 90 ? 3 : state.parcelCondition >= 65 ? 2 : 1;
  state.ratings.push(rating);
  state.stars += rating;
  if (state.delivered === 1) unlock("first-delivery");
  if (state.parcelCondition >= 95) unlock("pristine");
  if (shortcutBonus) unlock("shortcut");
  if (q.endless) { state.endlessDone++; if (state.endlessDone >= 3) unlock("endless-3"); }
  state.questIndex++;
  ARUNIKA.sfx && ARUNIKA.sfx("deliver");
  state.deliveryCard = {
    cargo: q.cargo, to: q.to, rating, pay, shortcutBonus, repair,
    likes: rating * 7, route: shortcutBonus ? "SHORTCUT" : "SAFE ROAD",
    until: state.elapsed + 6,
  };
  let msg = "✅ Delivered " + "★".repeat(rating) + "☆".repeat(3 - rating) + "! +" + pay + " coins";
  if (shortcutBonus) msg += " (incl. +15 shortcut bonus)";
  if (repair) msg += " (−" + repair + " parcel repair)";
  if (state.questIndex >= QUESTS.length && state.endless) {
    QUESTS.push(makeEndlessQuest(state.endlessDone));
    toast(msg + ". Next parcel: " + currentQuest().cargo + " at " + currentQuest().from + ".", 4.5);
  } else if (state.questIndex >= QUESTS.length) {
    state.finished = true;
    unlock("all-six");
    const taken = starfruit.filter((x) => x.taken).length;
    const score = state.coins + taken * 5 + state.discovered * 10 +
                  (ARUNIKA.timeBonus ? ARUNIKA.timeBonus() : 0);
    if (score > state.bestScore) {
      state.bestScore = score;
      try { localStorage.setItem("arunika-best", String(score)); } catch (e) {}
    }
    toast(msg + " — all six done! G = endless shift, R = new day.", 8, true);
  } else {
    toast(msg + ". Next: " + currentQuest().cargo + " at " + currentQuest().from + ".", 4.5, true);
  }
}

/* ---------- movement with weight ----------
   Velocity eases toward the input direction (heavier on the
   scooter), terrain scales top speed, and dust kicks up when
   riding fast off-road. Energy drains riding/sprinting and
   refills walking; starfruit tops it up. */
function raining() {
  const c = state.clock;
  return (c > 0.44 && c < 0.50) || (c > 0.78 && c < 0.85);
}
ARUNIKA.raining = raining;

const TERRAIN_SPEED = { road: 1.12, bridge: 1.05, grass: 0.92, salt: 0.9, forest: 0.62, mud: 0.55, ford: 0.45 };

function stepPlayer(dt) {
  const p = state.player;
  if (!onIsland(p.x, p.y, 46)) { // never strand the courier in the sea
    const land = safeLand(p.x, p.y); p.x = land.x; p.y = land.y; p.vx = 0; p.vy = 0;
  }
  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (touchVec.x || touchVec.y) { mx = touchVec.x; my = touchVec.y; }
  if (state.padVec.x || state.padVec.y) { mx = state.padVec.x; my = state.padVec.y; }
  if ((mx || my)) state.waypoint = null;
  if (!mx && !my && state.waypoint) {
    const dx = state.waypoint.x - p.x, dy = state.waypoint.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) state.waypoint = null;
    else { mx = dx / d; my = dy / d; }
  }
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }

  const ground = terrainAt(p.x, p.y);
  state.ground = ground;
  const sprinting = keys.shift && !state.riding && state.energy > 1;
  let top = state.riding ? (raining() ? 300 : 395) : sprinting ? 248 : 162;
  top *= TERRAIN_SPEED[ground] || 1;
  if (state.riding && state.energy <= 0) top = 165;

  const ease = state.riding ? 2.6 : 7.5;             // scooter has momentum
  p.vx += (mx * top - p.vx) * Math.min(1, ease * dt);
  p.vy += (my * top - p.vy) * Math.min(1, ease * dt);
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  if (onIsland(nx, ny, 46)) { p.x = nx; p.y = ny; }
  else if (onIsland(nx, p.y, 46)) { p.x = nx; p.vy = 0; }
  else if (onIsland(p.x, ny, 46)) { p.y = ny; p.vx = 0; }
  else { p.vx = 0; p.vy = 0; }

  const speed = Math.hypot(p.vx, p.vy);
  if (state.riding && speed > 380) unlock("speed");
  if (state.riding && raining() && speed > 200) unlock("rain-rider");
  if (Math.abs(p.vx) > 12) p.face = Math.sign(p.vx);
  if (speed > 14) p.walkPhase += dt * (state.riding ? 3.2 : speed / 17);
  p.lean += (((state.riding ? p.vx / 900 : 0)) - p.lean) * Math.min(1, 6 * dt);

  if (state.riding) {
    state.energy = Math.max(0, state.energy - dt * 2.1);
    state.scooter.x = p.x; state.scooter.y = p.y;
    if (speed > 30) state.scooter.angle = Math.atan2(p.vy, p.vx);
    if (speed > 190 && ground !== "road" && rand() < 0.55)
      spawnParticle(p.x - p.vx * 0.05, p.y + 8, -p.vx * 0.12, -26 - rand() * 30, "rgba(214,188,140,.55)", 5 + rand() * 7, 0.7);
    if (ground === "ford" && speed > 60 && rand() < 0.7)
      spawnParticle(p.x, p.y + 10, (rand() - 0.5) * 90, -70 - rand() * 60, "rgba(190,230,255,.8)", 3.5, 0.5);
  }
  if (sprinting && speed > 40) state.energy = Math.max(0, state.energy - dt * 6);
  if (!state.riding && !sprinting) state.energy = Math.min(100, state.energy + dt * 3.6);

  /* Route bookkeeping + parcel wear while carrying. */
  if (state.carrying && speed > 20) {
    const metres = speed * dt / 4;
    if (ground === "road" || ground === "bridge") state.onRoadMetres += metres;
    else state.offRoadMetres += metres;
    if (ground === "ford") state.parcelCondition = Math.max(0, state.parcelCondition - dt * 18);
    else if (ground === "mud" || ground === "forest")
      state.parcelCondition = Math.max(0, state.parcelCondition - dt * 8);
  }

  for (const s of starfruit) {
    if (!s.taken && dist(p, s) < 36) {
      s.taken = true;
      state.energy = Math.min(100, state.energy + 18);
      toast("⭐ Starfruit! +energy", 1.5);
      ARUNIKA.sfx && ARUNIKA.sfx("star");
    }
  }
  for (const d of DISCOVERIES) {
    if (!d.found && dist(p, d) < 58) {
      d.found = true;
      state.discovered++;
      state.coins += d.reward;
      if (state.discovered >= 4) unlock("explorer");
      if (state.discovered >= 8) unlock("cartographer");
      toast("✨ Discovery: " + d.name + "! +" + d.reward + " coins (" +
            state.discovered + "/8 hidden places)", 4.2);
      ARUNIKA.sfx && ARUNIKA.sfx("discover");
      for (let i = 0; i < 22; i++)
        spawnParticle(d.x, d.y - 20, (rand() - 0.5) * 170, -60 - rand() * 130, "#ffd54f", 3.5, 0.9);
    }
  }
  if (state.starfall && dist(p, state.starfall) < 62) {
    state.coins += 30;
    unlock("star-catcher");
    toast("🌠 Starfall shard collected! +30 coins", 4);
    ARUNIKA.sfx && ARUNIKA.sfx("discover");
    state.starfall = null;
  }
}
ARUNIKA.stepPlayer = stepPlayer;

function spawnParticle(x, y, vx, vy, color, r, life) {
  if (state.particles.length > 260) return;
  state.particles.push({ x, y, vx, vy, color, r, life, maxLife: life });
}
ARUNIKA.spawnParticle = spawnParticle;
