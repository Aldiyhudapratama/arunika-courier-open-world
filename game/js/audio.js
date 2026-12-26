"use strict";
/* ============================================================
   audio.js — procedural WebAudio: pickup/delivery chimes,
   discovery sparkle, scooter engine hum. No audio files,
   starts on the first key or click, N toggles sound.
   ============================================================ */

let audioCtx = null, engineOsc = null, engineGain = null, soundOn = true;

function audioUnlock() {
  if (audioCtx) { if (audioCtx.state === "suspended") audioCtx.resume(); return; }
  if (!soundOn) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audioCtx.createOscillator();
    engineGain = audioCtx.createGain();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 62;
    engineGain.gain.value = 0;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    engineOsc.connect(filter).connect(engineGain).connect(audioCtx.destination);
    engineOsc.start();
  } catch (err) { audioCtx = null; }
}
ARUNIKA.audioUnlock = audioUnlock;

function tone(freq, at, dur, type, vol) {
  if (!audioCtx || !soundOn) return;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type || "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.12, audioCtx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + at + dur);
  o.connect(g).connect(audioCtx.destination);
  o.start(audioCtx.currentTime + at);
  o.stop(audioCtx.currentTime + at + dur + 0.05);
}

const SFX_NOTES = {
  click:    [[660, 0, 0.09]],
  pickup:   [[523, 0, 0.14], [784, 0.09, 0.18]],
  deliver:  [[523, 0, 0.16], [659, 0.1, 0.16], [784, 0.2, 0.24], [1047, 0.32, 0.34]],
  star:     [[880, 0, 0.12], [1175, 0.07, 0.16]],
  discover: [[659, 0, 0.16], [880, 0.1, 0.16], [1109, 0.2, 0.22], [1319, 0.3, 0.4]],
  mount:    [[196, 0, 0.16, "triangle", 0.16], [294, 0.1, 0.2, "triangle", 0.14]],
};
function sfx(name) {
  for (const [f, at, dur, type, vol] of SFX_NOTES[name] || []) tone(f, at, dur, type, vol);
}
ARUNIKA.sfx = sfx;

function toggleSound() {
  soundOn = !soundOn;
  if (engineGain) engineGain.gain.value = 0;
  ARUNIKA.toast(soundOn ? "🔊 Sound on" : "🔇 Sound off (N)", 1.6);
  if (soundOn) audioUnlock();
}
ARUNIKA.toggleSound = toggleSound;

/* Engine hum follows scooter speed; called every frame. */
function updateEngine() {
  if (!audioCtx || !engineOsc) return;
  const p = ARUNIKA.state.player;
  const speed = Math.hypot(p.vx, p.vy);
  const st = ARUNIKA.state;
  const target = soundOn && st.riding && !st.paused && !st.finished && !document.hidden
    ? 0.028 + speed / 9000 : 0;
  engineGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.12);
  engineOsc.frequency.setTargetAtTime(58 + speed * 0.24, audioCtx.currentTime, 0.1);
}
ARUNIKA.updateEngine = updateEngine;
