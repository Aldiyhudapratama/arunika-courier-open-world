// Arunika Courier — optional always-on multiplayer relay.
// The game is fully playable without this (same-device tabs join via
// BroadcastChannel; friends on other devices connect peer-to-peer with
// WebRTC invite codes). Run this on any VPS to make ONE global island
// where every visitor meets without invite codes:
//
//   npm install ws
//   node server/relay.mjs            # listens on PORT (default 8787)
//   # then open the game with ?relay=wss://your-host  (put TLS in front,
//   # e.g. Caddy/Nginx, when the game page itself is served over https)
//
// Protocol: clients send JSON messages (presence/chat/bye); the relay
// rebroadcasts each message to every other connected client. Private
// DMs are addressed by player id and only rendered by the addressee;
// the relay does not store anything.
import { WebSocketServer } from "ws";

const port = +(process.env.PORT || 8787);
const wss = new WebSocketServer({ port, maxPayload: 4096 });
wss.on("connection", (ws) => {
  ws.on("message", (data) => {
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg.type !== "string" || msg.type.length > 20) return;
    const wire = JSON.stringify(msg);
    for (const client of wss.clients)
      if (client !== ws && client.readyState === 1) client.send(wire);
  });
});
console.log("Arunika relay listening on ws://0.0.0.0:" + port);
