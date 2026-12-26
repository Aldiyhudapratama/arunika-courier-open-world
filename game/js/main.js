"use strict";
/* ============================================================
   main.js — camera that frames the distance (smooth follow
   with lookahead toward travel and the quest target), the
   day clock and weather, NPC villagers walking the roads,
   the night starfall event, particles, and the main loop.
   ============================================================ */

function snapCamera() {
  cam.x = state.player.x;
  cam.y = state.player.y;
}
ARUNIKA.snapCamera = snapCamera;

function stepCamera(dt) {
  const p = state.player;
  const target = questTarget();
  /* lookahead: frame where you are heading, bias toward target */
  let lookX = p.x + p.vx * 0.55, lookY = p.y + p.vy * 0.55;
  if (target) {
    lookX += Math.max(-170, Math.min(170, (target.x - p.x) * 0.16));
    lookY += Math.max(-110, Math.min(110, (target.y - p.y) * 0.16));
  }
  const ease = Math.min(1, 3.4 * dt);
  cam.x += (lookX - cam.x) * ease;
  cam.y += (lookY - cam.y) * ease;
  cam.x = Math.max(430, Math.min(WORLD.w - 430, cam.x));
  cam.y = Math.max(330, Math.min(WORLD.h - 330, cam.y));
}

function stepNPCs(dt) {
  for (const n of state.npcs) {
    if (n.wait > 0) { n.wait -= dt; }
    else {
      const d = Math.hypot(n.tx - n.x, n.ty - n.y);
      if (d < 10) {
        for (let g = 0; g < 12; g++) {      // wander on land, not in the sea
          const a = rand() * Math.PI * 2, r = 50 + rand() * 150;
          n.tx = n.home.x + Math.cos(a) * r;
          n.ty = n.home.y + Math.sin(a) * r * 0.72;
          if (onIsland(n.tx, n.ty, 70) && terrainAt(n.tx, n.ty) !== "ford") break;
        }
        n.wait = 1 + rand() * 3.5;
      } else {
        n.phase += dt * 7;
        n.x += ((n.tx - n.x) / d) * 46 * dt;
        n.y += ((n.ty - n.y) / d) * 46 * dt;
      }
    }
    if (ARUNIKA.dist(state.player, n) < 105 && state.elapsed - n.saidAt > 16)
      n.saidAt = state.elapsed;
  }
}

/* Starfall: once each night a shard lands somewhere glowing;
   reaching it before dawn pays 30 coins. */
let starfallNight = -1;
ARUNIKA.resetStarfall = () => { starfallNight = -1; };
function stepStarfall() {
  const nightId = Math.floor(state.elapsed / 600);
  const isNight = state.clock > 0.86 || state.clock < 0.2;
  if (isNight && starfallNight !== nightId && !state.starfall) {
    starfallNight = nightId;
    let x, y, guard = 0;
    do { x = 350 + rand() * 1900; y = 300 + rand() * 1150; guard++; }
    while (!onIsland(x, y, 140) && guard < 50);
    state.starfall = { x, y };
    ARUNIKA.toast("🌠 A star fell somewhere on Arunika — find the blue glow before dawn!", 5);
  }
  if (!isNight && state.starfall) state.starfall = null;
}

/* Gamepad: left stick rides, A interact, X route, Y map,
   Back journal, Start pause (edge-triggered buttons). */
const padPrev = {};
function pollGamepad() {
  let pads = [];
  try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { pads = []; }
  const gp = [...pads].find(Boolean);
  if (!gp) { state.padVec.x = state.padVec.y = 0; return; }
  const dz = (v) => Math.abs(v) < 0.18 ? 0 : v;
  state.padVec.x = dz(gp.axes[0] || 0);
  state.padVec.y = dz(gp.axes[1] || 0);
  const press = (i, fn) => {
    const down = !!(gp.buttons[i] && gp.buttons[i].pressed);
    if (down && !padPrev[i]) { ARUNIKA.audioUnlock && ARUNIKA.audioUnlock(); fn(); }
    padPrev[i] = down;
  };
  press(0, () => { if (state.finished) ARUNIKA.startEndless(); else ARUNIKA.interact(); });
  press(2, () => ARUNIKA.toggleRoute());
  press(3, () => { state.showMap = !state.showMap; });
  press(8, () => { state.journal = !state.journal; });
  press(9, () => { state.paused = !state.paused; });
}

function stepWorld(dt) {
  pollGamepad();
  if (state.journal) return;               // reading the journal freezes the day
  if (state.toastQueue.length && state.elapsed >= state.toastUntil) {
    const [msg, sec] = state.toastQueue.shift();
    state.toast = msg; state.toastUntil = state.elapsed + sec;
  }
  if (state.paused || state.finished) return;
  state.elapsed += dt;
  state.clock = (state.clock + dt / 600) % 1;   // a full day in ten minutes
  ARUNIKA.stepPlayer(dt);
  stepNPCs(dt);
  stepStarfall();
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 130 * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}
ARUNIKA.stepWorld = stepWorld;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stepWorld(dt);
  stepCamera(dt);
  ARUNIKA.drawWorld();
  ARUNIKA.drawHUD();
  ARUNIKA.drawEndCard();
  ARUNIKA.updateEngine();
  requestAnimationFrame(frame);
}
ARUNIKA.toast("📦 Pick up the lamp oil at Tidebell Harbor, courier! F = safe road / shortcut.", 5.5);
snapCamera();
requestAnimationFrame(frame);
