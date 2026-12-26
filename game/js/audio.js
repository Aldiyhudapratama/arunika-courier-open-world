"use strict";
/* ============================================================
   audio.js — procedural WebAudio, no audio files:
   pickup/delivery chimes, discovery sparkle, scooter engine
   hum, and an adaptive island soundtrack. The music is a
   lookahead-scheduled pentatonic loop (melody pluck, bass,
   chord arpeggio, soft shaker/kick) whose mood follows the
   day: morning / market midday / golden hour / lantern
   night / rainy ride, a touch faster while riding fast.
   Starts on the first key or click (browser autoplay rules).
   O toggles music, I cycles Auto -> 3 named tracks, N is the
   master sound switch. Preference persists in localStorage.
   ============================================================ */

let audioCtx = null, engineOsc = null, engineGain = null, soundOn = true;
let musicGain = null, noiseBuf = null, musicTimer = null;
let musicOn = true, musicTrack = 0;      // 0 = Auto (adaptive)
let musicStep = 0, musicNextAt = 0, musicBar = 0, musicNotes = 0;
let musicMood = "Island Morning";
try {
  const saved = JSON.parse(localStorage.getItem("arunika-music") || "{}");
  if (saved.on === false) musicOn = false;
  if (saved.track >= 0 && saved.track <= 3) musicTrack = saved.track;
} catch (err) { /* private mode: defaults are fine */ }
function saveMusicPref() {
  try { localStorage.setItem("arunika-music",
    JSON.stringify({ on: musicOn, track: musicTrack })); } catch (err) {}
}
if (typeof ACHIEVEMENTS !== "undefined" &&
    !ACHIEVEMENTS.some((a) => a.id === "island-dj"))
  ACHIEVEMENTS.push({ id: "island-dj", icon: "🎵", name: "Island DJ",
                      desc: "Change the island soundtrack track (I)" });

/* Named tracks; Auto picks one of these moods by clock/weather. */
const MUSIC_TRACKS = [
  { name: "Auto",           root: 60, bpm: 96,  minor: false, wave: "triangle", density: 0.75 },
  { name: "Island Morning", root: 60, bpm: 96,  minor: false, wave: "triangle", density: 0.75 },
  { name: "Market Groove",  root: 62, bpm: 114, minor: false, wave: "square",   density: 1 },
  { name: "Lantern Night",  root: 57, bpm: 74,  minor: true,  wave: "sine",     density: 0.45 },
];
function autoMood() {
  const st = ARUNIKA.state, c = st.clock;
  if (ARUNIKA.raining && ARUNIKA.raining())
    return { name: "Rainy Ride", root: 59, bpm: 82, minor: true, wave: "sine", density: 0.55 };
  if (c > 0.84 || c < 0.22) return MUSIC_TRACKS[3];
  if (c >= 0.68) return { name: "Golden Hour", root: 65, bpm: 88, minor: false, wave: "triangle", density: 0.65 };
  if (c >= 0.42) return MUSIC_TRACKS[2];
  return MUSIC_TRACKS[1];
}
function currentTrack() {
  const t = musicTrack === 0 ? autoMood() : MUSIC_TRACKS[musicTrack];
  musicMood = t.name;
  return t;
}
function musicLabel() {
  if (!musicOn) return "🔇 Music off (O)";
  return "🎵 " + (musicTrack === 0 ? "Auto · " + musicMood : MUSIC_TRACKS[musicTrack].name);
}
ARUNIKA.musicLabel = musicLabel;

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
    /* music bus: one gain to duck for pause/journal/hidden tab */
    musicGain = audioCtx.createGain();
    musicGain.gain.value = 0;
    const soft = audioCtx.createBiquadFilter();
    soft.type = "lowpass"; soft.frequency.value = 5200;
    musicGain.connect(soft).connect(audioCtx.destination);
    noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    musicNextAt = audioCtx.currentTime + 0.08;
    musicTimer = setInterval(scheduleMusic, 90);
    scheduleMusic();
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

/* ---------- adaptive soundtrack scheduler ---------- */
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
/* Melody phrases in pentatonic scale degrees (-1 = rest), one per bar,
   rotating so the loop breathes instead of repeating one line. */
const MELODY = [
  [0, -1, 2, -1, 4, -1, 3, 2],
  [4, -1, 3, 2, 1, -1, 2, -1],
  [2, -1, 4, -1, 5, 4, 3, -1],
  [1, -1, 2, 3, 2, -1, 0, -1],
];
function musicNote(midi, at, dur, type, vol) {
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.value = midiHz(midi);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(musicGain);
  o.start(at); o.stop(at + dur + 0.05);
  musicNotes++;
}
function musicNoise(at, dur, vol, freq) {
  const src = audioCtx.createBufferSource(), g = audioCtx.createGain();
  const hp = audioCtx.createBiquadFilter();
  src.buffer = noiseBuf; hp.type = "highpass"; hp.frequency.value = freq;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(hp).connect(g).connect(musicGain);
  src.start(at, Math.random() * 0.3); src.stop(at + dur + 0.02);
  musicNotes++;
}
function scheduleStep(step, at) {
  const t = currentTrack();
  const st = ARUNIKA.state;
  const speed = Math.hypot(st.player.vx, st.player.vy);
  const bpm = t.bpm + (st.riding && speed > 250 ? 8 : 0);
  const stepDur = 60 / bpm / 2;                    // eighth notes
  const bar = Math.floor(step / 8), beat = step % 8;
  /* I–V–vi–IV (major) / i–VI–III–VII (minor), one chord per bar */
  const prog = t.minor ? [0, 8, 3, 10] : [0, 7, 9, 5];
  const chord = t.root + prog[bar % 4];
  const scale = t.minor ? [0, 3, 5, 7, 10, 12] : [0, 2, 4, 7, 9, 12];
  if (beat === 0 || beat === 4)                    // bass root
    musicNote(chord - 12, at, stepDur * 3.4, "triangle", 0.075);
  if (beat % 2 === 0)                              // chord arpeggio pluck
    musicNote(chord + [12, 16, 19, 16][beat / 2] - (t.minor && beat === 2 ? 1 : 0),
              at, stepDur * 1.7, "triangle", 0.028);
  const deg = MELODY[bar % 4][beat];
  if (deg >= 0 && (beat % 2 === 0 || t.density > 0.8))
    musicNote(t.root + 12 + scale[deg], at, stepDur * 2.6, t.wave,
              t.wave === "square" ? 0.02 : 0.045);
  if (t.density >= 1 && (beat === 0 || beat === 4)) // market kick
    musicNote(43, at, 0.16, "sine", 0.11);
  if (beat % 2 === 1 && t.density > 0.5)           // shaker offbeat
    musicNoise(at, 0.05, 0.012 * t.density, 6500);
  if (t.minor && beat === 6)                       // night rain-soft wash
    musicNoise(at, stepDur * 2, 0.008, 2400);
  return stepDur;
}
function scheduleMusic() {
  if (!audioCtx || !musicGain) return;
  if (musicNextAt < audioCtx.currentTime - 0.2)
    musicNextAt = audioCtx.currentTime + 0.06;     // tab was asleep: resync
  while (musicNextAt < audioCtx.currentTime + 0.28) {
    musicNextAt += scheduleStep(musicStep, musicNextAt);
    musicStep++;
    musicBar = Math.floor(musicStep / 8);
  }
}
function toggleMusic() {
  musicOn = !musicOn; saveMusicPref();
  ARUNIKA.audioUnlock && ARUNIKA.audioUnlock();
  ARUNIKA.toast(musicOn ? "🎵 Music on — " + musicLabel().slice(2) + " (I = track)"
                        : "🔇 Music off (O to resume)", 2.4);
  syncMusicButtons();
}
function cycleMusic() {
  musicTrack = (musicTrack + 1) % MUSIC_TRACKS.length;
  musicOn = true; saveMusicPref();
  ARUNIKA.audioUnlock && ARUNIKA.audioUnlock();
  currentTrack();
  ARUNIKA.toast("🎵 Track: " + musicLabel().slice(2), 2.4);
  ARUNIKA.unlock && ARUNIKA.unlock("island-dj");
  syncMusicButtons();
}
ARUNIKA.toggleMusic = toggleMusic;
ARUNIKA.cycleMusic = cycleMusic;
ARUNIKA.music = {
  toggle: toggleMusic, cycle: cycleMusic, label: musicLabel,
  get on() { return musicOn; },
  get track() { return musicTrack; },
  get mood() { return musicMood; },
  get step() { return musicStep; },
  get bar() { return musicBar; },
  get notes() { return musicNotes; },
  get playing() { return !!(audioCtx && musicGain && musicOn && soundOn); },
};
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "o") toggleMusic();
  if (k === "i") cycleMusic();
});
function syncMusicButtons() {
  const b = document.getElementById("btnMusic");
  if (b) b.textContent = musicOn ? "♪" : "✕♪";
}
(function bindMusicButtons() {
  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => {
      el.classList.add("on"); fn(); e.preventDefault();
    });
    const release = () => el.classList.remove("on");
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("pointerleave", release);
  };
  bind("btnMusic", toggleMusic);
  bind("btnTrack", cycleMusic);
  syncMusicButtons();
})();

function toggleSound() {
  soundOn = !soundOn;
  if (engineGain) engineGain.gain.value = 0;
  ARUNIKA.toast(soundOn ? "🔊 Sound on" : "🔇 Sound off (N)", 1.6);
  if (soundOn) audioUnlock();
}
ARUNIKA.toggleSound = toggleSound;

/* Engine hum follows scooter speed; music ducks for pause,
   journal, hidden tab. Called every frame from main.js. */
function updateEngine() {
  if (!audioCtx || !engineOsc) return;
  const p = ARUNIKA.state.player;
  const speed = Math.hypot(p.vx, p.vy);
  const st = ARUNIKA.state;
  const target = soundOn && st.riding && !st.paused && !st.finished && !document.hidden
    ? 0.028 + speed / 9000 : 0;
  engineGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.12);
  engineOsc.frequency.setTargetAtTime(58 + speed * 0.24, audioCtx.currentTime, 0.1);
  if (musicGain) {
    const duck = !musicOn || !soundOn || st.paused || document.hidden ? 0
      : st.journal ? 0.22 : st.finished ? 0.5 : 0.9;
    musicGain.gain.setTargetAtTime(duck, audioCtx.currentTime, 0.25);
  }
}
ARUNIKA.updateEngine = updateEngine;
