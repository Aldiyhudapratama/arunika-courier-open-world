"use strict";
/* ============================================================
   render.js — the oblique 2.5D view: layered sky and horizon
   with distant landmark silhouettes, pre-rendered terrain
   (river, lake, rice terraces, salt pans, forest belts),
   big hand-drawn landmark structures (lighthouse, windmill,
   shrine, falls mountain, lantern market, harbor), the
   golden safe-route / magenta shortcut lines, characters
   with shadows, day-night light, rain and cloud shadows.
   ============================================================ */

const cam = { x: 900, y: 950 };
ARUNIKA.cam = cam;
const Y_SQUASH = 0.72;

function project(x, y, elev) {
  const { w, h } = ARUNIKA.view();
  const z = state.zoom;
  return {
    x: (x - cam.x) * z + w / 2,
    y: (y - cam.y) * z * Y_SQUASH + h * 0.57 - (elev || 0) * z,
  };
}
ARUNIKA.project = project;
function screenToWorld(sx, sy) {
  const { w, h } = ARUNIKA.view();
  const z = state.zoom;
  return {
    x: (sx - w / 2) / z + cam.x,
    y: (sy - h * 0.57) / (z * Y_SQUASH) + cam.y,
  };
}
ARUNIKA.screenToWorld = screenToWorld;
function horizonY() {
  const { h } = ARUNIKA.view();
  return Math.max(52, Math.min(h * 0.34, h * 0.235 - (cam.y - 890) * 0.055));
}
ARUNIKA.horizonY = horizonY;
function daylight() {
  const s = Math.sin((state.clock - 0.25) * Math.PI * 2);
  return Math.max(0, Math.min(1, s * 1.7 + 0.28));
}
ARUNIKA.daylight = daylight;

/* ---------- drawing helpers ---------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  r = Math.min(r, w / 2, h / 2);            // Safari < 16 fallback
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
ARUNIKA.rr = rr;
function text(str, x, y, size, color, align, weight) {
  ctx.font = (weight || 600) + " " + size + "px system-ui, sans-serif";
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
ARUNIKA.text = text;
function shadow(x, y, rx) {
  ctx.fillStyle = "rgba(20,45,30,.28)";
  ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y, rx, rx * 0.3, 0, 0, Math.PI * 2); ctx.fill();
}

/* ---------- pre-rendered terrain (drawn once, world coords) ---------- */
let terrainCanvas = null;
function buildTerrain() {
  const c = document.createElement("canvas");
  c.width = WORLD.w; c.height = WORLD.h;
  const g = c.getContext("2d");
  const trand = mulberry32(777);
  // sand rim + grass base with meadow patches
  g.fillStyle = "#eed9a3";
  g.beginPath(); g.ellipse(WORLD.cx, WORLD.cy, WORLD.rx, WORLD.ry, 0, 0, Math.PI * 2); g.fill();
  const grass = g.createRadialGradient(1150, 800, 200, WORLD.cx, WORLD.cy, 1250);
  grass.addColorStop(0, "#7cc35e"); grass.addColorStop(0.65, "#63ad4c"); grass.addColorStop(1, "#4f9440");
  g.fillStyle = grass;
  g.beginPath(); g.ellipse(WORLD.cx, WORLD.cy, WORLD.rx - 54, WORLD.ry - 54, 0, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 260; i++) {
    const x = trand() * WORLD.w, y = trand() * WORLD.h;
    if (!onIsland(x, y, 90)) continue;
    g.fillStyle = trand() < 0.5 ? "rgba(46,125,50,.16)" : "rgba(190,225,120,.14)";
    g.beginPath(); g.ellipse(x, y, 40 + trand() * 130, 24 + trand() * 60, trand() * 3, 0, Math.PI * 2); g.fill();
  }
  // forest floors
  for (const f of FORESTS) {
    g.fillStyle = "rgba(27,84,42,.42)";
    g.beginPath(); g.ellipse(f.x, f.y, f.rx, f.ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(46,125,50,.35)";
    g.beginPath(); g.ellipse(f.x - 30, f.y - 20, f.rx * 0.72, f.ry * 0.72, 0, 0, Math.PI * 2); g.fill();
  }
  // rice terraces: stepped flooded arcs
  for (let i = 6; i >= 0; i--) {
    g.fillStyle = ["#8fd06a", "#79c25c", "#a5dd7e", "#6ab54f"][i % 4];
    g.beginPath(); g.ellipse(1030, 1210, 70 + i * 34, 42 + i * 21, -0.12, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(140,210,235,.75)"; g.lineWidth = 5;
    g.beginPath(); g.ellipse(1030, 1210, 58 + i * 34, 34 + i * 21, -0.12, 0.15, Math.PI - 0.4); g.stroke();
  }
  // salt pans: white grid
  g.save();
  g.beginPath(); g.ellipse(1960, 1300, 235, 128, 0.12, 0, Math.PI * 2); g.clip();
  g.fillStyle = "#f4efe0"; g.fillRect(1700, 1150, 520, 300);
  g.strokeStyle = "rgba(160,170,160,.7)"; g.lineWidth = 4;
  for (let x = 1720; x < 2220; x += 62) { g.beginPath(); g.moveTo(x, 1150); g.lineTo(x - 40, 1450); g.stroke(); }
  for (let y = 1170; y < 1450; y += 46) { g.beginPath(); g.moveTo(1700, y); g.lineTo(2220, y + 26); g.stroke(); }
  g.restore();
  // lake
  const lake = g.createRadialGradient(LAKE.x - 40, LAKE.y - 30, 20, LAKE.x, LAKE.y, LAKE.rx);
  lake.addColorStop(0, "#7fd4e8"); lake.addColorStop(1, "#2e8fb8");
  g.fillStyle = lake;
  g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.ellipse(LAKE.x - 90 + i * 30, LAKE.y - 34 + (i % 3) * 30, 20, 6, 0, 0.2, Math.PI - 0.4);
    g.stroke();
  }
  // roads: wide sandy ribbons with darker edges
  g.lineCap = "round";
  for (const pass of [[40, "#c8a86b"], [32, "#e3c98f"], [24, "#eed9a8"]]) {
    g.strokeStyle = pass[1]; g.lineWidth = pass[0];
    for (const [a, b] of PATHS) {
      const A = byName[a], B = byName[b];
      g.beginPath(); g.moveTo(A.x, A.y);
      g.quadraticCurveTo((A.x + B.x) / 2, (A.y + B.y) / 2 - 30, B.x, B.y);
      g.stroke();
    }
  }
  // village plazas
  for (const lm of LANDMARKS) {
    g.fillStyle = "rgba(227,201,143,.85)";
    g.beginPath(); g.ellipse(lm.x, lm.y + 16, 92, 46, 0, 0, Math.PI * 2); g.fill();
  }
  // river over roads, then bridges back over the river
  for (const pass of [[76, "#2e8fb8"], [58, "#45aed6"], [34, "#7fd4e8"]]) {
    g.strokeStyle = pass[1]; g.lineWidth = pass[0]; g.lineJoin = "round";
    g.beginPath(); g.moveTo(RIVER[0][0], RIVER[0][1]);
    for (let i = 1; i < RIVER.length - 1; i++) {
      const xc = (RIVER[i][0] + RIVER[i + 1][0]) / 2, yc = (RIVER[i][1] + RIVER[i + 1][1]) / 2;
      g.quadraticCurveTo(RIVER[i][0], RIVER[i][1], xc, yc);
    }
    g.stroke();
  }
  for (const b of BRIDGES) {
    g.save(); g.translate(b.x, b.y); g.rotate(b.angle);
    g.fillStyle = "#8d6e63"; g.fillRect(-72, -24, 144, 48);
    g.fillStyle = "#a9826d";
    for (let x = -66; x < 72; x += 16) g.fillRect(x, -22, 11, 44);
    g.fillStyle = "#6d4c41"; g.fillRect(-72, -28, 144, 7); g.fillRect(-72, 21, 144, 7);
    g.restore();
  }
  // flowers + path pebbles
  for (const f of flowers) {
    g.fillStyle = f.c;
    g.beginPath(); g.arc(f.x, f.y, 3.2, 0, Math.PI * 2); g.fill();
  }
  terrainCanvas = c;
}

/* ---------- sky, horizon, sea ---------- */
function drawSkyAndSea() {
  const { w, h } = ARUNIKA.view();
  const hz = horizonY(), d = daylight();
  const sky = ctx.createLinearGradient(0, 0, 0, hz + 40);
  if (d > 0.75) { sky.addColorStop(0, "#7ec8e8"); sky.addColorStop(1, "#dff3e2"); }
  else if (d > 0.35) { sky.addColorStop(0, "#f7b267"); sky.addColorStop(1, "#fde8c8"); }
  else { sky.addColorStop(0, "#16224d"); sky.addColorStop(1, "#3a4a7d"); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, hz + 2);
  // sun / moon travelling the sky
  const sunX = w * (0.12 + 0.76 * ((state.clock - 0.25 + 1) % 1));
  const sunY = hz - 26 - Math.sin(Math.max(0, Math.min(1, (state.clock - 0.25) * 2)) * Math.PI) * hz * 0.55;
  if (d > 0.12) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
    glow.addColorStop(0, "rgba(255,236,170,.95)"); glow.addColorStop(1, "rgba(255,236,170,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff3b0"; ctx.beginPath(); ctx.arc(sunX, sunY, 24, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = "#f4f1de"; ctx.beginPath(); ctx.arc(w * 0.82, hz * 0.42, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    for (let i = 0; i < 60; i++) {
      const sx = (i * 211) % w, sy = (i * 97) % Math.max(30, hz - 14);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  // clouds drifting (parallax)
  ctx.fillStyle = d > 0.3 ? "rgba(255,255,255,.88)" : "rgba(200,210,240,.35)";
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 430 + state.elapsed * (7 + i * 2) - cam.x * 0.12) % (w + 360)) - 180;
    const cy = 26 + (i % 3) * hz * 0.24;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -12, 26]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r * 1.5, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // distant headlands + far lighthouse/mountain silhouettes on the horizon
  const par = -cam.x * 0.16;
  ctx.fillStyle = d > 0.3 ? "rgba(74,130,110,.75)" : "rgba(30,50,80,.9)";
  ctx.beginPath();
  ctx.moveTo(0, hz + 2);
  for (let x = 0; x <= w; x += 40) {
    const y = hz - 14 - Math.abs(Math.sin((x - par) * 0.004)) * hz * 0.42
              - Math.abs(Math.sin((x - par) * 0.011 + 2)) * 16;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, hz + 2); ctx.closePath(); ctx.fill();
  // sea below horizon
  const sea = ctx.createLinearGradient(0, hz, 0, h);
  sea.addColorStop(0, d > 0.3 ? "#2e93b8" : "#14405e");
  sea.addColorStop(1, d > 0.3 ? "#14607e" : "#0a2c44");
  ctx.fillStyle = sea; ctx.fillRect(0, hz, w, h - hz);
  ctx.strokeStyle = "rgba(255,255,255,.20)"; ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const wx = ((i * 337 - cam.x * 0.55) % (w + 80) + w + 80) % (w + 80) - 40;
    const wy = hz + 16 + ((i * 173 - cam.y * 0.4) % Math.max(60, h - hz) + h) % Math.max(60, h - hz);
    ctx.beginPath(); ctx.arc(wx, wy, 15, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
}

function drawTerrain() {
  const { w, h } = ARUNIKA.view();
  if (!terrainCanvas) buildTerrain();
  const z = state.zoom, hz = horizonY();
  const origin = project(0, 0);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, hz, w, h - hz); ctx.clip();
  ctx.drawImage(terrainCanvas, origin.x, origin.y, WORLD.w * z, WORLD.h * z * Y_SQUASH);
  // haze where land meets horizon
  const haze = ctx.createLinearGradient(0, hz, 0, hz + 90);
  haze.addColorStop(0, "rgba(220,240,235,.55)"); haze.addColorStop(1, "rgba(220,240,235,0)");
  ctx.fillStyle = haze; ctx.fillRect(0, hz, w, 90);
  ctx.restore();
}

/* ---------- routes: golden safe road vs magenta shortcut ---------- */
function drawRouteLine(points, color, width, alpha, chevrons) {
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // dark outline first so the route reads over pale roads
  ctx.globalAlpha = alpha * 0.55;
  ctx.strokeStyle = "#263238"; ctx.lineWidth = width + 5;
  ctx.setLineDash([16, 12]); ctx.lineDashOffset = -state.elapsed * 46;
  ctx.beginPath();
  points.forEach((p, i) => {
    const s = project(p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.setLineDash([16, 12]);
  ctx.lineDashOffset = -state.elapsed * 46;
  ctx.beginPath();
  points.forEach((p, i) => {
    const s = project(p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  if (chevrons) {
    ctx.fillStyle = color;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.floor(segLen / 130);
      for (let sIdx = 1; sIdx <= steps; sIdx++) {
        const t = sIdx / (steps + 1);
        const wx = a.x + (b.x - a.x) * t, wy = a.y + (b.y - a.y) * t;
        const s = project(wx, wy);
        const ang = Math.atan2((b.y - a.y) * Y_SQUASH, b.x - a.x);
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -8); ctx.lineTo(-3, 0); ctx.lineTo(-7, 8);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
  }
  ctx.restore();
}
function drawRoutes() {
  const target = questTarget();
  if (!target || state.finished) return;
  const r = computeRoutes(state.player, target);
  state.routes = r;
  const safeChosen = state.routeMode === "safe";
  drawRouteLine(r.shortcut, "#e040a0", safeChosen ? 4.5 : 8.5, safeChosen ? 0.55 : 0.97, !safeChosen);
  drawRouteLine(r.safe, "#ffc61a", safeChosen ? 9 : 4.5, safeChosen ? 0.98 : 0.55, safeChosen);
  // beacon column + pulsing ring at the target
  const s = project(target.x, target.y);
  const beam = ctx.createLinearGradient(0, s.y - 260, 0, s.y);
  beam.addColorStop(0, "rgba(255,213,79,0)"); beam.addColorStop(1, "rgba(255,213,79,.5)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(s.x - 13, s.y); ctx.lineTo(s.x - 4, s.y - 260);
  ctx.lineTo(s.x + 4, s.y - 260); ctx.lineTo(s.x + 13, s.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#ffd54f"; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 8, 52 + Math.sin(state.elapsed * 4) * 8,
              (52 + Math.sin(state.elapsed * 4) * 8) * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  text(state.carrying ? "📦 DELIVER" : "📦 PICK UP", s.x, s.y - 118, 17, "#fff8e1", "center", 800);
}

/* ---------- landmark structures (drawn big, standing up) ---------- */
function drawHouse(hs) {
  const s = project(hs.x, hs.y), z = state.zoom, w = hs.w * z;
  shadow(s.x, s.y + w * 0.3, w * 0.55);
  ctx.fillStyle = hs.wall;
  ctx.fillRect(s.x - w / 2, s.y - w * 0.52, w, w * 0.78);
  ctx.fillStyle = "rgba(0,0,0,.10)";
  ctx.fillRect(s.x + w * 0.18, s.y - w * 0.52, w * 0.32, w * 0.78);
  ctx.fillStyle = hs.roof;
  ctx.beginPath();
  ctx.moveTo(s.x - w * 0.64, s.y - w * 0.5);
  ctx.lineTo(s.x, s.y - w * 1.12);
  ctx.lineTo(s.x + w * 0.64, s.y - w * 0.5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(s.x - w * 0.11, s.y - w * 0.08, w * 0.22, w * 0.34);
  ctx.fillStyle = daylight() < 0.45 ? "#ffd54f" : "#bfe3ea";
  ctx.fillRect(s.x - w * 0.38, s.y - w * 0.36, w * 0.18, w * 0.18);
  ctx.fillRect(s.x + w * 0.2, s.y - w * 0.36, w * 0.18, w * 0.18);
}
function drawTree(t) {
  const s = project(t.x, t.y), z = state.zoom, r = t.r * z;
  const sway = Math.sin(state.elapsed * 1.3 + t.sway) * 2.2 * z;
  shadow(s.x, s.y + r * 0.55, r * 0.8);
  if (t.kind === "palm") {
    ctx.strokeStyle = "#8a6844"; ctx.lineWidth = 6 * z; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(s.x, s.y + r * 0.5);
    ctx.quadraticCurveTo(s.x + r * 0.3, s.y - r * 0.8, s.x + r * 0.55 + sway, s.y - r * 1.7);
    ctx.stroke();
    ctx.strokeStyle = "#2e9e4f"; ctx.lineWidth = 5 * z;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(s.x + r * 0.55 + sway, s.y - r * 1.7);
      ctx.quadraticCurveTo(
        s.x + r * 0.55 + sway + Math.cos(a) * r * 0.9, s.y - r * 1.7 + Math.sin(a) * r * 0.4 - r * 0.35,
        s.x + r * 0.55 + sway + Math.cos(a) * r * 1.45, s.y - r * 1.7 + Math.sin(a) * r * 0.7 + r * 0.25);
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = "#7a5230";
  ctx.fillRect(s.x - 3.5 * z, s.y - r * 0.2, 7 * z, r * 0.75);
  if (t.kind === "pine") {
    for (let i = 0; i < 3; i++) {
      const w = r * (1.25 - i * 0.32), y = s.y - r * (0.35 + i * 0.72);
      ctx.fillStyle = ["#1e6b3a", "#26804a", "#2f9957"][i];
      ctx.beginPath();
      ctx.moveTo(s.x - w + sway * i * 0.4, y);
      ctx.lineTo(s.x + sway * i * 0.4, y - r * 1.05);
      ctx.lineTo(s.x + w + sway * i * 0.4, y);
      ctx.closePath(); ctx.fill();
    }
    return;
  }
  const main = t.kind === "pink" ? "#f2a7c3" : "#2e7d32";
  const lite = t.kind === "pink" ? "#f9c9dc" : "#43a047";
  ctx.fillStyle = main;
  ctx.beginPath(); ctx.arc(s.x + sway, s.y - r * 0.95, r, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s.x - r * 0.65 + sway, s.y - r * 0.55, r * 0.68, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s.x + r * 0.65 + sway, s.y - r * 0.55, r * 0.68, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lite;
  ctx.beginPath(); ctx.arc(s.x - r * 0.32 + sway, s.y - r * 1.3, r * 0.6, 0, Math.PI * 2); ctx.fill();
}

const STRUCTURE_DRAW = {
  lighthouse(lm, s, z) {
    shadow(s.x, s.y + 14 * z, 52 * z);
    ctx.fillStyle = "#8d9aa5";
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 8 * z, 62 * z, 20 * z, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#fdf6e3" : "#d84343";
      const wBot = (46 - i * 4.5) * z, wTop = (41.5 - i * 4.5) * z;
      const yBot = s.y - i * 46 * z, yTop = s.y - (i + 1) * 46 * z;
      ctx.beginPath();
      ctx.moveTo(s.x - wBot / 2, yBot); ctx.lineTo(s.x - wTop / 2, yTop);
      ctx.lineTo(s.x + wTop / 2, yTop); ctx.lineTo(s.x + wBot / 2, yBot);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#37474f"; ctx.fillRect(s.x - 20 * z, s.y - 252 * z, 40 * z, 24 * z);
    ctx.fillStyle = "#ffd54f";
    ctx.beginPath(); ctx.arc(s.x, s.y - 240 * z, 11 * z, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c62828";
    ctx.beginPath(); ctx.moveTo(s.x - 26 * z, s.y - 252 * z);
    ctx.lineTo(s.x, s.y - 284 * z); ctx.lineTo(s.x + 26 * z, s.y - 252 * z);
    ctx.closePath(); ctx.fill();
    if (daylight() < 0.55) {  // rotating beam at dusk/night
      const a = state.elapsed * 0.55;
      ctx.save(); ctx.globalAlpha = 0.34; ctx.fillStyle = "#ffe082";
      ctx.beginPath(); ctx.moveTo(s.x, s.y - 240 * z);
      ctx.lineTo(s.x + Math.cos(a) * 430 * z, s.y - 240 * z + Math.sin(a) * 120 * z - 34 * z);
      ctx.lineTo(s.x + Math.cos(a) * 430 * z, s.y - 240 * z + Math.sin(a) * 120 * z + 34 * z);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  },
  windmill(lm, s, z) {
    shadow(s.x, s.y + 12 * z, 48 * z);
    ctx.fillStyle = "#7cb35a";
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 10 * z, 105 * z, 30 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f3e5c3";
    ctx.beginPath();
    ctx.moveTo(s.x - 34 * z, s.y); ctx.lineTo(s.x - 20 * z, s.y - 168 * z);
    ctx.lineTo(s.x + 20 * z, s.y - 168 * z); ctx.lineTo(s.x + 34 * z, s.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#b5543c";
    ctx.beginPath(); ctx.moveTo(s.x - 27 * z, s.y - 166 * z);
    ctx.lineTo(s.x, s.y - 206 * z); ctx.lineTo(s.x + 27 * z, s.y - 166 * z);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#6b4a2f"; ctx.fillRect(s.x - 9 * z, s.y - 42 * z, 18 * z, 42 * z);
    const hubY = s.y - 178 * z, rot = state.elapsed * 0.85;
    ctx.strokeStyle = "#8d6e63"; ctx.lineWidth = 6 * z; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const a = rot + i * Math.PI / 2;
      const ex = s.x + Math.cos(a) * 86 * z, ey = hubY + Math.sin(a) * 86 * z;
      ctx.beginPath(); ctx.moveTo(s.x, hubY); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = "rgba(253,246,227,.92)";
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a + Math.PI / 2);
      ctx.fillRect(-4 * z, -34 * z, 26 * z, 40 * z); ctx.restore();
    }
    ctx.fillStyle = "#5d4037";
    ctx.beginPath(); ctx.arc(s.x, hubY, 10 * z, 0, Math.PI * 2); ctx.fill();
  },
  shrine(lm, s, z) {
    shadow(s.x, s.y + 12 * z, 66 * z);
    // torii gate in front
    ctx.fillStyle = "#c62828";
    ctx.fillRect(s.x - 62 * z, s.y - 78 * z, 10 * z, 82 * z);
    ctx.fillRect(s.x + 52 * z, s.y - 78 * z, 10 * z, 82 * z);
    ctx.fillRect(s.x - 78 * z, s.y - 92 * z, 156 * z, 13 * z);
    ctx.fillRect(s.x - 64 * z, s.y - 64 * z, 128 * z, 9 * z);
    // tiered roofs behind
    for (let i = 0; i < 3; i++) {
      const w = (128 - i * 30) * z, y = s.y - (26 + i * 46) * z;
      ctx.fillStyle = "#f7ead0";
      ctx.fillRect(s.x - w * 0.36, y - 34 * z, w * 0.72, 36 * z);
      ctx.fillStyle = ["#37474f", "#455a64", "#263238"][i];
      ctx.beginPath();
      ctx.moveTo(s.x - w / 2, y - 32 * z);
      ctx.quadraticCurveTo(s.x, y - 74 * z, s.x + w / 2, y - 32 * z);
      ctx.quadraticCurveTo(s.x, y - 48 * z, s.x - w / 2, y - 32 * z);
      ctx.fill();
    }
    ctx.strokeStyle = "#ffd54f"; ctx.lineWidth = 4 * z;
    ctx.beginPath(); ctx.moveTo(s.x, s.y - 196 * z); ctx.lineTo(s.x, s.y - 226 * z); ctx.stroke();
    ctx.fillStyle = "#ffd54f";
    ctx.beginPath(); ctx.arc(s.x, s.y - 232 * z, 7 * z, 0, Math.PI * 2); ctx.fill();
  },
  falls(lm, s, z) {
    shadow(s.x, s.y + 16 * z, 130 * z);
    ctx.fillStyle = "#5d7d8c";
    ctx.beginPath();
    ctx.moveTo(s.x - 190 * z, s.y + 14 * z);
    ctx.lineTo(s.x - 60 * z, s.y - 238 * z);
    ctx.lineTo(s.x + 24 * z, s.y - 292 * z);
    ctx.lineTo(s.x + 150 * z, s.y - 120 * z);
    ctx.lineTo(s.x + 196 * z, s.y + 14 * z);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7fa3b3";
    ctx.beginPath();
    ctx.moveTo(s.x - 60 * z, s.y - 238 * z); ctx.lineTo(s.x + 24 * z, s.y - 292 * z);
    ctx.lineTo(s.x + 78 * z, s.y - 190 * z); ctx.lineTo(s.x - 8 * z, s.y - 150 * z);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff";  // snow cap
    ctx.beginPath();
    ctx.moveTo(s.x - 34 * z, s.y - 262 * z); ctx.lineTo(s.x + 24 * z, s.y - 292 * z);
    ctx.lineTo(s.x + 58 * z, s.y - 244 * z); ctx.lineTo(s.x + 18 * z, s.y - 252 * z);
    ctx.lineTo(s.x - 6 * z, s.y - 238 * z);
    ctx.closePath(); ctx.fill();
    // waterfall with animated streaks
    const fall = ctx.createLinearGradient(0, s.y - 230 * z, 0, s.y + 10 * z);
    fall.addColorStop(0, "rgba(200,240,255,.95)"); fall.addColorStop(1, "rgba(110,200,240,.85)");
    ctx.fillStyle = fall;
    ctx.beginPath();
    ctx.moveTo(s.x - 16 * z, s.y - 228 * z); ctx.lineTo(s.x + 20 * z, s.y - 228 * z);
    ctx.lineTo(s.x + 30 * z, s.y + 12 * z); ctx.lineTo(s.x - 26 * z, s.y + 12 * z);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 3 * z;
    for (let i = 0; i < 4; i++) {
      const fx = s.x + (-12 + i * 11) * z;
      const off = (state.elapsed * 190 + i * 67) % 210;
      ctx.beginPath();
      ctx.moveTo(fx, s.y - 228 * z + off * z * 0.9);
      ctx.lineTo(fx + 3 * z, s.y - 196 * z + off * z * 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,.5)";  // mist
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(s.x + Math.sin(state.elapsed * 0.8 + i * 2) * 26 * z,
                  s.y + 6 * z - i * 9 * z, (44 + i * 16) * z, 13 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  market(lm, s, z) {
    const awnings = ["#d84343", "#f2a03d", "#7a4fa3", "#2e9e8f", "#e86a92", "#3c6eb5"];
    for (let i = 0; i < 6; i++) {
      const ox = (-128 + i * 52) * z, oy = ((i % 2) * 30 - 6) * z;
      shadow(s.x + ox, s.y + oy + 30 * z, 30 * z);
      ctx.fillStyle = "#8d6e63"; ctx.fillRect(s.x + ox - 24 * z, s.y + oy, 48 * z, 30 * z);
      ctx.fillStyle = "#a9826d"; ctx.fillRect(s.x + ox - 24 * z, s.y + oy, 48 * z, 8 * z);
      for (let j = 0; j < 4; j++) {  // goods
        ctx.fillStyle = ["#ffd54f", "#ef5350", "#9ccc65", "#ff9800"][(i + j) % 4];
        ctx.beginPath(); ctx.arc(s.x + ox + (-16 + j * 11) * z, s.y + oy - 3 * z, 5.5 * z, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = awnings[i];
      ctx.beginPath();
      ctx.moveTo(s.x + ox - 32 * z, s.y + oy - 16 * z);
      ctx.lineTo(s.x + ox, s.y + oy - 46 * z);
      ctx.lineTo(s.x + ox + 32 * z, s.y + oy - 16 * z);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.35)";
      ctx.beginPath();
      ctx.moveTo(s.x + ox - 32 * z, s.y + oy - 16 * z);
      ctx.lineTo(s.x + ox, s.y + oy - 46 * z);
      ctx.lineTo(s.x + ox, s.y + oy - 16 * z);
      ctx.closePath(); ctx.fill();
    }
    // lantern strings between poles
    ctx.strokeStyle = "rgba(60,40,30,.75)"; ctx.lineWidth = 2.4 * z;
    for (const py of [-58, -96]) {
      ctx.beginPath();
      ctx.moveTo(s.x - 150 * z, s.y + py * z);
      ctx.quadraticCurveTo(s.x, s.y + (py + 34) * z, s.x + 150 * z, s.y + py * z);
      ctx.stroke();
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const lx = s.x + (-150 + 300 * t) * z;
        const ly = s.y + (py + Math.sin(t * Math.PI) * 30) * z;
        const glow = daylight() < 0.6;
        if (glow) {
          const g = ctx.createRadialGradient(lx, ly + 10 * z, 2, lx, ly + 10 * z, 30 * z);
          g.addColorStop(0, "rgba(255,190,80,.75)"); g.addColorStop(1, "rgba(255,190,80,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly + 10 * z, 30 * z, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = ["#ef5350", "#ffb74d", "#ffee58", "#f48fb1"][i % 4];
        ctx.beginPath(); ctx.ellipse(lx, ly + 11 * z, 8 * z, 10.5 * z, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = "#6d4c41";
    ctx.fillRect(s.x - 154 * z, s.y - 104 * z, 7 * z, 118 * z);
    ctx.fillRect(s.x + 147 * z, s.y - 104 * z, 7 * z, 118 * z);
  },
  harbor(lm, s, z) {
    // pier + boats on the water side
    ctx.fillStyle = "#8d6e63";
    ctx.save(); ctx.translate(s.x - 40 * z, s.y + 66 * z); ctx.rotate(0.5);
    ctx.fillRect(-110 * z, -13 * z, 220 * z, 26 * z);
    ctx.fillStyle = "#a9826d";
    for (let x = -104; x < 110; x += 22) ctx.fillRect(x * z, -11 * z, 15 * z, 22 * z);
    ctx.restore();
    for (const [ox, oy, hull] of [[-150, 108, "#c62828"], [-64, 138, "#1565c0"], [30, 118, "#2e7d6b"]]) {
      const bob = Math.sin(state.elapsed * 1.6 + ox) * 3 * z;
      ctx.fillStyle = hull;
      ctx.beginPath();
      ctx.moveTo(s.x + (ox - 42) * z, s.y + oy * z + bob);
      ctx.lineTo(s.x + (ox + 42) * z, s.y + oy * z + bob);
      ctx.lineTo(s.x + (ox + 26) * z, s.y + (oy + 20) * z + bob);
      ctx.lineTo(s.x + (ox - 26) * z, s.y + (oy + 20) * z + bob);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#6d4c41"; ctx.lineWidth = 4 * z;
      ctx.beginPath(); ctx.moveTo(s.x + ox * z, s.y + oy * z + bob);
      ctx.lineTo(s.x + ox * z, s.y + (oy - 62) * z + bob); ctx.stroke();
      ctx.fillStyle = "#fdf6e3";
      ctx.beginPath();
      ctx.moveTo(s.x + ox * z, s.y + (oy - 62) * z + bob);
      ctx.lineTo(s.x + (ox + 34) * z, s.y + (oy - 6) * z + bob);
      ctx.lineTo(s.x + ox * z, s.y + (oy - 6) * z + bob);
      ctx.closePath(); ctx.fill();
    }
    // tide-bell tower + crates
    shadow(s.x + 74 * z, s.y + 16 * z, 40 * z);
    ctx.fillStyle = "#e8dcc0"; ctx.fillRect(s.x + 52 * z, s.y - 118 * z, 44 * z, 132 * z);
    ctx.fillStyle = "#37474f";
    ctx.beginPath(); ctx.moveTo(s.x + 42 * z, s.y - 116 * z);
    ctx.lineTo(s.x + 74 * z, s.y - 152 * z); ctx.lineTo(s.x + 106 * z, s.y - 116 * z);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#c9a227";
    ctx.beginPath(); ctx.arc(s.x + 74 * z, s.y - 92 * z, 15 * z, Math.PI, 0); ctx.fill();
    ctx.fillRect(s.x + 59 * z, s.y - 92 * z, 30 * z, 12 * z);
    for (const [ox, oy] of [[-58, 26], [-28, 34], [-44, 4]]) {
      ctx.fillStyle = "#b08954"; ctx.fillRect(s.x + ox * z, s.y + oy * z, 28 * z, 24 * z);
      ctx.strokeStyle = "#8a6844"; ctx.lineWidth = 2.5 * z;
      ctx.strokeRect(s.x + ox * z, s.y + oy * z, 28 * z, 24 * z);
    }
  },
  bamboo(lm, s, z) {
    for (let i = 0; i < 15; i++) {
      const ox = Math.sin(i * 2.7) * 105 * z, hgt = (130 + (i % 5) * 26) * z;
      const sway = Math.sin(state.elapsed * 1.1 + i) * 5 * z;
      ctx.strokeStyle = i % 3 ? "#43a047" : "#66bb6a"; ctx.lineWidth = 7 * z; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(s.x + ox, s.y + 18 * z);
      ctx.quadraticCurveTo(s.x + ox + sway * 0.4, s.y - hgt * 0.55, s.x + ox + sway, s.y - hgt);
      ctx.stroke();
      ctx.strokeStyle = "#2e7d32"; ctx.lineWidth = 4 * z;
      for (let j = 0; j < 3; j++) {
        const ly = s.y - hgt * (0.62 + j * 0.16);
        ctx.beginPath(); ctx.moveTo(s.x + ox + sway * 0.7, ly);
        ctx.lineTo(s.x + ox + sway + (j % 2 ? 30 : -30) * z, ly - 14 * z); ctx.stroke();
      }
    }
  },
  terraces(lm, s, z) {
    // scarecrow + harvest hut watching the stepped fields
    shadow(s.x, s.y + 10 * z, 30 * z);
    ctx.strokeStyle = "#8a6844"; ctx.lineWidth = 5 * z;
    ctx.beginPath(); ctx.moveTo(s.x, s.y + 8 * z); ctx.lineTo(s.x, s.y - 66 * z); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x - 30 * z, s.y - 46 * z); ctx.lineTo(s.x + 30 * z, s.y - 52 * z); ctx.stroke();
    ctx.fillStyle = "#f2a03d"; ctx.fillRect(s.x - 13 * z, s.y - 58 * z, 26 * z, 30 * z);
    ctx.fillStyle = "#f2c79b"; ctx.beginPath(); ctx.arc(s.x, s.y - 70 * z, 11 * z, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e3c98f";
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 78 * z, 22 * z, 6 * z, 0, 0, Math.PI * 2); ctx.fill();
  },
  salt(lm, s, z) {
    // salt mounds + a small wind pump
    for (const [ox, r] of [[-80, 44], [-18, 58], [52, 40]]) {
      shadow(s.x + ox * z, s.y + 16 * z, r * z * 0.8);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(s.x + (ox - r) * z, s.y + 14 * z);
      ctx.lineTo(s.x + ox * z, s.y + (14 - r * 0.95) * z);
      ctx.lineTo(s.x + (ox + r) * z, s.y + 14 * z);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(180,195,205,.55)";
      ctx.beginPath(); ctx.moveTo(s.x + ox * z, s.y + (14 - r * 0.95) * z);
      ctx.lineTo(s.x + (ox + r) * z, s.y + 14 * z); ctx.lineTo(s.x + ox * z, s.y + 14 * z);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "#78909c"; ctx.lineWidth = 4 * z;
    ctx.beginPath(); ctx.moveTo(s.x + 118 * z, s.y + 12 * z); ctx.lineTo(s.x + 128 * z, s.y - 92 * z); ctx.stroke();
    const rot = state.elapsed * 2.2;
    for (let i = 0; i < 6; i++) {
      const a = rot + i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(s.x + 128 * z, s.y - 96 * z);
      ctx.lineTo(s.x + 128 * z + Math.cos(a) * 30 * z, s.y - 96 * z + Math.sin(a) * 30 * z); ctx.stroke();
    }
  },
  cove(lm, s, z) {
    // giant friendly turtle on the sand
    shadow(s.x - 30 * z, s.y + 34 * z, 74 * z);
    ctx.fillStyle = "#5da271";
    ctx.beginPath(); ctx.ellipse(s.x + 44 * z, s.y + 8 * z, 26 * z, 20 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2e7d4f";
    ctx.beginPath(); ctx.ellipse(s.x - 30 * z, s.y, 78 * z, 52 * z, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "#1e5c38"; ctx.lineWidth = 3.5 * z;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.ellipse(s.x - 30 * z + i * 28 * z, s.y - 6 * z, 15 * z, 30 * z, 0, Math.PI, 0); ctx.stroke();
    }
    ctx.fillStyle = "#263238";
    ctx.beginPath(); ctx.arc(s.x + 56 * z, s.y, 4 * z, 0, Math.PI * 2); ctx.fill();
  },
  orchard(lm, s, z) {
    // the mother starfruit tree
    shadow(s.x, s.y + 16 * z, 66 * z);
    ctx.fillStyle = "#6d4c41";
    ctx.beginPath();
    ctx.moveTo(s.x - 13 * z, s.y + 14 * z); ctx.lineTo(s.x - 6 * z, s.y - 78 * z);
    ctx.lineTo(s.x + 8 * z, s.y - 78 * z); ctx.lineTo(s.x + 15 * z, s.y + 14 * z);
    ctx.closePath(); ctx.fill();
    for (const [ox, oy, r, c] of [[0, -138, 76, "#2e7d32"], [-62, -102, 52, "#388e3c"],
                                  [62, -102, 52, "#43a047"], [0, -178, 54, "#4caf50"]]) {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(s.x + ox * z, s.y + oy * z, r * z, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, r = (38 + (i % 4) * 17) * z;
      const fx = s.x + Math.cos(a) * r * 1.25, fy = s.y - 132 * z + Math.sin(a) * r * 0.8;
      text("⭐", fx, fy + Math.sin(state.elapsed * 2 + i) * 2.5, 17 * z + 6, "#ffd54f", "center");
    }
  },
  village(lm, s, z) {
    // village well + festival banner poles
    shadow(s.x, s.y + 16 * z, 36 * z);
    ctx.fillStyle = "#90a4ae";
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 6 * z, 34 * z, 15 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#546e7a";
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 30 * z, 12 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6d4c41";
    ctx.fillRect(s.x - 30 * z, s.y - 58 * z, 6 * z, 58 * z);
    ctx.fillRect(s.x + 24 * z, s.y - 58 * z, 6 * z, 58 * z);
    ctx.fillStyle = "#b5543c";
    ctx.beginPath(); ctx.moveTo(s.x - 42 * z, s.y - 56 * z);
    ctx.lineTo(s.x, s.y - 86 * z); ctx.lineTo(s.x + 42 * z, s.y - 56 * z);
    ctx.closePath(); ctx.fill();
  },
};

function drawLandmarkLabel(lm) {
  const s = project(lm.x, lm.y);
  const label = lm.icon + " " + lm.name;
  ctx.font = "700 15px system-ui, sans-serif";
  const w = ctx.measureText(label).width + 22;
  ctx.fillStyle = "rgba(255,248,225,.92)";
  rr(s.x - w / 2, s.y + 26, w, 25, 12); ctx.fill();
  ctx.strokeStyle = "rgba(90,64,40,.45)"; ctx.lineWidth = 1.4;
  rr(s.x - w / 2, s.y + 26, w, 25, 12); ctx.stroke();
  text(label, s.x, s.y + 39, 15, "#23402e", "center", 700);
}

/* ---------- people & scooter: volumetric 3D-style sprites ----------
   Canvas 2.5D, but every figure is built like a small 3D model:
   spherical shaded heads, cylindrical torso shading, extruded boxes
   (backpack / delivery box with top+side+front faces), capsule limbs
   with joints, soft contact shadows and a flowing courier scarf. */
function capsule(x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function ball(x, y, r, light, mid, dark) {
  const g = ctx.createRadialGradient(x - r * .38, y - r * .42, r * .12, x, y, r * 1.08);
  g.addColorStop(0, light); g.addColorStop(.55, mid); g.addColorStop(1, dark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function box3d(x, y, w, h, d, front, top, side) {
  ctx.fillStyle = side;   // right face
  ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + d, y - d * .62);
  ctx.lineTo(x + w + d, y + h - d * .62); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = top;    // top face
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d, y - d * .62);
  ctx.lineTo(x + w + d, y - d * .62); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = front; rr(x, y, w, h, Math.min(4, w * .18)); ctx.fill();
}
function drawPerson(x, y, shirt, face, phase, isPlayer, name) {
  const s = project(x, y), z = state.zoom * (isPlayer ? 1.58 : 1.2);
  const riding = isPlayer && state.riding;
  const moving = Math.abs(Math.sin(phase)) > .02 && phase !== 0;
  const bob = moving ? Math.abs(Math.sin(phase)) * 3.2 * z : Math.sin(state.elapsed * 2 + x) * .7 * z;
  const swing = Math.sin(phase) * 11 * z, f = face >= 0 ? 1 : -1;
  shadow(s.x, s.y + 27 * z, (isPlayer ? 19 : 16) * z);
  /* flowing scarf behind the courier */
  if (isPlayer) {
    const w1 = Math.sin(state.elapsed * 6) * 4 * z, w2 = Math.cos(state.elapsed * 5.2) * 5 * z;
    ctx.fillStyle = "#00897b";
    ctx.beginPath();
    ctx.moveTo(s.x - 4 * f * z, s.y - 23 * z - bob);
    ctx.quadraticCurveTo(s.x - 24 * f * z, s.y - 20 * z - bob + w1,
                         s.x - 34 * f * z, s.y - 8 * z - bob + w2);
    ctx.quadraticCurveTo(s.x - 20 * f * z, s.y - 12 * z - bob + w1,
                         s.x - 3 * f * z, s.y - 15 * z - bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd54f";
    ctx.beginPath(); ctx.arc(s.x - 33 * f * z, s.y - 8 * z - bob + w2, 3 * z, 0, Math.PI * 2); ctx.fill();
  }
  /* legs: thigh + shin capsules, 3D shoes */
  for (const side of [-1, 1]) {
    const hipX = s.x + side * 6 * z, hipY = s.y + 4 * z - bob;
    const footX = riding ? s.x + (10 + side * 3) * f * z
                         : s.x + side * 7 * z + (side < 0 ? swing : -swing);
    const footY = riding ? s.y + 19 * z
                         : s.y + 25 * z - (moving ? Math.max(0, Math.sin(phase + (side < 0 ? 0 : Math.PI))) * 4 * z : 0);
    const kneeX = riding ? s.x + 12 * f * z : (hipX + footX) / 2 + 3 * f * z;
    const kneeY = riding ? s.y + 8 * z - bob : (hipY + footY) / 2;
    capsule(hipX, hipY, kneeX, kneeY, 8.5 * z, side < 0 ? "#2f4356" : "#3d5a73");
    capsule(kneeX, kneeY, footX, footY - 2 * z, 7 * z, side < 0 ? "#26384a" : "#33506a");
    box3d(footX - 5 * z, footY - 4 * z, 12 * z, 5.5 * z, 3.5 * z,
          isPlayer ? "#c62828" : "#4e342e", isPlayer ? "#ef5350" : "#6d4c41",
          isPlayer ? "#8e1414" : "#3e2723");
    ctx.fillStyle = "#fff8e1"; ctx.fillRect(footX - 5 * z, footY + .5 * z, 12 * z, 1.6 * z);
  }
  /* extruded courier backpack behind torso */
  if (isPlayer)
    box3d(s.x - 19 * z, s.y - 19 * z - bob, 15 * z, 24 * z, 6 * z,
          "#ffb300", "#ffd54f", "#c17900");
  /* torso: cylindrical shading over the shirt colour */
  const tg = ctx.createLinearGradient(s.x - 13 * z, 0, s.x + 13 * z, 0);
  tg.addColorStop(0, "rgba(255,255,255,.42)"); tg.addColorStop(.32, "rgba(255,255,255,0)");
  tg.addColorStop(.78, "rgba(0,0,0,.10)"); tg.addColorStop(1, "rgba(0,0,0,.34)");
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.moveTo(s.x - 11 * z, s.y - 22 * z - bob);
  ctx.quadraticCurveTo(s.x, s.y - 27 * z - bob, s.x + 11 * z, s.y - 22 * z - bob);
  ctx.lineTo(s.x + 12.5 * z, s.y + 6 * z - bob);
  ctx.quadraticCurveTo(s.x, s.y + 10 * z - bob, s.x - 12.5 * z, s.y + 6 * z - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = tg; ctx.fill();
  ctx.strokeStyle = "rgba(38,50,56,.35)"; ctx.lineWidth = 1.2 * z; ctx.stroke();
  ctx.fillStyle = "rgba(255,248,225,.9)";               // reflective stripe
  ctx.fillRect(s.x - 12 * z, s.y - 3 * z - bob, 24 * z, 3.4 * z);
  ctx.strokeStyle = "rgba(38,50,56,.5)"; ctx.lineWidth = 1.6 * z;  // zipper
  ctx.beginPath(); ctx.moveTo(s.x + 2 * f * z, s.y - 21 * z - bob);
  ctx.lineTo(s.x + 2 * f * z, s.y + 6 * z - bob); ctx.stroke();
  ctx.fillStyle = "#263238";                            // belt + buckle
  ctx.fillRect(s.x - 12.5 * z, s.y + 4.5 * z - bob, 25 * z, 4 * z);
  ctx.fillStyle = "#ffd54f"; rr(s.x - 3 * z, s.y + 4.8 * z - bob, 6 * z, 3.4 * z, 1.4 * z); ctx.fill();
  /* arms: sleeve + forearm + sphere hands */
  for (const side of [-1, 1]) {
    const shX = s.x + side * 11 * z, shY = s.y - 18 * z - bob;
    const handX = riding ? s.x + (19 + side * 2.5) * f * z
                         : s.x + side * 17 * z + (side < 0 ? -swing * .55 : swing * .55);
    const handY = riding ? s.y - 7 * z - bob : s.y + 3 * z - bob;
    const elX = (shX + handX) / 2 + side * 3 * z, elY = (shY + handY) / 2;
    capsule(shX, shY, elX, elY, 8 * z, shirt);
    capsule(elX, elY, handX, handY, 6.4 * z, "#e8b58a");
    ball(handX, handY, 4.2 * z, "#ffe0bd", "#f2c79b", "#c98d5f");
  }
  /* head: shaded sphere, ears, full face */
  const hy = s.y - 34 * z - bob;
  ball(s.x - 11.5 * z, hy + 1 * z, 3.6 * z, "#ffe0bd", "#f2c79b", "#c98d5f");
  ball(s.x + 11.5 * z, hy + 1 * z, 3.6 * z, "#ffe0bd", "#f2c79b", "#c98d5f");
  ball(s.x, hy, 12.5 * z, "#ffe7c4", "#f2c79b", "#cf9668");
  ctx.fillStyle = "rgba(255,138,128,.45)";              // cheeks
  ctx.beginPath(); ctx.ellipse(s.x - 7 * z, hy + 4.5 * z, 3.4 * z, 2.2 * z, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(s.x + 8 * z, hy + 4.5 * z, 3.4 * z, 2.2 * z, 0, 0, Math.PI * 2); ctx.fill();
  for (const side of [-1, 1]) {                          // eyes
    const ex = s.x + (side * 4.6 + 1.6 * f) * z;
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.ellipse(ex, hy + .5 * z, 2.7 * z, 3.3 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#263238";
    ctx.beginPath(); ctx.arc(ex + .8 * f * z, hy + .8 * z, 1.65 * z, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(ex + .2 * z, hy - .4 * z, .65 * z, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#5d4037"; ctx.lineWidth = 1.5 * z; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ex - 2.6 * z, hy - 4.6 * z);
    ctx.quadraticCurveTo(ex, hy - 6 * z, ex + 2.6 * z, hy - 4.6 * z); ctx.stroke();
  }
  ctx.strokeStyle = "#c98d5f"; ctx.lineWidth = 1.4 * z;  // nose + smile
  ctx.beginPath(); ctx.moveTo(s.x + 1.8 * f * z, hy + 2 * z);
  ctx.lineTo(s.x + 3 * f * z, hy + 5 * z); ctx.stroke();
  ctx.strokeStyle = "#8d4e3a"; ctx.lineWidth = 1.8 * z;
  ctx.beginPath(); ctx.arc(s.x + 1.4 * f * z, hy + 5.4 * z, 4.4 * z, .25, Math.PI - .6); ctx.stroke();
  if (isPlayer) {                                        // glossy courier helmet
    const hg = ctx.createRadialGradient(s.x - 5 * z, hy - 13 * z, 2 * z, s.x, hy - 6 * z, 17 * z);
    hg.addColorStop(0, "#ff8a80"); hg.addColorStop(.45, "#e53935"); hg.addColorStop(1, "#8e1414");
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(s.x, hy - 3.5 * z, 13.4 * z, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    ctx.fillStyle = "#b71c1c";
    ctx.beginPath(); ctx.ellipse(s.x + 7 * f * z, hy - 6.5 * z, 11 * z, 3 * z, .12 * f, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.beginPath(); ctx.ellipse(s.x - 5.5 * z, hy - 13 * z, 4.6 * z, 2 * z, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd54f";                           // helmet badge
    ctx.beginPath(); ctx.arc(s.x + 1 * f * z, hy - 11 * z, 3 * z, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#37474f"; ctx.lineWidth = 2 * z;  // chin strap
    ctx.beginPath(); ctx.moveTo(s.x - 11 * z, hy - 5 * z);
    ctx.quadraticCurveTo(s.x, hy + 13 * z, s.x + 11 * z, hy - 5 * z); ctx.stroke();
  } else {                                               // NPC hair dome
    const hg = ctx.createRadialGradient(s.x - 5 * z, hy - 13 * z, 2 * z, s.x, hy - 6 * z, 16 * z);
    hg.addColorStop(0, "#8d6e63"); hg.addColorStop(.55, "#4e342e"); hg.addColorStop(1, "#2d1b16");
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(s.x, hy - 3 * z, 13 * z, Math.PI * 1.04, Math.PI * 1.96); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s.x - 10 * z, hy - 1 * z, 3.4 * z, 7 * z, .15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s.x + 10 * z, hy - 1 * z, 3.4 * z, 7 * z, -.15, 0, Math.PI * 2); ctx.fill();
  }
  if (name) {
    ctx.font = "700 12px system-ui, sans-serif";
    const w = ctx.measureText(name).width + 14;
    ctx.fillStyle = "rgba(8,40,32,.78)";
    rr(s.x - w / 2, s.y - 72 * z - bob, w, 19, 9); ctx.fill();
    text(name, s.x, s.y - 62 * z - bob, 12, "#fff8e1", "center", 700);
  }
}
const SCOOTER_PAINT = ["#ef5350", "#26a69a", "#fdd835", "#8e24aa", "#42a5f5", "#66bb6a"];
function drawScooter(x, y, angle) {
  const s = project(x, y), z = state.zoom;
  const paint = SCOOTER_PAINT[(state.v5 && state.v5.colorIdx) || 0];
  ctx.save();
  ctx.translate(s.x, s.y + 12 * z);
  const a = Math.atan2(Math.sin(angle) * Y_SQUASH, Math.cos(angle));
  if (Math.cos(angle) < 0) { ctx.scale(-1, 1); ctx.rotate(Math.PI - a); }
  else ctx.rotate(a);
  ctx.scale(z * 1.34, z * 1.34);
  ctx.fillStyle = "rgba(20,45,30,.32)";                  // contact shadow
  ctx.beginPath(); ctx.ellipse(0, 14, 38, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  const spin = (x + y) / 16;                             // wheel spokes roll
  for (const wx of [-24, 26]) {                          // torus wheels
    ball(wx, 10, 10.5, "#546e7a", "#263238", "#10181d");
    ball(wx, 10, 6.4, "#eceff1", "#b0bec5", "#607d8b");
    ctx.strokeStyle = "#455a64"; ctx.lineWidth = 1.7;
    for (let i = 0; i < 5; i++) {
      const t = spin + i * Math.PI * 2 / 5;
      ctx.beginPath(); ctx.moveTo(wx, 10);
      ctx.lineTo(wx + Math.cos(t) * 5.6, 10 + Math.sin(t) * 5.6); ctx.stroke();
    }
    ball(wx, 10, 2.2, "#fff8e1", "#ffd54f", "#c17900");
  }
  /* extruded body in the repaint colour, cylindrical shading */
  const bg = ctx.createLinearGradient(0, -22, 0, 10);
  bg.addColorStop(0, "rgba(255,255,255,.55)"); bg.addColorStop(.35, paint);
  bg.addColorStop(1, "rgba(0,0,0,.38)");
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(-30, 2); ctx.quadraticCurveTo(-32, -10, -16, -12);
  ctx.lineTo(8, -11); ctx.quadraticCurveTo(24, -10, 27, 2);
  ctx.quadraticCurveTo(10, 9, -12, 8); ctx.quadraticCurveTo(-27, 8, -30, 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = "rgba(38,50,56,.4)"; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = paint;                                 // front shield
  ctx.beginPath();
  ctx.moveTo(14, 4); ctx.quadraticCurveTo(30, -2, 31, -20);
  ctx.quadraticCurveTo(22, -26, 15, -18); ctx.quadraticCurveTo(11, -4, 14, 4);
  ctx.closePath(); ctx.fill(); ctx.fillStyle = bg; ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.5)";                // body highlight streak
  ctx.beginPath(); ctx.ellipse(-8, -8, 15, 3, -.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#37474f"; rr(-8, 3, 22, 5, 2.5); ctx.fill();   // floorboard
  /* seat as an extruded box + chrome exhaust */
  box3d(-22, -17, 27, 8, 5, "#5d4037", "#8d6e63", "#3e2723");
  const cg = ctx.createLinearGradient(0, 2, 0, 10);
  cg.addColorStop(0, "#eceff1"); cg.addColorStop(.5, "#90a4ae"); cg.addColorStop(1, "#455a64");
  ctx.fillStyle = cg; rr(-34, 3, 20, 6, 3); ctx.fill();
  ctx.fillStyle = "#263238"; ctx.beginPath(); ctx.arc(-34, 6, 2.6, 0, Math.PI * 2); ctx.fill();
  /* delivery box: three shaded faces + stripe + parcel mark */
  box3d(-42, -30, 19, 21, 7, "#ffb74d", "#ffe0b2", "#e65100");
  ctx.fillStyle = "#e65100"; ctx.fillRect(-42, -21, 19, 4.5);
  ctx.fillStyle = "#fff8e1"; ctx.font = "800 10px system-ui"; ctx.textAlign = "center";
  ctx.fillText("✉", -32.5, -11);
  /* steering column, grips, mirrors, glowing headlight */
  capsule(24, -8, 30, -27, 4.6, "#37474f");
  capsule(21, -28, 37, -28, 4.2, "#263238");
  ball(21, -28, 3, "#78909c", "#37474f", "#16222a");
  ball(37, -28, 3, "#78909c", "#37474f", "#16222a");
  capsule(27, -28, 22, -38, 2.2, "#607d8b");
  ball(21, -40, 4.6, "#e1f5fe", "#90caf9", "#455a64");
  const lg = ctx.createRadialGradient(31, -18, 1, 31, -18, 13);
  lg.addColorStop(0, "rgba(255,248,180,.95)"); lg.addColorStop(1, "rgba(255,213,79,0)");
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(31, -18, 13, 0, Math.PI * 2); ctx.fill();
  ball(31, -18, 5.4, "#fffde7", "#fff59d", "#f9a825");
  ctx.restore();
}

/* ---------- world entities, depth-sorted ---------- */
function inView(x, y, pad) {
  const { w, h } = ARUNIKA.view();
  const s = project(x, y);
  return s.x > -pad && s.x < w + pad && s.y > -pad - 160 && s.y < h + pad;
}
function drawEntities() {
  const z = state.zoom;
  // starfruit + discovery sparkles + starfall
  for (const sf of starfruit) {
    if (sf.taken || !inView(sf.x, sf.y, 60)) continue;
    const s = project(sf.x, sf.y);
    const bobY = Math.sin(state.elapsed * 2.6 + sf.bob) * 4;
    const g = ctx.createRadialGradient(s.x, s.y - 12, 2, s.x, s.y - 12, 26);
    g.addColorStop(0, "rgba(255,213,79,.65)"); g.addColorStop(1, "rgba(255,213,79,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y - 12, 26, 0, Math.PI * 2); ctx.fill();
    text("⭐", s.x, s.y - 12 + bobY, 21, "#ffd54f", "center");
  }
  for (const d of DISCOVERIES) {
    if (!inView(d.x, d.y, 90)) continue;
    const s = project(d.x, d.y);
    if (d.found) {
      text(d.icon, s.x, s.y - 26, 24, "#fff", "center");
    } else if (ARUNIKA.dist(state.player, d) < 300) {
      const tw = 0.6 + Math.sin(state.elapsed * 5 + d.x) * 0.4;
      ctx.save(); ctx.globalAlpha = tw;
      text("✨", s.x, s.y - 30 + Math.sin(state.elapsed * 2.4 + d.y) * 5, 26, "#ffe082", "center");
      ctx.restore();
    }
  }
  if (state.starfall) {
    const s = project(state.starfall.x, state.starfall.y);
    const g = ctx.createRadialGradient(s.x, s.y - 16, 2, s.x, s.y - 16, 70);
    g.addColorStop(0, "rgba(190,220,255,.95)"); g.addColorStop(1, "rgba(140,170,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y - 16, 70, 0, Math.PI * 2); ctx.fill();
    text("🌠", s.x, s.y - 22, 34, "#fff", "center");
  }
  if (state.waypoint) {
    const s = project(state.waypoint.x, state.waypoint.y);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 17 + Math.sin(state.elapsed * 5) * 3,
                                 8 + Math.sin(state.elapsed * 5) * 1.5, 0, 0, Math.PI * 2); ctx.stroke();
    text("🚩", s.x, s.y - 20, 24, "#fff", "center");
  }

  const drawables = [];
  for (const t of trees) if (inView(t.x, t.y, 110)) drawables.push({ y: t.y, fn: () => drawTree(t) });
  for (const hs of houses) if (inView(hs.x, hs.y, 110)) drawables.push({ y: hs.y, fn: () => drawHouse(hs) });
  for (const r of rocks) {
    if (!inView(r.x, r.y, 60)) continue;
    drawables.push({ y: r.y, fn: () => {
      const s = project(r.x, r.y);
      shadow(s.x, s.y + r.r * z * 0.4, r.r * z);
      ctx.fillStyle = "#9aa3a8";
      ctx.beginPath();
      ctx.moveTo(s.x - r.r * z, s.y + r.r * z * 0.4);
      ctx.lineTo(s.x - r.r * z * 0.3, s.y - r.r * z * 0.8);
      ctx.lineTo(s.x + r.r * z * 0.7, s.y - r.r * z * 0.4);
      ctx.lineTo(s.x + r.r * z, s.y + r.r * z * 0.4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#b8c2c9";
      ctx.beginPath();
      ctx.moveTo(s.x - r.r * z * 0.3, s.y - r.r * z * 0.8);
      ctx.lineTo(s.x + r.r * z * 0.7, s.y - r.r * z * 0.4);
      ctx.lineTo(s.x, s.y + r.r * z * 0.2);
      ctx.closePath(); ctx.fill();
    } });
  }
  for (const lm of LANDMARKS) {
    if (!inView(lm.x, lm.y, 340)) continue;
    drawables.push({ y: lm.y + 6, fn: () => {
      const s = project(lm.x, lm.y);
      STRUCTURE_DRAW[lm.kind](lm, s, z);
      drawLandmarkLabel(lm);
    } });
  }
  for (const n of state.npcs) {
    if (!inView(n.x, n.y, 120)) continue;
    drawables.push({ y: n.y, fn: () => {
      drawPerson(n.x, n.y, "hsl(" + n.hue + ",55%,52%)", 1, n.phase, false, n.name);
      if (state.elapsed - n.saidAt < 3.6) {
        const s = project(n.x, n.y);
        ctx.font = "600 14px system-ui, sans-serif";
        const w = ctx.measureText(n.line).width + 28;
        ctx.fillStyle = "rgba(255,255,255,.95)";
        rr(s.x - w / 2, s.y - 118 * z, w, 31, 11); ctx.fill();
        text(n.line, s.x, s.y - 102 * z, 14, "#263238", "center", 600);
      }
    } });
  }
  const p = state.player;
  if (!state.riding && inView(state.scooter.x, state.scooter.y, 90))
    drawables.push({ y: state.scooter.y, fn: () => drawScooter(state.scooter.x, state.scooter.y, state.scooter.angle) });
  drawables.push({ y: p.y + 2, fn: () => {
    if (state.riding) drawScooter(p.x, p.y + 4, state.scooter.angle);
    drawPerson(p.x, p.y - (state.riding ? 15 : 0), "#e8b13c", p.face,
               state.riding ? 0 : p.walkPhase, true, null);
    if (state.carrying) {
      const s = project(p.x, p.y);
      text("📦", s.x + 24 * p.face * z, s.y - (state.riding ? 58 : 44) * z, 25, "#fff", "center");
    }
  } });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // particles (dust, splashes, discovery sparkles)
  for (const pt of state.particles) {
    const s = project(pt.x, pt.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, pt.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/* ---------- light, weather, cloud shadows ---------- */
function drawLightAndWeather() {
  const { w, h } = ARUNIKA.view();
  const d = daylight();
  // drifting cloud shadows on the land
  ctx.fillStyle = "rgba(20,50,60,.13)";
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 560 + state.elapsed * 26 - cam.x * 0.85) % (w + 520) + w + 520) % (w + 520) - 260;
    const cy = horizonY() + 90 + (i % 3) * h * 0.24;
    ctx.beginPath(); ctx.ellipse(cx, cy, 190, 52, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (state.clock > 0.72 && state.clock < 0.86) {
    ctx.fillStyle = "rgba(255,138,60,.14)"; ctx.fillRect(0, 0, w, h);
  }
  if (d < 1) {
    ctx.fillStyle = "rgba(14,22,68," + ((1 - d) * 0.5).toFixed(3) + ")";
    ctx.fillRect(0, 0, w, h);
  }
  if (d < 0.55) {
    // warm windows / lanterns glow through the dark
    for (const lm of LANDMARKS) {
      if (!inView(lm.x, lm.y, 200)) continue;
      const s = project(lm.x, lm.y);
      const g = ctx.createRadialGradient(s.x, s.y - 40, 4, s.x, s.y - 40, 130);
      g.addColorStop(0, "rgba(255,190,90,.34)"); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y - 40, 130, 0, Math.PI * 2); ctx.fill();
    }
    if (state.riding) {  // scooter headlight cone
      const p = state.player, s = project(p.x, p.y);
      const a = Math.atan2(Math.sin(state.scooter.angle) * Y_SQUASH, Math.cos(state.scooter.angle));
      ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = "#fff3b0";
      ctx.beginPath(); ctx.moveTo(s.x, s.y - 6);
      ctx.lineTo(s.x + Math.cos(a - 0.24) * 230, s.y - 6 + Math.sin(a - 0.24) * 230);
      ctx.lineTo(s.x + Math.cos(a + 0.24) * 230, s.y - 6 + Math.sin(a + 0.24) * 230);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  if (raining()) {
    ctx.fillStyle = "rgba(70,90,110,.18)"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(200,225,255,.55)"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const rx = (i * 173 + state.elapsed * 640) % (w + 60) - 30;
      const ry = (i * 271 + state.elapsed * 920) % (h + 40) - 20;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 16);
    }
    ctx.stroke();
  }
  // vignette for depth
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.52, w / 2, h / 2, h * 1.05);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(4,26,20,.26)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}

function drawWorld() {
  drawSkyAndSea();
  drawTerrain();
  drawEntities();
  drawLightAndWeather();
  drawRoutes();  // navigation overlay stays readable at night
}
ARUNIKA.drawWorld = drawWorld;
