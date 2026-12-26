"use strict";
/* features5.js — v5 best-of open-world systems, adapted original:
   companion courier cat (Y pet), Arunika Post social feed (X),
   lost parcels on the road, depot base upgrade (U at harbor),
   scooter customization (K), kite festival, checkpoint race (R),
   fishing minigame (Z). Inspired by research, no copied assets. */
(function () {
  const S = ARUNIKA.state;
  const HARBOR = byName["Tidebell Harbor"];
  const COLORS = [["coral", "#ef5350"], ["teal", "#26a69a"], ["sunny", "#fdd835"],
                  ["violet", "#8e24aa"], ["sky", "#42a5f5"], ["mint", "#66bb6a"]];
  function init() {
    if (S.v5) return;
    S.v5 = {
      cat: { x: S.player.x - 40, y: S.player.y + 30, phase: 0, hearts: 0, barkAt: 0 },
      feed: ["🌅 Arunika Post: golden morning over Tidebell Harbor!",
             "🪁 Kite Festival today — kites over Palmshade Village!"],
      feedOpen: false, feedLikes: 0, lastStars: 0,
      lost: null, nextLost: 20, lostDone: 0,
      depot: 0, colorIdx: 0,
      race: null, bestRace: 0,
      fish: null, fishCaught: 0,
      kites: Array.from({ length: 9 }, (_, i) => ({
        x: 320 + i * 240, y: 480 + (i % 4) * 270, phase: i * 1.3,
        hue: (i * 47) % 360 })),
    };
  }
  init();
  const origReset = ARUNIKA.resetGame;
  ARUNIKA.resetGame = function () { origReset(); S.v5 = null; init(); };
  ACHIEVEMENTS.push(
    { id: "cat-friend", icon: "🐱", name: "Cat's Courier", desc: "Pet Miso the courier cat 3 times" },
    { id: "lost-found", icon: "📦", name: "Lost & Found", desc: "Return a lost parcel" },
    { id: "depot", icon: "🏠", name: "Depot Keeper", desc: "Upgrade the courier depot" },
    { id: "racer", icon: "🏁", name: "Island Racer", desc: "Finish the checkpoint race" },
    { id: "angler", icon: "🎣", name: "Courier Angler", desc: "Catch a fish" },
  );
  function post(msg) {
    const v = S.v5; v.feed.unshift(msg); v.feed = v.feed.slice(0, 6);
  }
  function petCat() {
    const v = S.v5;
    if (ARUNIKA.dist(S.player, v.cat) > 130) {
      ARUNIKA.toast("🐱 Miso is trotting after you — pet her with Y when close.", 2.4); return;
    }
    v.cat.hearts++;
    for (let i = 0; i < 8; i++)
      ARUNIKA.spawnParticle(v.cat.x, v.cat.y - 22, (rand() - .5) * 60, -50 - rand() * 50,
        "rgba(255,138,174,.95)", 3, 1);
    if (v.cat.hearts >= 3) ARUNIKA.unlock("cat-friend");
    ARUNIKA.toast("🐱 Miso purrs! (" + v.cat.hearts + " pets) She meows near lost parcels.", 2.8);
    ARUNIKA.sfx && ARUNIKA.sfx("pickup");
  }
  function toggleFeed() {
    S.v5.feedOpen = !S.v5.feedOpen;
    if (S.v5.feedOpen) ARUNIKA.sfx && ARUNIKA.sfx("click");
  }
  const DEPOT_COST = [40, 90];
  const DEPOT_NAME = ["canvas tent", "bamboo kiosk", "flagged courier depot"];
  function upgradeDepot() {
    const v = S.v5;
    if (ARUNIKA.dist(S.player, HARBOR) > 220) {
      ARUNIKA.toast("🏠 Your depot is at Tidebell Harbor — upgrade it there (U).", 2.8); return;
    }
    if (v.depot >= 2) { ARUNIKA.toast("🏠 Depot fully upgraded — " + DEPOT_NAME[2] + "!", 2.6); return; }
    const cost = DEPOT_COST[v.depot];
    if (S.coins < cost) {
      ARUNIKA.toast("🏠 Upgrade to " + DEPOT_NAME[v.depot + 1] + " needs " + cost + " coins.", 2.8); return;
    }
    S.coins -= cost; v.depot++;
    ARUNIKA.unlock("depot");
    post("🏠 Courier depot upgraded to " + DEPOT_NAME[v.depot] + " at Tidebell Harbor!");
    ARUNIKA.toast("🏠 Depot upgraded: " + DEPOT_NAME[v.depot] + "! Villagers leave daily gifts.", 3.6);
    ARUNIKA.sfx && ARUNIKA.sfx("discover");
  }
  function cycleColor() {
    const v = S.v5;
    v.colorIdx = (v.colorIdx + 1) % COLORS.length;
    ARUNIKA.toast("🛵 Scooter repainted " + COLORS[v.colorIdx][0] + " — looking sharp, courier!", 2.6);
    ARUNIKA.sfx && ARUNIKA.sfx("click");
  }
  function startRace() {
    const v = S.v5;
    if (v.race) { ARUNIKA.toast("🏁 Race running — gate " + (v.race.gate + 1) + "/8!", 2.2); return; }
    const gates = LANDMARKS.slice(0, 8).map(l => ({ x: l.x + 70, y: l.y + 50, name: l.name }));
    v.race = { gates, gate: 0, start: S.elapsed };
    ARUNIKA.toast("🏁 Checkpoint race! Ride through 8 gates — first at " + gates[0].name + ".", 4);
    ARUNIKA.sfx && ARUNIKA.sfx("discover");
  }
  function fish() {
    const v = S.v5;
    if (v.fish) {  // reel in: timing game
      const t = (S.elapsed - v.fish.at) % 2;
      const good = t > 0.8 && t < 1.4;
      v.fish = null;
      if (good) {
        v.fishCaught++; S.coins += 12; S.energy = 100;
        ARUNIKA.unlock("angler");
        ARUNIKA.toast("🎣 Caught a silver mullet! +12 coins, energy full. (" + v.fishCaught + " fish)", 3.4);
        ARUNIKA.sfx && ARUNIKA.sfx("star");
      } else ARUNIKA.toast("🎣 It slipped away… reel with Z when the bobber dips (0.8–1.4s).", 3);
      return;
    }
    const nearWater = !onIsland(S.player.x, S.player.y, 10) ||
      LANDMARKS.some(l => (l.kind === "harbor" || /Cove|Falls|Lake/.test(l.name)) &&
        ARUNIKA.dist(S.player, l) < 260);
    if (!nearWater) { ARUNIKA.toast("🎣 Fish near water — harbor, cove or falls. Press Z to cast.", 2.8); return; }
    v.fish = { at: S.elapsed };
    ARUNIKA.toast("🎣 Cast! Press Z again when the bobber dips…", 2.6);
    ARUNIKA.sfx && ARUNIKA.sfx("click");
  }
  window.addEventListener("keydown", (e) => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; // typing in chat
    if (e.repeat || S.paused || S.finished) return;
    const k = e.key.toLowerCase();
    if (k === "x") { toggleFeed(); return; }
    if (S.journal) return;
    if (k === "y") petCat();
    if (k === "u") upgradeDepot();
    if (k === "k") cycleColor();
    if (k === "r") startRace();
    if (k === "z") fish();
  });
  function step(dt) {
    init();
    if (S.paused || S.finished || S.journal) return;
    const p = S.player, v = S.v5;
    /* companion cat follows, meows near lost parcel / discovery */
    const cd = ARUNIKA.dist(p, v.cat);
    if (cd > 62) {
      const sp = cd > 420 ? 330 : 175;
      v.cat.x += (p.x - v.cat.x) / cd * sp * dt;
      v.cat.y += (p.y - v.cat.y) / cd * sp * dt;
      v.cat.phase += dt * 11;
    }
    if (v.lost && ARUNIKA.dist(v.cat, v.lost) < 260 && S.elapsed > v.cat.barkAt) {
      v.cat.barkAt = S.elapsed + 14;
      ARUNIKA.toast("🐱 Miso meows — a lost parcel is nearby!", 3);
    }
    /* Arunika Post: deliveries earn likes + a feed card */
    if (S.stars > v.lastStars) {
      const gained = S.stars - v.lastStars; v.lastStars = S.stars;
      v.feedLikes += gained * 7;
      post("📦 Another parcel delivered " + "★".repeat(gained) + " — islanders liked it! (X feed)");
    }
    /* lost parcels appear on roads; return for likes + coins */
    if (!v.lost && S.elapsed > v.nextLost) {
      const lm = LANDMARKS[Math.floor(rand() * LANDMARKS.length)];
      v.lost = { x: lm.x + 130, y: lm.y + 80, name: lm.name, phase: 0 };
      post("❓ A parcel was lost near " + lm.name + " — couriers, keep an eye out!");
    }
    if (v.lost) {
      v.lost.phase += dt * 4;
      if (ARUNIKA.dist(p, v.lost) < 62) {
        v.lostDone++; S.coins += 20; v.feedLikes += 15;
        ARUNIKA.unlock("lost-found");
        post("💌 Lost parcel near " + v.lost.name + " returned by our courier! +15 likes");
        ARUNIKA.toast("📦 Lost parcel returned! +20 coins, +15 Post likes.", 3.6);
        ARUNIKA.sfx && ARUNIKA.sfx("star");
        v.lost = null; v.nextLost = S.elapsed + 75;
      }
    }
    /* depot daily gift once upgraded */
    if (v.depot > 0 && S.elapsed > (v.nextGift || 60)) {
      v.nextGift = S.elapsed + 120; S.coins += 5 * v.depot;
      ARUNIKA.toast("🎁 Depot gift: +" + 5 * v.depot + " coins from grateful villagers.", 3);
    }
    /* checkpoint race */
    if (v.race) {
      const g = v.race.gates[v.race.gate];
      if (g && ARUNIKA.dist(p, g) < 85) {
        v.race.gate++;
        if (v.race.gate >= v.race.gates.length) {
          const time = Math.round(S.elapsed - v.race.start);
          const medal = time < 150 ? "🥇" : time < 240 ? "🥈" : "🥉";
          if (!v.bestRace || time < v.bestRace) v.bestRace = time;
          S.coins += 40; ARUNIKA.unlock("racer");
          post("🏁 Checkpoint race finished in " + time + "s " + medal + " — new island record pace!");
          ARUNIKA.toast("🏁 Race finished " + medal + " " + time + "s! +40 coins (best " + v.bestRace + "s).", 4.4);
          ARUNIKA.sfx && ARUNIKA.sfx("star");
          v.race = null;
        } else {
          ARUNIKA.toast("🏁 Gate " + v.race.gate + "/8 — next: " + v.race.gates[v.race.gate].name, 2.8);
          ARUNIKA.sfx && ARUNIKA.sfx("pickup");
        }
      }
    }
    for (const kite of v.kites) kite.phase += dt * 1.6;
  }
  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt); requestAnimationFrame(loop);
  })(last);
  /* rendering: cat, lost parcel, depot, kites, race gate, scooter paint */
  const origDraw = ARUNIKA.drawWorld;
  ARUNIKA.drawWorld = function () {
    origDraw(); init();
    const ctx = ARUNIKA.ctx, v = S.v5;
    const draw = (x, y, fn) => { const s = ARUNIKA.project(x, y); fn(s.x, s.y, s.s || 1); };
    /* kite festival */
    for (const kite of v.kites) draw(kite.x, kite.y, (x, y) => {
      const bob = Math.sin(kite.phase) * 14, sway = Math.cos(kite.phase * 0.7) * 18;
      ctx.strokeStyle = "rgba(255,248,231,.55)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y + 60); ctx.lineTo(x + sway, y - 70 + bob); ctx.stroke();
      ctx.fillStyle = "hsl(" + kite.hue + ",85%,62%)";
      ctx.beginPath();
      ctx.moveTo(x + sway, y - 92 + bob); ctx.lineTo(x + sway + 17, y - 70 + bob);
      ctx.lineTo(x + sway, y - 48 + bob); ctx.lineTo(x + sway - 17, y - 70 + bob);
      ctx.closePath(); ctx.fill();
    });
    /* depot at harbor grows with upgrades */
    draw(HARBOR.x - 130, HARBOR.y + 70, (x, y) => {
      ctx.fillStyle = "rgba(0,0,0,.22)";
      ctx.beginPath(); ctx.ellipse(x, y + 4, 44, 10, 0, 0, Math.PI * 2); ctx.fill();
      if (v.depot === 0) {
        ctx.fillStyle = "#a1887f";
        ctx.beginPath(); ctx.moveTo(x - 34, y); ctx.lineTo(x, y - 38); ctx.lineTo(x + 34, y);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = v.depot === 1 ? "#c8a165" : "#ffe0b2";
        ctx.fillRect(x - 36, y - 42, 72, 42);
        ctx.fillStyle = "#c62828";
        ctx.beginPath(); ctx.moveTo(x - 44, y - 42); ctx.lineTo(x, y - 68);
        ctx.lineTo(x + 44, y - 42); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#5d4037"; ctx.fillRect(x - 9, y - 26, 18, 26);
        if (v.depot === 2) {
          ctx.fillStyle = "#37474f"; ctx.fillRect(x + 30, y - 96, 3, 54);
          ctx.fillStyle = "#ffd54f";
          ctx.beginPath(); ctx.moveTo(x + 33, y - 96); ctx.lineTo(x + 58, y - 88);
          ctx.lineTo(x + 33, y - 80); ctx.closePath(); ctx.fill();
        }
      }
      ARUNIKA.text("🏠 Depot" + (v.depot ? " Lv" + v.depot : " · U upgrade"),
        x, y - 76, 11, "#fff8e7", "center", 700);
    });
    /* lost parcel glow */
    if (v.lost) draw(v.lost.x, v.lost.y, (x, y) => {
      const pulse = 18 + Math.sin(v.lost.phase) * 5;
      ctx.strokeStyle = "#ffd54f"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y - 12, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.font = "26px system-ui"; ctx.textAlign = "center";
      ctx.fillText("📦", x, y - 4 + Math.sin(v.lost.phase) * 3);
      ARUNIKA.text("Lost parcel", x, y - 42, 11, "#fff8e7", "center", 700);
    });
    /* race gate */
    if (v.race) {
      const g = v.race.gates[v.race.gate];
      if (g) draw(g.x, g.y, (x, y) => {
        ctx.strokeStyle = "#69f0ae"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y - 26, 34 + Math.sin(S.elapsed * 5) * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.font = "26px system-ui"; ctx.textAlign = "center"; ctx.fillText("🏁", x, y - 18);
      });
    }
    /* companion cat Miso: shaded 3D-style sprite, animated tail/legs */
    draw(v.cat.x, v.cat.y, (x, y) => {
      const bob = Math.abs(Math.sin(v.cat.phase)) * 3.5;
      const f = S.player.x >= v.cat.x ? 1 : -1;
      const wag = Math.sin(S.elapsed * 5.4) * 7;
      ctx.fillStyle = "rgba(20,45,30,.3)";
      ctx.beginPath(); ctx.ellipse(x, y + 9, 21, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e67e22"; ctx.lineWidth = 6; ctx.lineCap = "round";  // tail
      ctx.beginPath(); ctx.moveTo(x - 15 * f, y - 8 - bob);
      ctx.quadraticCurveTo(x - 28 * f, y - 22 - bob + wag, x - 24 * f, y - 36 - bob + wag);
      ctx.stroke();
      ctx.strokeStyle = "#a04000"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x - 25 * f, y - 30 - bob + wag);
      ctx.lineTo(x - 21 * f, y - 28 - bob + wag); ctx.stroke();
      for (const lx of [-11, 9]) {                                            // legs+paws
        const step = Math.sin(v.cat.phase + (lx < 0 ? 0 : Math.PI)) * 4;
        ctx.strokeStyle = "#d35400"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x + lx, y - 4 - bob);
        ctx.lineTo(x + lx + step, y + 7); ctx.stroke();
        ctx.fillStyle = "#fff3e0";
        ctx.beginPath(); ctx.ellipse(x + lx + step + 2 * f, y + 8, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      const bg2 = ctx.createRadialGradient(x - 7, y - 20 - bob, 3, x, y - 10 - bob, 26);
      bg2.addColorStop(0, "#ffcc80"); bg2.addColorStop(.55, "#fb8c00"); bg2.addColorStop(1, "#bf360c");
      ctx.fillStyle = bg2;                                                    // body
      ctx.beginPath(); ctx.ellipse(x, y - 11 - bob, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(160,64,0,.65)"; ctx.lineWidth = 2.6;            // stripes
      for (const sx of [-8, -1, 6]) {
        ctx.beginPath(); ctx.moveTo(x + sx, y - 22 - bob);
        ctx.quadraticCurveTo(x + sx + 2, y - 14 - bob, x + sx, y - 6 - bob); ctx.stroke();
      }
      ctx.fillStyle = "#ffd54f";                                              // mini satchel
      ctx.fillRect(x - 6, y - 16 - bob, 12, 10);
      ctx.fillStyle = "#e65100"; ctx.fillRect(x - 6, y - 12 - bob, 12, 3);
      const hx = x + 16 * f, hy2 = y - 24 - bob;                              // head sphere
      for (const e of [-1, 1]) {                                              // ears
        ctx.fillStyle = "#fb8c00";
        ctx.beginPath(); ctx.moveTo(hx + e * 9 - 5, hy2 - 7);
        ctx.lineTo(hx + e * 10, hy2 - 19); ctx.lineTo(hx + e * 9 + 6, hy2 - 6);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f8bbd0";
        ctx.beginPath(); ctx.moveTo(hx + e * 9 - 2, hy2 - 8);
        ctx.lineTo(hx + e * 10, hy2 - 15); ctx.lineTo(hx + e * 9 + 3, hy2 - 7);
        ctx.closePath(); ctx.fill();
      }
      const hg2 = ctx.createRadialGradient(hx - 5, hy2 - 6, 2, hx, hy2, 16);
      hg2.addColorStop(0, "#ffe0b2"); hg2.addColorStop(.55, "#ffa726"); hg2.addColorStop(1, "#d84315");
      ctx.fillStyle = hg2;
      ctx.beginPath(); ctx.arc(hx, hy2, 12.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff3e0";                                              // muzzle
      ctx.beginPath(); ctx.ellipse(hx + 3 * f, hy2 + 5, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      for (const e of [-1, 1]) {                                              // eyes
        const ex = hx + (e * 4.6 + 2 * f);
        ctx.fillStyle = "#1b5e20";
        ctx.beginPath(); ctx.ellipse(ex, hy2 - 1, 2.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(ex - .7, hy2 - 2.4, .9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#e91e63";                                              // nose+mouth
      ctx.beginPath(); ctx.moveTo(hx + 3 * f - 2.4, hy2 + 3.4);
      ctx.lineTo(hx + 3 * f + 2.4, hy2 + 3.4); ctx.lineTo(hx + 3 * f, hy2 + 6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.1;         // whiskers
      for (const wy of [3, 6]) {
        ctx.beginPath(); ctx.moveTo(hx + 6 * f, hy2 + wy);
        ctx.lineTo(hx + 17 * f, hy2 + wy - 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx, hy2 + wy);
        ctx.lineTo(hx - 11 * f, hy2 + wy - 2); ctx.stroke();
      }
      if (ARUNIKA.dist(S.player, v.cat) < 150)
        ARUNIKA.text("Miso · Y pet", x, y - 48 - bob, 11, "#ffe0ec", "center", 700);
    });
    /* scooter body itself carries the repaint colour (render.js) */
    /* fishing bobber */
    if (v.fish) draw(S.player.x + 46, S.player.y + 26, (x, y) => {
      const dip = ((S.elapsed - v.fish.at) % 2) > 0.8 && ((S.elapsed - v.fish.at) % 2) < 1.4;
      ctx.font = "20px system-ui"; ctx.textAlign = "center";
      ctx.fillText(dip ? "❗" : "🎣", x, y - (dip ? 2 : 10));
    });
  };
  const origHUD = ARUNIKA.drawHUD;
  ARUNIKA.drawHUD = function () {
    origHUD(); init();
    if (S.photo || S.journal || S.showMap) return;
    const { w, h } = ARUNIKA.view(), v = S.v5, ctx = ARUNIKA.ctx;
    const bits = ["🐱 Miso", "📰 Post ♥" + v.feedLikes,
      "🏠 Depot Lv" + v.depot, "🛵 " + COLORS[v.colorIdx][0],
      ARUNIKA.musicLabel ? ARUNIKA.musicLabel() : "🎵 Music"];
    if (v.lost) bits.push("📦 lost near " + v.lost.name);
    if (v.race) bits.push("🏁 gate " + (v.race.gate + 1) + "/8");
    const label = bits.join("  ·  ");
    ctx.fillStyle = "rgba(38,20,52,.72)";
    const bw = Math.min(w - 16, label.length * 7.2 + 26);
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(w / 2 - bw / 2, 114, bw, 24, 12); ctx.fill(); }
    else ctx.fillRect(w / 2 - bw / 2, 114, bw, 24);
    ARUNIKA.text(label, w / 2, 130, Math.min(13, (w - 28) / (label.length * 0.58)),
                 "#ffe9f4", "center", 700);
    if (v.feedOpen) {
      const fw = Math.min(460, w - 32), fx = w / 2 - fw / 2, fy = 146;
      ctx.fillStyle = "rgba(20,26,48,.92)";
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(fx, fy, fw, 196, 16); ctx.fill(); }
      else ctx.fillRect(fx, fy, fw, 196);
      ARUNIKA.text("📰 Arunika Post  ·  ♥ " + v.feedLikes + " likes  ·  X close",
        w / 2, fy + 28, 15, "#ffd54f", "center", 800);
      v.feed.forEach((line, i) =>
        ARUNIKA.text(line.slice(0, 58), fx + 18, fy + 58 + i * 23, 12.5, "#fff8e7", "left", 600));
    }
  };
  ARUNIKA.v5 = { petCat, toggleFeed, upgradeDepot, cycleColor, startRace, fish, step, post };
})();
