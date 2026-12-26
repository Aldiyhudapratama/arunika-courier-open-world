"use strict";
/* ============================================================
   online.js — multiplayer + chat (v7)
   Real peer play with no account and no mandatory server:
   1. BroadcastChannel — other tabs/windows of this game on the
      same device join the same island instantly.
   2. WebRTC invite codes — host copies an invite, a friend on
      another device pastes it and returns a reply code; then
      positions + chat flow peer-to-peer over the internet
      (STUN is contacted only while creating/joining an invite).
   3. Optional WebSocket relay (?relay=wss://host or the Online
      tab) — run server/relay.mjs on any VPS for an always-on
      global island where strangers meet without invite codes.
   Chat: Enter = global chat. Click a player name (or /w Name
   message) for a private DM. Remote couriers are drawn in the
   world with nameplates and chat bubbles. Fully offline-safe:
   with no peers the game plays exactly as before.
   ============================================================ */
(function () {
  const S = ARUNIKA.state;
  const $ = (id) => document.getElementById(id);
  const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  /* ---------- identity ---------- */
  let myId = "", myName = "", myHue = 0;
  try {
    /* id is per page-load (in memory only): tabs/iframes share storage,
       and two instances with one id would ignore each other */
    myName = clean(localStorage.getItem("arunika-name"), 18);
    myHue = +(localStorage.getItem("arunika-hue") || 0);
  } catch (e) { /* private mode */ }
  if (!myId) myId = "p" + uid();
  if (!myName) myName = "Courier-" + myId.slice(1, 5).toUpperCase();
  if (!myHue) myHue = Math.floor(Math.random() * 360);
  function saveIdentity() {
    try {
      localStorage.setItem("arunika-name", myName);
      localStorage.setItem("arunika-hue", String(myHue));
    } catch (e) { /* ignore */ }
  }
  saveIdentity();

  ACHIEVEMENTS.push(
    { id: "online-friend", icon: "🌐", name: "Not Alone", desc: "Meet another courier online" },
    { id: "chatter", icon: "💬", name: "Island Voice", desc: "Send a global chat message" },
    { id: "whisper", icon: "✉️", name: "Whisper", desc: "Send a private message to a player" },
  );

  /* ---------- peers & transports ---------- */
  const peers = new Map();          // id -> {id,name,hue,x,y,tx,ty,face,riding,angle,carrying,phase,bubble,bubbleUntil,seen}
  const seenMsgs = new Set();       // dedupe across transports
  const rtcPeers = [];              // {pc, dc}
  let bc = null, relay = null, relayUrl = "";
  try { bc = new BroadcastChannel("arunika-online-v1"); } catch (e) { bc = null; }

  function sendRaw(msg) {
    msg.uid = msg.uid || uid();
    msg.from = myId; msg.name = myName; msg.hue = myHue;
    seenMsgs.add(msg.uid);
    const wire = JSON.stringify(msg);
    if (bc) { try { bc.postMessage(wire); } catch (e) { /* closed */ } }
    for (const r of rtcPeers)
      if (r.dc && r.dc.readyState === "open") { try { r.dc.send(wire); } catch (e) { /* closing */ } }
    if (relay && relay.readyState === 1) { try { relay.send(wire); } catch (e) { /* closing */ } }
    return msg;
  }
  function onWire(wire) {
    let m; try { m = JSON.parse(wire); } catch (e) { return; }
    if (!m || m.from === myId || seenMsgs.has(m.uid)) return;
    seenMsgs.add(m.uid);
    if (seenMsgs.size > 600) seenMsgs.clear();
    handle(m);
  }
  if (bc) bc.onmessage = (e) => onWire(e.data);

  function presence() {
    const p = S.player;
    return { type: "presence", x: Math.round(p.x), y: Math.round(p.y),
             face: p.face, riding: !!S.riding, angle: S.scooter.angle,
             carrying: !!S.carrying, delivered: S.delivered,
             phase: p.walkPhase };
  }
  function handle(m) {
    if (m.type === "presence" || m.type === "hello") {
      let peer = peers.get(m.from);
      const isNew = !peer;
      if (!peer) {
        peer = { id: m.from, x: m.x || 700, y: m.y || 1060, phase: 0, bubble: "", bubbleUntil: 0 };
        peers.set(m.from, peer);
      }
      Object.assign(peer, { name: clean(m.name, 18) || "Courier", hue: +m.hue || 0,
        tx: m.x, ty: m.y, face: m.face || 1, riding: !!m.riding,
        angle: m.angle || 0, carrying: !!m.carrying, delivered: m.delivered || 0,
        seen: performance.now() });
      if (isNew) {
        addLine("sys", "", "🌐 " + peer.name + " joined the island (" + (peers.size + 1) + " couriers online)");
        ARUNIKA.unlock("online-friend");
        ARUNIKA.sfx && ARUNIKA.sfx("discover");
        sendRaw(presence());           // answer so they see us at once
        renderPlayers();
      }
    } else if (m.type === "bye") {
      const peer = peers.get(m.from);
      if (peer) { peers.delete(m.from); addLine("sys", "", "👋 " + peer.name + " left the island"); renderPlayers(); }
    } else if (m.type === "chat") {
      const text = clean(m.text, 240);
      if (!text) return;
      if (m.scope === "dm") {
        if (m.to !== myId) return;     // private: only the addressee reads it
        addLine("dm", clean(m.name, 18), text, m.from);
        openPanel("dm", m.from);
      } else {
        addLine("global", clean(m.name, 18), text, m.from);
        const peer = peers.get(m.from);
        if (peer) { peer.bubble = text; peer.bubbleUntil = performance.now() + 4200; }
        if (!panelOpen) bumpBadge();
      }
      ARUNIKA.sfx && ARUNIKA.sfx("click");
    }
  }

  /* heartbeat presence + prune ghosts */
  setInterval(() => {
    sendRaw(presence());
    const now = performance.now();
    let changed = false;
    for (const [id, peer] of peers)
      if (now - peer.seen > 6000) { peers.delete(id); changed = true; }
    if (changed) renderPlayers();
    updateOnlineChip();
  }, 400);
  window.addEventListener("beforeunload", () => sendRaw({ type: "bye" }));

  /* ---------- WebRTC invite codes (internet P2P, no server) ---------- */
  const b64e = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const b64d = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
  function waitIce(pc) {
    return new Promise((res) => {
      if (pc.iceGatheringState === "complete") return res();
      const t = setTimeout(res, 3000);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === "complete") { clearTimeout(t); res(); }
      };
    });
  }
  function wireDc(dc, pc) {
    const entry = { pc, dc };
    rtcPeers.push(entry);
    dc.onmessage = (e) => onWire(e.data);
    dc.onopen = () => {
      setStatus("🟢 Peer connected — you share the island!");
      sendRaw({ type: "hello", ...presence() });
      ARUNIKA.toast("🌐 Friend connected — say hi in global chat (Enter)!", 4);
    };
    dc.onclose = () => {
      const i = rtcPeers.indexOf(entry); if (i >= 0) rtcPeers.splice(i, 1);
      setStatus("Peer disconnected.");
    };
  }
  function newPc() {
    return new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
  }
  let hostPc = null;
  async function makeInvite() {
    hostPc = newPc();
    wireDc(hostPc.createDataChannel("arunika"), hostPc);
    await hostPc.setLocalDescription(await hostPc.createOffer());
    await waitIce(hostPc);
    return b64e(JSON.stringify(hostPc.localDescription));
  }
  async function acceptInvite(code) {
    const pc = newPc();
    pc.ondatachannel = (e) => wireDc(e.channel, pc);
    await pc.setRemoteDescription(JSON.parse(b64d(code.trim())));
    await pc.setLocalDescription(await pc.createAnswer());
    await waitIce(pc);
    return b64e(JSON.stringify(pc.localDescription));
  }
  async function finishInvite(replyCode) {
    if (!hostPc) throw new Error("Create an invite first");
    await hostPc.setRemoteDescription(JSON.parse(b64d(replyCode.trim())));
  }

  /* ---------- optional WebSocket relay (always-on global) ---------- */
  function connectRelay(url) {
    relayUrl = clean(url, 200);
    if (!/^wss?:\/\//.test(relayUrl)) { setStatus("Relay URL must start with ws:// or wss://"); return; }
    try { if (relay) relay.close(); } catch (e) { /* ignore */ }
    setStatus("Connecting to relay…");
    relay = new WebSocket(relayUrl);
    relay.onopen = () => {
      setStatus("🟢 Relay connected — global island live!");
      try { localStorage.setItem("arunika-relay", relayUrl); } catch (e) { /* ignore */ }
      sendRaw({ type: "hello", ...presence() });
    };
    relay.onmessage = (e) => onWire(e.data);
    relay.onclose = () => setStatus("Relay disconnected.");
    relay.onerror = () => setStatus("Relay connection failed — check the URL/server.");
  }

  /* ---------- chat state ---------- */
  let panelOpen = false, tab = "global", dmTarget = null, unread = 0, lastSent = 0;
  const lines = { global: [], dm: [] };
  function addLine(scope, name, text, fromId) {
    const bucket = scope === "dm" ? lines.dm : lines.global;
    bucket.push({ scope, name, text, fromId, at: Date.now() });
    if (bucket.length > 80) bucket.shift();
    renderLines();
  }
  function sendChat(raw) {
    const text = clean(raw, 240);
    if (!text) return;
    const now = performance.now();
    if (now - lastSent < 350) return;            // gentle anti-spam
    lastSent = now;
    const w = text.match(/^\/w\s+(\S+)\s+(.+)$/i);
    if (w) {
      const target = [...peers.values()].find((p) => p.name.toLowerCase() === w[1].toLowerCase());
      if (!target) { addLine("sys", "", "No online courier named " + w[1] + " — check the Online tab."); return; }
      return sendDm(target.id, w[2]);
    }
    if (tab === "dm" && dmTarget) return sendDm(dmTarget, text);
    sendRaw({ type: "chat", scope: "global", text });
    addLine("global", myName + " (you)", text, myId);
    ownBubble = text; ownBubbleUntil = performance.now() + 4200;
    ARUNIKA.unlock("chatter");
  }
  function sendDm(toId, text) {
    const peer = peers.get(toId);
    sendRaw({ type: "chat", scope: "dm", to: toId, text: clean(text, 240) });
    addLine("dm", "→ " + (peer ? peer.name : "courier"), clean(text, 240), myId);
    ARUNIKA.unlock("whisper");
  }
  let ownBubble = "", ownBubbleUntil = 0;

  /* ---------- UI (injected; no framework, textContent only) ---------- */
  const css = document.createElement("style");
  css.textContent = `
    #chatBtn{position:fixed;left:14px;bottom:118px;z-index:30;border:2px solid rgba(255,248,231,.6);
      background:rgba(8,40,32,.78);color:#fff8e7;border-radius:999px;padding:9px 15px;
      font:700 14px system-ui,sans-serif;cursor:pointer}
    #chatBtn .badge{background:#e53935;border-radius:999px;padding:0 7px;margin-left:6px;display:none}
    #chatPanel{position:fixed;left:14px;bottom:166px;z-index:30;width:min(380px,94vw);
      background:rgba(6,32,26,.94);border:2px solid rgba(255,213,79,.55);border-radius:16px;
      color:#fff8e7;font:14px/1.45 system-ui,sans-serif;display:none;overflow:hidden}
    #chatPanel.open{display:block}
    #chatTabs{display:flex;gap:4px;padding:8px 8px 0}
    #chatTabs button{flex:1;border:0;border-radius:9px 9px 0 0;padding:8px 4px;cursor:pointer;
      background:rgba(255,248,231,.14);color:#fff8e7;font:700 13px system-ui,sans-serif}
    #chatTabs button.on{background:rgba(255,213,79,.9);color:#123524}
    #chatLines{height:190px;overflow-y:auto;padding:10px 12px}
    #chatLines .sys{opacity:.75;font-style:italic}
    #chatLines .who{font-weight:800;cursor:pointer;text-decoration:underline dotted}
    #chatLines .dmLine{color:#ffd9ec}
    #chatRow{display:flex;gap:6px;padding:8px}
    #chatInput{flex:1;border-radius:10px;border:1px solid rgba(255,248,231,.4);
      background:rgba(255,255,255,.1);color:#fff;padding:9px;font:14px system-ui,sans-serif;min-width:0}
    #chatSend,#chatPanel .act{border:0;border-radius:10px;background:#ffd54f;color:#123524;
      font:800 13px system-ui,sans-serif;padding:9px 12px;cursor:pointer}
    #onlinePane{padding:10px 12px;display:none;max-height:300px;overflow-y:auto}
    #onlinePane textarea,#onlinePane input{width:100%;box-sizing:border-box;border-radius:9px;
      border:1px solid rgba(255,248,231,.4);background:rgba(255,255,255,.1);color:#fff;
      padding:8px;font:12px monospace;margin:5px 0}
    #onlinePane .act{margin:3px 3px 3px 0}
    .playerRow{display:flex;justify-content:space-between;align-items:center;padding:4px 0}
    .dot{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:7px}
    #chatStatus{padding:0 12px 8px;font-size:12px;opacity:.85}`;
  document.head.appendChild(css);
  const wrap = document.createElement("div");
  wrap.innerHTML = `
    <button id="chatBtn">💬 Chat · 🌐 <span id="onlineCount">1</span><span class="badge" id="chatBadge">0</span></button>
    <div id="chatPanel">
      <div id="chatTabs">
        <button data-tab="global" class="on">🌍 Global</button>
        <button data-tab="dm">✉️ Private</button>
        <button data-tab="online">🌐 Online</button>
      </div>
      <div id="chatLines"></div>
      <div id="onlinePane">
        <div id="playerList"></div>
        <hr>
        <label>Your courier name <input id="nameInput" maxlength="18"></label>
        <button class="act" id="saveName">Save name</button>
        <hr>
        <b>Play with a friend online (no server):</b>
        <button class="act" id="makeInvite">1. Create invite code</button>
        <textarea id="inviteOut" rows="3" readonly placeholder="Invite code appears here — send it to your friend"></textarea>
        <textarea id="inviteIn" rows="3" placeholder="Friend? Paste their invite code here"></textarea>
        <button class="act" id="acceptInvite">2. Join with invite → get reply code</button>
        <textarea id="replyIn" rows="3" placeholder="Host? Paste your friend's reply code here"></textarea>
        <button class="act" id="finishInvite">3. Connect</button>
        <hr>
        <b>Always-on global relay (optional):</b>
        <input id="relayInput" placeholder="wss://your-server.example">
        <button class="act" id="connectRelay">Connect relay</button>
        <div style="font-size:12px;opacity:.8">Same-device tabs join automatically. A relay (server/relay.mjs on a VPS) makes one global island for everyone.</div>
      </div>
      <div id="chatStatus"></div>
      <div id="chatRow">
        <input id="chatInput" maxlength="240" placeholder="Message… (/w Name hi = private)">
        <button id="chatSend">Send</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  const panel = $("chatPanel"), input = $("chatInput");
  $("nameInput").value = myName;
  try { $("relayInput").value = localStorage.getItem("arunika-relay") || ""; } catch (e) { /* ignore */ }

  function setStatus(s) { $("chatStatus").textContent = s; }
  function updateOnlineChip() { $("onlineCount").textContent = String(peers.size + 1); }
  function bumpBadge() {
    unread++;
    const b = $("chatBadge"); b.textContent = String(unread); b.style.display = "inline-block";
  }
  function openPanel(which, dmId) {
    panelOpen = true; panel.classList.add("open");
    unread = 0; $("chatBadge").style.display = "none";
    if (which) switchTab(which);
    if (dmId) { dmTarget = dmId; switchTab("dm"); }
    renderLines(); renderPlayers();
  }
  function closePanel() { panelOpen = false; panel.classList.remove("open"); input.blur(); }
  function switchTab(t) {
    tab = t;
    document.querySelectorAll("#chatTabs button").forEach((b) =>
      b.classList.toggle("on", b.dataset.tab === t));
    $("onlinePane").style.display = t === "online" ? "block" : "none";
    $("chatLines").style.display = t === "online" ? "none" : "block";
    $("chatRow").style.display = t === "online" ? "none" : "flex";
    input.placeholder = t === "dm"
      ? (dmTarget && peers.get(dmTarget) ? "Private to " + peers.get(dmTarget).name + "…" : "Click a player name first, or /w Name hi")
      : "Global message… (/w Name hi = private)";
    renderLines(); renderPlayers();
  }
  document.querySelectorAll("#chatTabs button").forEach((b) =>
    b.addEventListener("click", () => switchTab(b.dataset.tab)));
  $("chatBtn").addEventListener("click", () => panelOpen ? closePanel() : openPanel("global"));
  function renderLines() {
    const box = $("chatLines"); if (!box) return;
    box.textContent = "";
    const list = tab === "dm" ? lines.dm : lines.global;
    if (!list.length) {
      const d = document.createElement("div"); d.className = "sys";
      d.textContent = tab === "dm"
        ? "No private messages yet. Click a courier's name to whisper."
        : "Global chat — everyone on the island reads this. Open another tab or invite a friend (Online tab) to play together!";
      box.appendChild(d);
    }
    for (const l of list) {
      const d = document.createElement("div");
      if (l.scope === "sys") { d.className = "sys"; d.textContent = l.text; }
      else {
        if (l.scope === "dm") d.className = "dmLine";
        const who = document.createElement("span"); who.className = "who";
        who.textContent = l.name + ": ";
        if (l.fromId && l.fromId !== myId)
          who.title = "Click for private chat";
        who.addEventListener("click", () => {
          if (l.fromId && l.fromId !== myId) openPanel("dm", l.fromId);
        });
        d.appendChild(who);
        d.appendChild(document.createTextNode(l.text));
      }
      box.appendChild(d);
    }
    box.scrollTop = box.scrollHeight;
  }
  function renderPlayers() {
    const box = $("playerList"); if (!box) return;
    box.textContent = "";
    const head = document.createElement("b");
    head.textContent = "Couriers online (" + (peers.size + 1) + ")";
    box.appendChild(head);
    const row = (name, hue, id, note) => {
      const d = document.createElement("div"); d.className = "playerRow";
      const left = document.createElement("span");
      const dot = document.createElement("span"); dot.className = "dot";
      dot.style.background = "hsl(" + hue + ",65%,55%)";
      left.appendChild(dot);
      left.appendChild(document.createTextNode(name + (note ? " · " + note : "")));
      d.appendChild(left);
      if (id) {
        const b = document.createElement("button"); b.className = "act"; b.textContent = "✉️ DM";
        b.addEventListener("click", () => openPanel("dm", id));
        d.appendChild(b);
      }
      box.appendChild(d);
    };
    row(myName, myHue, null, "you");
    for (const p of peers.values())
      row(p.name, p.hue, p.id, p.delivered + " delivered");
    updateOnlineChip();
  }
  function submitChat() { sendChat(input.value); input.value = ""; input.focus(); }
  $("chatSend").addEventListener("click", submitChat);
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();                       // typing must not drive the scooter
    if (e.key === "Enter") submitChat();
    if (e.key === "Escape") closePanel();
  });
  input.addEventListener("keyup", (e) => e.stopPropagation());
  document.querySelectorAll("#onlinePane input, #onlinePane textarea").forEach((el) => {
    el.addEventListener("keydown", (e) => e.stopPropagation());
    el.addEventListener("keyup", (e) => e.stopPropagation());
  });
  window.addEventListener("keydown", (e) => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === "Enter") { e.preventDefault(); openPanel("global"); input.focus(); }
  });
  $("saveName").addEventListener("click", () => {
    myName = clean($("nameInput").value, 18) || myName;
    $("nameInput").value = myName; saveIdentity(); sendRaw(presence()); renderPlayers();
    setStatus("Name saved: " + myName);
  });
  $("makeInvite").addEventListener("click", async () => {
    setStatus("Creating invite…");
    try { $("inviteOut").value = await makeInvite(); $("inviteOut").select();
      setStatus("Send this invite to your friend, then paste their reply below."); }
    catch (e) { setStatus("Invite failed: " + e.message); }
  });
  $("acceptInvite").addEventListener("click", async () => {
    setStatus("Joining…");
    try { $("inviteOut").value = await acceptInvite($("inviteIn").value); $("inviteOut").select();
      setStatus("Send this reply code back to your friend — then you're connected."); }
    catch (e) { setStatus("Join failed — check the invite code."); }
  });
  $("finishInvite").addEventListener("click", async () => {
    try { await finishInvite($("replyIn").value); setStatus("Connecting…"); }
    catch (e) { setStatus("Connect failed — check the reply code."); }
  });
  $("connectRelay").addEventListener("click", () => connectRelay($("relayInput").value));
  const relayParam = new URLSearchParams(location.search).get("relay");
  if (relayParam) connectRelay(relayParam);

  addLine("sys", "", "💬 Global chat ready. Enter opens chat; Online tab invites friends. Other tabs of this game join automatically.");
  renderPlayers(); updateOnlineChip();

  /* ---------- draw remote couriers in the world ---------- */
  function bubble(x, y, text) {
    const s = project(x, y);
    ctx.font = "600 13px system-ui, sans-serif";
    const w = Math.min(230, ctx.measureText(text).width + 24);
    ctx.fillStyle = "rgba(255,255,255,.96)";
    ARUNIKA.rr(s.x - w / 2, s.y - 128, w, 28, 10); ctx.fill();
    ctx.fillStyle = "#263238"; ctx.textAlign = "center";
    ctx.fillText(text.length > 34 ? text.slice(0, 33) + "…" : text, s.x, s.y - 109);
  }
  const origDraw = ARUNIKA.drawWorld;
  ARUNIKA.drawWorld = function () {
    origDraw();
    const now = performance.now();
    for (const peer of peers.values()) {
      if (peer.tx != null) {           // smooth interpolation between heartbeats
        peer.x += (peer.tx - peer.x) * 0.18;
        peer.y += (peer.ty - peer.y) * 0.18;
        peer.phase += Math.hypot(peer.tx - peer.x, peer.ty - peer.y) * 0.02;
      }
      if (peer.riding) drawScooter(peer.x, peer.y + 4, peer.angle);
      drawPerson(peer.x, peer.y - (peer.riding ? 15 : 0),
                 "hsl(" + peer.hue + ",60%,52%)", peer.face,
                 peer.riding ? 0 : peer.phase, false, peer.name);
      if (peer.carrying) {
        const s = project(peer.x, peer.y);
        ctx.font = "22px system-ui"; ctx.textAlign = "center";
        ctx.fillText("📦", s.x + 24, s.y - 48);
      }
      if (peer.bubble && now < peer.bubbleUntil) bubble(peer.x, peer.y, peer.bubble);
    }
    if (ownBubble && now < ownBubbleUntil) bubble(S.player.x, S.player.y, ownBubble);
  };

  /* test/debug surface (also handy for the relay operator) */
  ARUNIKA.online = { peers, sendChat, openPanel, get id() { return myId; },
                     get name() { return myName; }, connectRelay };
})();
