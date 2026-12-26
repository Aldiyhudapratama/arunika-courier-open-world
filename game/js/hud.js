"use strict";
/* ============================================================
   hud.js — compact quest card with the route-choice chip
   (safe road metres vs shortcut metres + risk), status pill,
   minimap and full island map that draw the same river,
   lake, forests, terraces and roads as the world itself,
   toasts, pause and the end-of-day grade card.
   ============================================================ */

function clockLabel() {
  const mins = Math.floor(state.clock * 24 * 60);
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  const part = state.clock < 0.25 ? "night" : state.clock < 0.42 ? "morning"
    : state.clock < 0.68 ? "midday" : state.clock < 0.84 ? "evening" : "night";
  const rainSoon = !raining() && ((state.clock > 0.41 && state.clock <= 0.44) ||
                                   (state.clock > 0.75 && state.clock <= 0.78));
  return hh + ":" + mm + " · " + part + (raining() ? " · 🌧 rain" : rainSoon ? " · 🌧 rain soon" : "");
}
const TIME_TARGET = 480, TIME_BONUS_MAX = 120;
function timeBonus() {
  return Math.max(0, Math.min(TIME_BONUS_MAX, Math.round((TIME_TARGET - state.elapsed) / 4)));
}
function fmtTime(sec) {
  return Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0");
}
ARUNIKA.timeBonus = timeBonus;
ARUNIKA.fmtTime = fmtTime;

function panel(x, y, w, h, alpha) {
  ctx.fillStyle = "rgba(7,43,34," + (alpha || 0.86) + ")";
  rr(x, y, w, h, 15); ctx.fill();
  ctx.strokeStyle = "rgba(255,213,79,.6)"; ctx.lineWidth = 1.8;
  rr(x, y, w, h, 15); ctx.stroke();
}

function drawHUD() {
  if (state.photo) return;               // H photo mode: clean frame
  const { w: viewW, h: viewH } = ARUNIKA.view();
  const q = currentQuest();
  const narrow = viewW < 700;
  /* quest card — compact, top-left */
  const cardW = narrow ? viewW - 28 : 392;
  panel(14, 14, cardW, q ? 118 : 84);
  text("🌴 ARUNIKA COURIER", 30, 38, 20, "#ffd54f", "left", 800);
  text(clockLabel(), 14 + cardW - 14, 38, 13.5, "#c8e6c9", "right", 700);
  if (q) {
    const target = questTarget();
    const metres = Math.round(ARUNIKA.dist(state.player, target) / 4);
    text((state.carrying ? "📦 Deliver: " : "📦 Pick up: ") + q.cargo, 30, 64, 15.5, "#fff8e1", "left", 700);
    text("→ " + target.name + " · " + metres + " m · reward " + q.reward + " coins",
         30, 86, 14, "#c8e6c9", "left", 600);
    /* route-choice chip: both options with metres and risk */
    const r = state.routes || computeRoutes(state.player, target);
    const safe = state.routeMode === "safe";
    const chipW = (cardW - 52) / 2;
    ctx.fillStyle = safe ? "rgba(255,198,26,.92)" : "rgba(255,255,255,.16)";
    rr(28, 98, chipW, 24, 12); ctx.fill();
    text("SAFE ROAD " + r.safeMetres + " m", 28 + chipW / 2, 111, 13.5, safe ? "#3a2c00" : "#fff8e1", "center", 800);
    ctx.fillStyle = !safe ? "rgba(224,64,160,.92)" : "rgba(255,255,255,.16)";
    rr(36 + chipW, 98, chipW, 24, 12); ctx.fill();
    text("⚠ SHORTCUT " + r.shortcutMetres + " m", 36 + chipW * 1.5, 111, 13.5,
         !safe ? "#ffffff" : "#f8bbd0", "center", 800);
    text("F", 14 + cardW - 12, 111, 12, "#a5d6a7", "right", 800);
  } else {
    text("Every parcel delivered. The island thanks you!", 30, 68, 15.5, "#fff8e1", "left", 700);
  }

  /* status pill — bottom-left, small */
  const taken = starfruit.filter((s) => s.taken).length;
  const pillW = Math.min(372, viewW - 28);
  panel(14, viewH - 76, pillW, 56);
  text("🪙 " + state.coins + "   ★ " + state.stars + "   ✨ " + state.discovered + "/8   📦 " +
       state.delivered + (state.endless ? " delivered ♾" : "/6 delivered"),
       28, viewH - 58, narrow ? 13 : 15, "#fff8e1", "left", 700);
  const barW = Math.min(190, pillW - 190);
  ctx.fillStyle = "rgba(255,255,255,.22)";
  rr(28, viewH - 42, barW, 10, 5); ctx.fill();
  ctx.fillStyle = state.energy > 25 ? "#9ccc65" : "#ef5350";
  rr(28, viewH - 42, barW * state.energy / 100, 10, 5); ctx.fill();
  text("energy", 34 + barW, viewH - 37, 11.5, "#c8e6c9", "left", 600);
  if (state.carrying) {
    const px2 = 14 + pillW - 94;
    ctx.fillStyle = "rgba(255,255,255,.22)";
    rr(px2, viewH - 42, 80, 10, 5); ctx.fill();
    ctx.fillStyle = state.parcelCondition > 70 ? "#ffd54f" : "#ef5350";
    rr(px2, viewH - 42, 80 * state.parcelCondition / 100, 10, 5); ctx.fill();
    text("parcel", px2, viewH - 25, 11, "#ffe082", "left", 700);
  }

  /* interact prompt + toast */
  const p = state.player, target = questTarget();
  let prompt = "";
  const verb = ARUNIKA.isTouch ? "Tap E" : "Press E";
  if (target && ARUNIKA.dist(p, target) < 92)
    prompt = verb + (state.carrying ? " to deliver" : " to pick up") +
             (state.riding ? " (hop off)" : "");
  else if (!state.riding && ARUNIKA.dist(p, state.scooter) < 62) prompt = verb + " to ride 🛵";
  if (prompt) {
    panel(viewW / 2 - 118, viewH - 138, 236, 40, 0.9);
    text(prompt, viewW / 2, viewH - 117, 16.5, "#fff8e1", "center", 700);
  }
  if (state.toast && state.elapsed < state.toastUntil) {
    ctx.font = "700 16px system-ui, sans-serif";
    const maxW = Math.min(viewW - 60, 760), lines = [];
    let line = "";
    for (const word of state.toast.split(" ")) {
      if (ctx.measureText(line + " " + word).width > maxW && line) { lines.push(line); line = word; }
      else line = line ? line + " " + word : word;
    }
    if (line) lines.push(line);
    const w = Math.min(viewW - 36,
      Math.max(...lines.map((l) => ctx.measureText(l).width)) + 48);
    const ty = narrow ? 150 : 146;
    panel(viewW / 2 - w / 2, ty, w, 24 + lines.length * 21, 0.92);
    lines.forEach((l, i) => text(l, viewW / 2, ty + 22 + i * 21, 16, "#fff8e1", "center", 700));
  }
  if (state.hover && !state.showMap) {
    text(state.hover.icon + " " + state.hover.name + " — click to set waypoint",
         state.mouse.x + 16, state.mouse.y - 14, 14, "#fff8e1", "left", 700);
  }
  if (!narrow || state.showMap) drawMap();
  drawCompass();
  drawEdgeArrows();
  drawDeliveryCard();
  if (state.journal) drawJournal();
  if (!state.started) drawStartCard();
}


/* Delivery close-up card (v8): the core-loop payoff on screen —
   stars, pay, Post likes and which route earned it. */
function drawDeliveryCard() {
  const c = state.deliveryCard;
  if (!c || state.elapsed > c.until || state.finished || state.journal) return;
  const { w: viewW, h: viewH } = ARUNIKA.view();
  const w = Math.min(540, viewW - 32), h = 158;
  const x = (viewW - w) / 2, y = viewH - h - 96;
  panel(x, y, w, h, 0.96);
  text("✅ Delivered!", x + 26, y + 40, 27, "#ffd54f", "left", 800);
  text("★".repeat(c.rating) + "☆".repeat(3 - c.rating), x + w - 26, y + 42, 30,
       "#ffd54f", "right", 800);
  text("📦 " + c.cargo + "  →  " + c.to, x + 26, y + 72, 16.5, "#fff8e1", "left", 700);
  const routeCol = c.route === "SHORTCUT" ? "#f48fb1" : "#ffe082";
  text("🪙 +" + c.pay + " coins" + (c.shortcutBonus ? " (incl. +15 shortcut bonus)" : "") +
       (c.repair ? " (−" + c.repair + " repair)" : ""),
       x + 26, y + 100, 15.5, "#c8e6c9", "left", 700);
  text("♥ +" + c.likes + " Arunika Post likes", x + w - 26, y + 100, 15.5, "#f8bbd0", "right", 700);
  text(c.rating === 3 ? "“Perfect condition — thank you, courier!”" :
       c.rating === 2 ? "“A little scuffed, but it made it. Thanks!”" :
                        "“It survived the shortcut… barely.”",
       x + 26, y + 128, 15, "#fff8e1", "left", 600);
  text("via " + c.route, x + w - 26, y + 128, 14, routeCol, "right", 800);
}

/* Compass strip: cardinal ticks + gold marker for the quest
   target, relative to the way you are facing. */
function drawCompass() {
  const { w: viewW } = ARUNIKA.view();
  if (viewW < 1120 || state.showMap || state.journal) return;
  const p = state.player, target = questTarget();
  const cx = viewW / 2, cy = 30, half = 130;
  panel(cx - half - 14, 12, (half + 14) * 2, 48, 0.78);
  const facing = Math.hypot(p.vx, p.vy) > 25 ? Math.atan2(p.vy, p.vx)
               : (p.face >= 0 ? 0 : Math.PI);
  const rel = (ang) => {
    let d = ang - facing;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  for (const [label, ang] of [["E", 0], ["S", Math.PI / 2], ["W", Math.PI], ["N", -Math.PI / 2]]) {
    const d = rel(ang);
    if (Math.abs(d) > 1.35) continue;
    text(label, cx + d / 1.35 * half, cy, 14,
         label === "N" ? "#ef9a9a" : "#c8e6c9", "center", 800);
  }
  if (target) {
    const d = Math.max(-1.35, Math.min(1.35, rel(Math.atan2(target.y - p.y, target.x - p.x))));
    const x = cx + d / 1.35 * half;
    ctx.fillStyle = state.routeMode === "safe" ? "#ffc61a" : "#e040a0";
    ctx.beginPath();
    ctx.moveTo(x, cy - 11); ctx.lineTo(x + 8, cy); ctx.lineTo(x, cy + 11); ctx.lineTo(x - 8, cy);
    ctx.closePath(); ctx.fill();
    text(Math.round(ARUNIKA.dist(p, target) / 4) + " m", cx, cy + 21, 11.5, "#ffe082", "center", 700);
  }
}

/* Quest journal (J): deliveries with star ratings, discoveries,
   achievements and controls — the whole day on one card. */
function drawJournal() {
  const { w: viewW, h: viewH } = ARUNIKA.view();
  ctx.fillStyle = "rgba(4,26,20,.6)"; ctx.fillRect(0, 0, viewW, viewH);
  const w = Math.min(680, viewW - 32), h = Math.min(560, viewH - 32);
  const x = (viewW - w) / 2, y = (viewH - h) / 2;
  panel(x, y, w, h, 0.97);
  text("📓 Courier Journal", x + 26, y + 40, 25, "#ffd54f", "left", 800);
  text("J to close", x + w - 26, y + 40, 13, "#a5d6a7", "right", 700);
  let ly = y + 74;
  text("DELIVERIES  ★ " + state.stars + "   🪙 " + state.coins + " coins" +
       (state.bestScore ? "   best score " + state.bestScore : ""),
       x + 26, ly, 14.5, "#ffe082", "left", 800); ly += 24;
  const rows = QUESTS.map((q, i) => [q, i])
    .slice(0, Math.max(6, state.questIndex + 1));
  const shown = rows.length > 9 ? rows.slice(0, 6).concat([[null, -1]], rows.slice(-2)) : rows;
  shown.forEach(([q, i]) => {
    if (!q) { text("…", x + 26, ly, 13.5, "#90a4ae", "left", 600); ly += 21; return; }
    const done = i < state.questIndex, now = i === state.questIndex && !state.finished;
    const stars = state.ratings[i] ? "  " + "★".repeat(state.ratings[i]) + "☆".repeat(3 - state.ratings[i]) : "";
    text((done ? "✅ " : now ? "▶ " : "· ") + q.cargo + " — " + q.from + " → " + q.to +
         " (" + q.reward + "🪙)" + stars,
         x + 26, ly, 13.5, done ? "#a5d6a7" : now ? "#fff8e1" : "#90a4ae", "left", now ? 800 : 600);
    ly += 21;
  });
  ly += 8;
  text("DISCOVERIES  ✨ " + state.discovered + "/8", x + 26, ly, 14.5, "#ffe082", "left", 800); ly += 23;
  const found = DISCOVERIES.filter((d) => d.found).map((d) => d.icon + " " + d.name);
  if (!found.length) {
    text("None yet — leave the road, look for sparkles, ask villagers (E).",
         x + 26, ly, 13, "#c8e6c9", "left", 600); ly += 23;
  } else {
    for (let i = 0; i < found.length; i += 3) {
      text(found.slice(i, i + 3).join("   "), x + 26, ly, 13, "#c8e6c9", "left", 600);
      ly += 21;
    }
    ly += 7;
  }
  const got = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  text("ACHIEVEMENTS  🏅 " + got + "/" + ACHIEVEMENTS.length, x + 26, ly, 14.5, "#ffe082", "left", 800); ly += 24;
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const has = !!state.achievements[a.id];
    text((has ? a.icon + " " : "🔒 ") + a.name, x + 26 + col * (w / 2 - 20), ly + row * 21,
         13.5, has ? "#fff8e1" : "#78909c", "left", has ? 700 : 500);
  });
  ly += Math.ceil(ACHIEVEMENTS.length / 2) * 21 + 14;
  text("WASD ride · E interact/talk · F route · M map · J journal · H photo · N sound · gamepad supported",
       x + w / 2, Math.min(ly, y + h - 18), 12.5, "#a5d6a7", "center", 600);
}

/* Map draws the real terrain shapes: island, river, lake,
   forest belts, terraces, salt pans, roads, both routes. */
function drawMap() {
  const { w: viewW, h: viewH } = ARUNIKA.view();
  const narrow = viewW < 700;
  let mw = state.showMap ? Math.min(viewW * 0.8, 920) : narrow ? 148 : 204;
  if (state.showMap) mw = Math.min(mw, (viewH - 110) * (WORLD.w / WORLD.h));
  const mh = mw * (WORLD.h / WORLD.w);
  const mx = state.showMap ? (viewW - mw) / 2 : viewW - mw - 16;
  const my = state.showMap ? (viewH - mh) / 2 - 12 : 14;
  panel(mx - 8, my - 8, mw + 16, mh + 38, 0.94);
  const sx = mw / WORLD.w, sy = mh / WORLD.h;
  const px = (x) => mx + x * sx, py = (y) => my + y * sy;
  ctx.save();
  rr(mx, my, mw, mh, 10); ctx.clip();
  ctx.fillStyle = "#2e7ea6"; ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = "#eed9a3";
  ctx.beginPath(); ctx.ellipse(px(WORLD.cx), py(WORLD.cy), WORLD.rx * sx, WORLD.ry * sy, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#63ad4c";
  ctx.beginPath(); ctx.ellipse(px(WORLD.cx), py(WORLD.cy), (WORLD.rx - 54) * sx, (WORLD.ry - 54) * sy, 0, 0, Math.PI * 2); ctx.fill();
  for (const f of FORESTS) {
    ctx.fillStyle = "rgba(27,84,42,.65)";
    ctx.beginPath(); ctx.ellipse(px(f.x), py(f.y), f.rx * sx, f.ry * sy, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#8fd06a";
  ctx.beginPath(); ctx.ellipse(px(1030), py(1210), 240 * sx, 150 * sy, -0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f4efe0";
  ctx.beginPath(); ctx.ellipse(px(1960), py(1300), 235 * sx, 128 * sy, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#45aed6";
  ctx.beginPath(); ctx.ellipse(px(LAKE.x), py(LAKE.y), LAKE.rx * sx, LAKE.ry * sy, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#45aed6"; ctx.lineWidth = Math.max(2, 44 * sx); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(px(RIVER[0][0]), py(RIVER[0][1]));
  for (const pt of RIVER.slice(1)) ctx.lineTo(px(pt[0]), py(pt[1]));
  ctx.stroke();
  ctx.strokeStyle = "rgba(238,217,168,.95)"; ctx.lineWidth = state.showMap ? 3.4 : 2;
  for (const [a, b] of PATHS) {
    ctx.beginPath();
    ctx.moveTo(px(byName[a].x), py(byName[a].y));
    ctx.lineTo(px(byName[b].x), py(byName[b].y));
    ctx.stroke();
  }
  /* both routes on the map too */
  const target = questTarget();
  if (target && state.routes) {
    for (const [pts, color, chosen] of [
      [state.routes.shortcut, "#e040a0", state.routeMode === "shortcut"],
      [state.routes.safe, "#ffc61a", state.routeMode === "safe"],
    ]) {
      ctx.strokeStyle = color; ctx.lineWidth = chosen ? 3.6 : 2;
      ctx.globalAlpha = chosen ? 1 : 0.55;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      pts.forEach((pt, i) => { if (i === 0) ctx.moveTo(px(pt.x), py(pt.y)); else ctx.lineTo(px(pt.x), py(pt.y)); });
      ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
  }
  for (const d of DISCOVERIES) {
    if (!d.found) continue;
    text("✨", px(d.x), py(d.y), state.showMap ? 15 : 10, "#ffd54f", "center");
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = target === lm ? "#ffd54f" : "#23402e";
    ctx.beginPath(); ctx.arc(px(lm.x), py(lm.y), target === lm ? 6 : 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff8e1"; ctx.lineWidth = 1.4; ctx.stroke();
    if (state.showMap)
      text(lm.icon + " " + lm.name, px(lm.x), py(lm.y) - 15, 13.5, "#123524", "center", 700);
  }
  /* player arrow */
  const p = state.player;
  ctx.fillStyle = "#c62828";
  ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();
  text(state.showMap ? "Arunika Island — gold: safe road · pink: shortcut · M to close"
                     : "Arunika — M full map",
       mx + mw / 2, my + mh + 15, 13, "#c8e6c9", "center", 700);
}

function drawEndCard() {
  if (state.photo) return;
  const { w: viewW, h: viewH } = ARUNIKA.view();
  if (state.paused && !state.finished) {
    ctx.fillStyle = "rgba(4,26,20,.55)"; ctx.fillRect(0, 0, viewW, viewH);
    text(ARUNIKA.isTouch ? "Paused — tap ❚❚ to resume" : "Paused — P to resume",
         viewW / 2, viewH / 2, 34, "#fff8e1", "center", 800);
    return;
  }
  if (!state.finished) return;
  const taken = starfruit.filter((s) => s.taken).length;
  const bonus = timeBonus();
  const score = state.coins + taken * 5 + state.discovered * 10 + bonus;
  const grade = score >= 470 ? "🏆 Legend of Arunika"
    : score >= 390 ? "⭐ Swift Island Courier"
    : score >= 310 ? "📦 Reliable Postman" : "😴 Sleepy Postman";
  const gotAch = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  const likes = (state.v5 ? state.v5.feedLikes : 0) + (state.v4 ? state.v4.likes : 0);
  ctx.fillStyle = "rgba(4,26,20,.62)"; ctx.fillRect(0, 0, viewW, viewH);
  const ecw = Math.min(720, viewW - 24), ech = Math.min(470, viewH - 24);
  const ex = viewW / 2 - ecw / 2, ey = viewH / 2 - ech / 2;
  panel(ex, ey, ecw, ech, 0.97);
  text("🌅 Day complete — 6/6 parcels delivered!", viewW / 2, ey + 48, 26, "#ffd54f", "center", 800);
  text(grade, viewW / 2, ey + 96, 40, "#fff8e1", "center", 800);
  const starRow = state.ratings.map((r) => "★".repeat(r)).join("  ");
  text(starRow || "★", viewW / 2, ey + 132, 24, "#ffd54f", "center", 800);
  const stats = [
    ["📦 Deliveries", "6/6"], ["★ Stars", state.stars + "/18"], ["🪙 Coins", String(state.coins)],
    ["✨ Discoveries", state.discovered + "/8"], ["🏅 Achievements", gotAch + "/" + ACHIEVEMENTS.length],
    ["♥ Post likes", String(likes)],
    ["⭐ Starfruit", taken + "/26"], ["⏱ Time", fmtTime(state.elapsed)], ["🏆 Score", String(score)],
  ];
  const cols = 3, bw = (ecw - 64) / cols, bh = 62;
  stats.forEach(([label, val], i) => {
    const bx = ex + 24 + (i % cols) * (bw + 8), by = ey + 152 + Math.floor(i / cols) * (bh + 10);
    ctx.fillStyle = "rgba(255,255,255,.10)";
    rr(bx, by, bw, bh, 12); ctx.fill();
    text(label, bx + bw / 2, by + 24, 13.5, "#c8e6c9", "center", 700);
    text(val, bx + bw / 2, by + 50, 22, "#fff8e1", "center", 800);
  });
  text("Time-left bonus +" + bonus + (state.bestScore ? " · Best score " + Math.max(state.bestScore, score) : ""),
       viewW / 2, ey + ech - 56, 15.5, "#ffe082", "center", 700);
  text(ARUNIKA.isTouch ? "Tap E to ride another day"
       : "G = endless shift (new parcels) · R = ride another day",
       viewW / 2, ey + ech - 26, 16, "#a5d6a7", "center", 700);
}
/* Off-screen target arrows (all screen sizes): gold/magenta for
   the quest target by route mode, blue for the starfall shard. */
function drawEdgeArrows() {
  if (state.showMap || state.journal || state.finished) return;
  const { w: viewW, h: viewH } = ARUNIKA.view();
  const marks = [];
  const target = questTarget();
  if (target) marks.push([target, state.routeMode === "safe" ? "#ffc61a" : "#e040a0"]);
  if (state.starfall) marks.push([state.starfall, "#64b5f6"]);
  for (const [pt, color] of marks) {
    const sc = ARUNIKA.project(pt.x, pt.y);
    if (sc.x > 30 && sc.x < viewW - 30 && sc.y > 30 && sc.y < viewH - 30) continue;
    const cx = viewW / 2, cy = viewH / 2;
    const ang = Math.atan2(sc.y - cy, sc.x - cx);
    const ex = Math.max(34, Math.min(viewW - 34, cx + Math.cos(ang) * viewW * 0.46));
    const ey = Math.max(90, Math.min(viewH - 90, cy + Math.sin(ang) * viewH * 0.42));
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(7,43,34,.8)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
}

/* Start card: the whole game in four lines, gone on first input
   (which also unlocks audio). */
function drawStartCard() {
  const { w: viewW, h: viewH } = ARUNIKA.view();
  const w = Math.min(600, viewW - 32), h = 292;
  const x = (viewW - w) / 2, y = viewH / 2 - h / 2;
  panel(x, y, w, h, 0.96);
  text("🌴 ARUNIKA COURIER", viewW / 2, y + 42, 30, "#ffd54f", "center", 800);
  text("Deliver 6 parcels across the island before the day ends.", viewW / 2, y + 82, 16.5, "#fff8e1", "center", 600);
  text("🛵 Scooter · 🐱 Miso the courier cat · 🌍 chat & ride with friends", viewW / 2, y + 108, 15, "#ffe082", "center", 700);
  text("🛵 WASD ride · E pick up / deliver / talk", viewW / 2, y + 142, 15.5, "#c8e6c9", "center", 700);
  text("F: golden safe road vs magenta risky shortcut (+15 bonus)", viewW / 2, y + 170, 15.5, "#c8e6c9", "center", 700);
  text("M map · J journal · Enter global chat · click sets a waypoint", viewW / 2, y + 198, 15.5, "#c8e6c9", "center", 700);
  text(ARUNIKA.isTouch ? "Tap to start" : "Press any key or click to start",
       viewW / 2, y + 248, 17, "#ffe082", "center", 800);
}

ARUNIKA.drawHUD = drawHUD;
ARUNIKA.drawEndCard = drawEndCard;
