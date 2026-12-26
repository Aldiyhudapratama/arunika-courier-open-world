"use strict";
/* features.js — v4 trending open-world systems, adapted original:
   guiding wind (Q), kite-glider + updrafts (Space), cooking buffs (C),
   courier reputation, dynamic help events, wildlife photo catalog (V),
   visit-to-unlock shrine fast-travel (L), buildable signposts (B). */
(function () {
  const S = ARUNIKA.state;
  const UPDRAFTS = ["Misty Falls", "Windmill Hill", "Coral Lighthouse"].map(n => byName[n]);
  const WILDLIFE_KINDS = [["🦌","Palm deer"],["🦜","Lantern parrot"],["🦋","Starwing butterfly"],["🐢","Cove turtle"],["🦊","Salt fox"],["🦉","Shrine owl"]];
  function init() {
    if (S.v4) return;
    S.v4 = {
      windUntil: 0, gliding: false, altitude: 0, buff: null, buffUntil: 0,
      reputation: 0, repPaid: 0, event: null, nextEvent: 45,
      shrines: {}, signposts: [], catalog: {}, likes: 0,
      wildlife: WILDLIFE_KINDS.map(([icon, name], i) => {
        const lm = LANDMARKS[(i * 2 + 1) % LANDMARKS.length];
        return { icon, name, x: lm.x + 140, y: lm.y + 90, tx: lm.x, ty: lm.y, phase: i * 1.7, wait: 0 };
      }),
    };
  }
  init();
  const origReset = ARUNIKA.resetGame;
  ARUNIKA.resetGame = function () { origReset(); S.v4 = null; init(); };
  ACHIEVEMENTS.push(
    { id: "wind-rider", icon: "🍃", name: "Wind Rider", desc: "Glide on an updraft" },
    { id: "chef", icon: "🍳", name: "Island Chef", desc: "Cook a courier buff meal" },
    { id: "helper", icon: "🤝", name: "Good Neighbour", desc: "Finish a dynamic help event" },
    { id: "naturalist", icon: "📸", name: "Naturalist", desc: "Photograph 3 wildlife species" },
    { id: "builder", icon: "🪧", name: "Trail Builder", desc: "Build a courier signpost" },
  );
  function repTitle() {
    const r = S.v4.reputation;
    return r >= 15 ? "Legendary Courier" : r >= 9 ? "Trusted Courier" : r >= 4 ? "Known Courier" : "New Courier";
  }
  ARUNIKA.repTitle = repTitle;
  function guidingWind() {
    const t = questTarget(); if (!t) return;
    S.v4.windUntil = S.elapsed + 4;
    const p = S.player, a = Math.atan2(t.y - p.y, t.x - p.x);
    for (let i = 0; i < 26; i++)
      ARUNIKA.spawnParticle(p.x + (rand() - .5) * 60, p.y - 10 - rand() * 40,
        Math.cos(a) * (180 + rand() * 140), Math.sin(a) * 90 - 20, "rgba(190,242,255,.9)", 3, 1.1);
    ARUNIKA.toast("🍃 The guiding wind blows toward " + t.name + ".", 2.6);
    ARUNIKA.sfx && ARUNIKA.sfx("click");
  }
  function toggleGlide() {
    if (S.riding) { ARUNIKA.toast("Hop off the scooter to glide.", 2); return; }
    S.v4.gliding = !S.v4.gliding;
    if (S.v4.gliding) { S.v4.altitude = Math.max(S.v4.altitude, 55); ARUNIKA.toast("🪁 Kite-glider out! Space to land. Updrafts at falls, windmill, lighthouse.", 3.4); }
    else ARUNIKA.toast("🪁 Landed.", 1.6);
  }
  const MEALS = [
    ["🌶 Spicy sprint noodles", "sprint", "energy refills fast"],
    ["🍃 Banana-leaf parcel wrap", "wrap", "parcel wear shielded"],
    ["🌙 Night tonic", "tonic", "energy stays full at night"],
  ];
  let mealIdx = 0;
  function cook() {
    if (S.coins < 8) { ARUNIKA.toast("Cooking needs 8 coins of ingredients.", 2.4); return; }
    const [name, id, desc] = MEALS[mealIdx++ % MEALS.length];
    S.coins -= 8; S.v4.buff = id; S.v4.buffUntil = S.elapsed + 90;
    S.energy = 100; ARUNIKA.unlock("chef");
    ARUNIKA.toast("🍳 Cooked " + name + " — " + desc + " for 90s.", 3.6);
    ARUNIKA.sfx && ARUNIKA.sfx("pickup");
  }
  function buildSignpost() {
    if (S.coins < 5) { ARUNIKA.toast("A signpost needs 5 coins of bamboo & paint.", 2.4); return; }
    S.coins -= 5;
    S.v4.signposts.push({ x: S.player.x + 26, y: S.player.y + 10, likes: 0, nextLike: S.elapsed + 25 });
    ARUNIKA.unlock("builder");
    ARUNIKA.toast("🪧 Signpost built — fellow couriers will leave likes (+2 coins each).", 3.4);
  }
  function fastTravel() {
    const names = Object.keys(S.v4.shrines);
    if (!names.length) { ARUNIKA.toast("Visit a landmark shrine first to unlock fast-travel (L).", 3); return; }
    const cur = names.findIndex(n => ARUNIKA.dist(S.player, byName[n]) < 120);
    const dest = byName[names[(cur + 1) % names.length]];
    const land = safeLand(dest.x + 60, dest.y + 60);
    S.player.x = land.x; S.player.y = land.y; S.player.vx = S.player.vy = 0;
    if (!S.riding) { const sl = safeLand(dest.x + 95, dest.y + 75); S.scooter.x = sl.x; S.scooter.y = sl.y; }
    ARUNIKA.snapCamera && ARUNIKA.snapCamera();
    ARUNIKA.toast("⛩ Shrine fast-travel → " + dest.name + " (" + names.length + " shrines unlocked).", 3.2);
    ARUNIKA.sfx && ARUNIKA.sfx("discover");
  }
  function photograph() {
    const w = S.v4.wildlife.filter(x => ARUNIKA.dist(S.player, x) < 190)
      .sort((a, b) => ARUNIKA.dist(S.player, a) - ARUNIKA.dist(S.player, b))[0];
    if (!w) { ARUNIKA.toast("📸 No wildlife close enough — look for deer, parrots, turtles…", 2.6); return; }
    if (!S.v4.catalog[w.name]) {
      S.v4.catalog[w.name] = true; S.coins += 10;
      if (Object.keys(S.v4.catalog).length >= 3) ARUNIKA.unlock("naturalist");
      ARUNIKA.toast("📸 Catalogued " + w.icon + " " + w.name + "! +10 coins (" +
        Object.keys(S.v4.catalog).length + "/6 species).", 3.6);
    } else ARUNIKA.toast("📸 " + w.icon + " " + w.name + " — already in your catalog.", 2.2);
    ARUNIKA.sfx && ARUNIKA.sfx("star");
  }
  window.addEventListener("keydown", (e) => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; // typing in chat
    if (e.repeat || S.paused || S.finished || S.journal) return;
    const k = e.key.toLowerCase();
    if (k === "q") guidingWind();
    if (k === " ") { e.preventDefault(); toggleGlide(); }
    if (k === "c") cook();
    if (k === "b") buildSignpost();
    if (k === "l") fastTravel();
    if (k === "v") photograph();
  });
  function step(dt) {
    init();
    if (S.paused || S.finished || S.journal) return;
    const p = S.player, v = S.v4;
    /* reputation grows with delivery stars; thresholds pay a bonus */
    v.reputation = S.stars;
    const tier = v.reputation >= 15 ? 3 : v.reputation >= 9 ? 2 : v.reputation >= 4 ? 1 : 0;
    if (tier > v.repPaid) { v.repPaid = tier; S.coins += 20 * tier;
      ARUNIKA.toast("⭐ Reputation up: " + repTitle() + "! Villagers tip +" + 20 * tier + " coins.", 4); }
    /* cooking buffs */
    if (v.buff && S.elapsed < v.buffUntil) {
      if (v.buff === "sprint") S.energy = Math.min(100, S.energy + dt * 9);
      if (v.buff === "wrap" && S.carrying) S.parcelCondition = Math.min(100, S.parcelCondition + dt * 10);
      if (v.buff === "tonic" && (S.clock > 0.8 || S.clock < 0.22)) S.energy = 100;
    } else v.buff = null;
    /* glider: altitude drains, updrafts refill, glide boosts travel */
    if (v.gliding) {
      const up = UPDRAFTS.some(u => ARUNIKA.dist(p, u) < 230);
      v.altitude += (up ? 42 : -13) * dt;
      if (up && v.altitude > 70) ARUNIKA.unlock("wind-rider");
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 20) {
        const gx = p.x + p.vx * dt * 0.85, gy = p.y + p.vy * dt * 0.85;
        if (onIsland(gx, gy, 46)) { p.x = gx; p.y = gy; }
        else if (onIsland(gx, p.y, 46)) { p.x = gx; p.vy = 0; }
        else if (onIsland(p.x, gy, 46)) { p.y = gy; p.vx = 0; }
        else { p.vx = 0; p.vy = 0; }
      }
      if (v.altitude <= 0) {
        v.gliding = false; v.altitude = 0;
        const land = safeLand(p.x, p.y); p.x = land.x; p.y = land.y;
        ARUNIKA.toast("🪁 Glider touched down.", 1.8);
      }
      v.altitude = Math.min(130, v.altitude);
    }
    /* shrines unlock by visiting landmarks */
    for (const lm of LANDMARKS)
      if (!v.shrines[lm.name] && ARUNIKA.dist(p, lm) < 110) {
        v.shrines[lm.name] = true;
        ARUNIKA.toast("⛩ Shrine lit at " + lm.name + " — L fast-travels between shrines.", 3.2);
      }
    /* dynamic help event */
    if (!v.event && S.elapsed > v.nextEvent) {
      const lm = LANDMARKS[Math.floor(rand() * LANDMARKS.length)];
      const el = safeLand(lm.x + 90, lm.y + 60);
      v.event = { x: el.x, y: el.y, name: lm.name, until: S.elapsed + 80 };
      ARUNIKA.toast("🆘 A villager near " + lm.name + " needs help — reach the marker in 80s for +25 coins!", 5);
    }
    if (v.event) {
      if (ARUNIKA.dist(p, v.event) < 70) {
        S.coins += 25; ARUNIKA.unlock("helper");
        ARUNIKA.toast("🤝 Helped the villager at " + v.event.name + "! +25 coins.", 3.6);
        v.event = null; v.nextEvent = S.elapsed + 100;
      } else if (S.elapsed > v.event.until) {
        ARUNIKA.toast("The villager at " + v.event.name + " sorted it out alone.", 2.6);
        v.event = null; v.nextEvent = S.elapsed + 100;
      }
    }
    /* wildlife wander on land */
    for (const w of v.wildlife) {
      w.phase += dt * 5;
      if (w.wait > 0) { w.wait -= dt; continue; }
      const d = Math.hypot(w.tx - w.x, w.ty - w.y);
      if (d < 12) {
        for (let g = 0; g < 10; g++) {
          const a = rand() * Math.PI * 2, r = 90 + rand() * 240;
          w.tx = w.x + Math.cos(a) * r; w.ty = w.y + Math.sin(a) * r * 0.72;
          if (onIsland(w.tx, w.ty, 80) && terrainAt(w.tx, w.ty) !== "ford") break;
        }
        w.wait = 1 + rand() * 3;
      } else { w.x += (w.tx - w.x) / d * 38 * dt; w.y += (w.ty - w.y) / d * 38 * dt; }
    }
    /* signpost likes */
    for (const s of v.signposts)
      if (S.elapsed > s.nextLike) {
        s.nextLike = S.elapsed + 30 + rand() * 30; s.likes++; v.likes++; S.coins += 2;
        ARUNIKA.toast("👍 A courier liked your signpost (+2 coins, " + v.likes + " total likes).", 2.4);
      }
  }
  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt); requestAnimationFrame(loop);
  })(last);
  /* rendering: wildlife, signposts, event marker, glider, wind streaks */
  const origDraw = ARUNIKA.drawWorld;
  ARUNIKA.drawWorld = function () {
    origDraw(); init();
    const ctx = ARUNIKA.ctx, v = S.v4;
    const draw = (x, y, fn) => { const s = ARUNIKA.project(x, y); fn(s.x, s.y, s.s || 1); };
    for (const s of v.signposts) draw(s.x, s.y, (x, y) => {
      ctx.fillStyle = "#8d6e63"; ctx.fillRect(x - 2, y - 26, 4, 26);
      ctx.fillStyle = "#ffd54f"; ctx.fillRect(x - 13, y - 38, 26, 13);
      ARUNIKA.text("👍" + s.likes, x, y - 42, 11, "#fff8e7", "center", 700);
    });
    for (const w of v.wildlife) draw(w.x, w.y, (x, y) => {
      const bob = Math.sin(w.phase) * 3;
      ctx.font = "26px system-ui"; ctx.textAlign = "center";
      ctx.fillText(w.icon, x, y - 8 + bob);
      if (ARUNIKA.dist(S.player, w) < 190)
        ARUNIKA.text(w.name + " · V 📸", x, y - 38 + bob, 11, "#e8f5e9", "center", 700);
    });
    if (v.event) draw(v.event.x, v.event.y, (x, y) => {
      const pulse = 16 + Math.sin(S.elapsed * 6) * 5;
      ctx.strokeStyle = "#ff7043"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y - 14, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.font = "24px system-ui"; ctx.textAlign = "center"; ctx.fillText("🆘", x, y - 22);
    });
    if (v.gliding) draw(S.player.x, S.player.y, (x, y) => {
      const lift = 30 + v.altitude * 0.55;
      ctx.fillStyle = "rgba(0,0,0,.25)";
      ctx.beginPath(); ctx.ellipse(x, y + 6, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ef5350";
      ctx.beginPath(); ctx.moveTo(x - 44, y - lift); ctx.lineTo(x + 44, y - lift);
      ctx.lineTo(x, y - lift + 17); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#fff8e7"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x - 30, y - lift + 4); ctx.lineTo(x, y - 18);
      ctx.moveTo(x + 30, y - lift + 4); ctx.lineTo(x, y - 18); ctx.stroke();
    });
    if (S.elapsed < v.windUntil) {
      const t = questTarget();
      if (t) draw(S.player.x, S.player.y, (x, y) => {
        const a = Math.atan2(t.y - S.player.y, t.x - S.player.x);
        ctx.strokeStyle = "rgba(190,242,255,.95)"; ctx.lineWidth = 3;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * 30 - Math.sin(a) * i * 16, y - 24 + Math.sin(a) * 18 + Math.cos(a) * i * 10);
          ctx.lineTo(x + Math.cos(a) * 86 - Math.sin(a) * i * 16, y - 24 + Math.sin(a) * 50 + Math.cos(a) * i * 10);
          ctx.stroke();
        }
      });
    }
  };
  const origHUD = ARUNIKA.drawHUD;
  ARUNIKA.drawHUD = function () {
    origHUD(); init();
    if (S.photo || S.journal || S.showMap) return;
    const { w } = ARUNIKA.view(), v = S.v4;
    const bits = ["★ " + repTitle(), "Shrines " + Object.keys(v.shrines).length + "/12",
      "Wildlife " + Object.keys(v.catalog).length + "/6", "Likes " + v.likes];
    if (v.buff) bits.push("🍳 " + v.buff + " " + Math.ceil(v.buffUntil - S.elapsed) + "s");
    if (v.gliding) bits.push("🪁 alt " + Math.round(v.altitude));
    if (v.event) bits.push("🆘 " + Math.ceil(v.event.until - S.elapsed) + "s");
    const label = bits.join("  ·  ");
    const ctx = ARUNIKA.ctx;
    ctx.fillStyle = "rgba(8,40,32,.72)";
    const bw = label.length * 7.4 + 26;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(w / 2 - bw / 2, 58, bw, 24, 12); ctx.fill(); }
    else ctx.fillRect(w / 2 - bw / 2, 58, bw, 24);
    ARUNIKA.text(label, w / 2, 74, 13, "#fff8e7", "center", 700);
  };
  ARUNIKA.v4 = { guidingWind, toggleGlide, cook, buildSignpost, fastTravel, photograph, step };
})();
