// Web Audio playback of the original XACT sound cues.
// Volumes are XACT's (1/100 dB). "single" cues allow one instance at a time, matching the
// original, which calls PlayCue every frame for the engine and rain loops.
const CUES = {
  squash: { file: "squash", vol: -980 },
  bang: { file: "bang", vol: 20 },
  gun2: { file: "gun2", vol: -1200 },
  levelup: { file: "levelup", vol: -370 },
  happygame: { file: "ingame", vol: 240, loop: true },
  happymenu: { file: "happymenu", vol: -20, loop: true },
  rev: { file: "rev", vol: -550, single: true },
  moving: { file: "moving", vol: -1500, single: true },
  tank: { file: "tank", vol: -550, single: true },
  rain: { file: "rain", vol: -1040, single: true },
  kinetic: { file: "v_kinetic", vol: 220 },
  life: { file: "v_life", vol: 240 },
  power: { file: "v_power", vol: 460 },
  speedboost: { file: "v_speedboost", vol: 40 },
  tactics: { file: "v_tactics", vol: 280 },
  "upgrade 2": { file: "v_upgrade", vol: -400 },
  zombiechickens: { file: "v_zombiechickens", vol: -170 },
  bonuspoints: { file: "v_bonuspoints", vol: 60 },
  thunder: { file: "thunder", vol: -170 },
  c0: { file: "c0", vol: -1200 },
  c2: { file: "c2", vol: -1200 },
  c3: { file: "c3", vol: -1200 },
  c4: { file: "c4", vol: -1200 },
  c5: { file: "c5", vol: -1200 },
  t0: { file: "t0", vol: -1200 },
  t1: { file: "t1", vol: -1200 },
  pickup: { file: "pickup", vol: 0 },
  upgrade: { file: "upgrade", vol: 100 },
};

const AudioCtx = window.AudioContext || window.webkitAudioContext;
const ctx = AudioCtx ? new AudioCtx() : null;
const master = ctx ? ctx.createGain() : null;
if (master) {
  master.gain.value = 0.8;
  master.connect(ctx.destination);
}
const buffers = {};
const playing = {}; // cue name -> live instance count

async function loadSound(file) {
  if (!ctx || buffers[file]) return;
  try {
    const data = await (await fetch(`assets/snd/${file}.mp3`)).arrayBuffer();
    buffers[file] = await new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject));
  } catch (e) {
    console.warn("Sound failed to load:", file, e);
  }
}

export const loadAllSounds = () => Promise.all(Object.values(CUES).map((c) => loadSound(c.file)));

export function resumeAudio() {
  if (ctx && ctx.state === "suspended") ctx.resume();
}

export function playCue(name) {
  const cue = CUES[name];
  if (!ctx || !cue || !buffers[cue.file]) return null;
  if (cue.single && playing[name] > 0) return null;
  const src = ctx.createBufferSource();
  src.buffer = buffers[cue.file];
  src.loop = !!cue.loop;
  const gain = ctx.createGain();
  gain.gain.value = Math.pow(10, cue.vol / 2000);
  src.connect(gain).connect(master);
  playing[name] = (playing[name] || 0) + 1;
  src.onended = () => { playing[name]--; };
  src.start();
  return { name, stop: () => { try { src.stop(); } catch (e) { /* already stopped */ } } };
}

let music = null;
export function playMusic(name) {
  if (music && music.name === name) return;
  if (music) music.stop();
  music = playCue(name);
}
export const musicPlaying = () => !!music;
