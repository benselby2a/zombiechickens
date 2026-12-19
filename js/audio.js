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
  rev: { file: "rev", vol: -1100, single: true },
  moving: { file: "moving", vol: -2100, single: true },
  tank: { file: "tank", vol: -1650, single: true }, // idle loop, see setEngine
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
  siren: { file: "siren", vol: -600 },
  pickup: { file: "pickup", vol: 0 },
  upgrade: { file: "upgrade", vol: 100 },
};

import { load, save } from "./storage.js";

const AudioCtx = window.AudioContext || window.webkitAudioContext;
const ctx = AudioCtx ? new AudioCtx() : null;
const master = ctx ? ctx.createGain() : null;
let volume = Math.min(1, Math.max(0, Number(load("volume", 0.8)) || 0));
let muted = load("muted", false);
if (master) {
  master.gain.value = muted ? 0 : volume;
  master.connect(ctx.destination);
}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  save("muted", muted);
  if (master) master.gain.value = muted ? 0 : volume;
}
export const getVolume = () => volume;
// Master volume in steps of 10%; changing it also unmutes so the change is audible.
export function nudgeVolume(delta) {
  volume = Math.min(1, Math.max(0, Math.round((volume + delta) * 10) / 10));
  save("volume", volume);
  if (delta > 0 && muted) { muted = false; save("muted", false); }
  if (master) master.gain.value = muted ? 0 : volume;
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

// Effects load before the game starts; the two long music tracks load afterwards in the background.
export const loadEffects = () => Promise.all(Object.values(CUES).filter((c) => !c.loop).map((c) => loadSound(c.file)));
export const loadMusic = () => Promise.all(Object.values(CUES).filter((c) => c.loop).map((c) => loadSound(c.file)));

// iPhone notes: Web Audio is silenced by the ring/silent switch unless the page counts as "playback"
// audio, and iOS suspends it (or reports "interrupted") after calls, notifications and app switches;
// it only lets a page restart audio from inside a touch. So: ask for the playback session, keep a
// silent <audio> element going (the long-standing trick that also bypasses the silent switch), and
// try to resume on every touch, on return to the page, and every couple of seconds while playing.
try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* not supported */ }

let keepAlive = null;
function silentWavUrl() {
  const n = 8000, bytes = new Uint8Array(44 + n);
  const dv = new DataView(bytes.buffer);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) bytes[o + i] = t.charCodeAt(i); };
  str(0, "RIFF"); dv.setUint32(4, 36 + n, true); str(8, "WAVE"); str(12, "fmt ");
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true);
  str(36, "data"); dv.setUint32(40, n, true); bytes.fill(128, 44); // 8-bit silence
  return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
}
function playKeepAlive() {
  try {
    if (!keepAlive) {
      keepAlive = new Audio(silentWavUrl());
      keepAlive.loop = true;
      keepAlive.setAttribute("playsinline", "");
    }
    if (keepAlive.paused) keepAlive.play().catch(() => {});
  } catch (e) { /* optional */ }
}

export function resumeAudio() {
  if (document.hidden) return; // stay quiet (and off the battery) while the page is not visible
  if (ctx && ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {});
  playKeepAlive();
}
if (ctx) {
  ctx.onstatechange = () => { if (ctx.state !== "running") setTimeout(resumeAudio, 250); };
  for (const ev of ["visibilitychange", "focus", "pageshow", "pointerdown", "pointerup", "keydown", "touchstart", "touchend", "click"]) {
    window.addEventListener(ev, resumeAudio, { passive: true });
  }
}
// Stops the audio hardware while the page is hidden; resumeAudio brings it back.
export function suspendAudio() {
  if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
  if (keepAlive) keepAlive.pause();
}
if (ctx) {
  ctx.onstatechange = () => { if (ctx.state !== "running") setTimeout(resumeAudio, 250); };
  for (const ev of ["visibilitychange", "focus", "pageshow", "pointerdown", "keydown", "touchend"]) {
    window.addEventListener(ev, resumeAudio, { passive: true });
  }
}

export function playCue(name, vary = 0) { // vary: random pitch spread so repeats do not sound identical
  const cue = CUES[name];
  if (!ctx || !cue || !buffers[cue.file]) return null;
  if (ctx.state !== "running") resumeAudio();
  if (cue.single && playing[name] > 0) return null;
  const src = ctx.createBufferSource();
  src.buffer = buffers[cue.file];
  src.loop = !!cue.loop;
  if (vary) src.playbackRate.value = 1 + (Math.random() - 0.5) * vary * 2;
  const gain = ctx.createGain();
  gain.gain.value = Math.pow(10, cue.vol / 2000);
  src.connect(gain).connect(master);
  playing[name] = (playing[name] || 0) + 1;
  src.onended = () => { playing[name]--; };
  src.start();
  return { name, stop: () => { try { src.stop(); } catch (e) { /* already stopped */ } } };
}

// Safe to call every update: does nothing while that track is playing, and starts it as soon as
// its file has finished loading (playCue returns null until then).
let music = null;
export function playMusic(name) {
  if (music && music.name === name) return;
  if (music) music.stop();
  music = playCue(name);
}

// ---------------------------------------------------------------- haunting intro soundscape
// Synthesised (no sample files): a low shivering drone, wind swells, a mournful two-note whine
// and a deep boom on "WE WERE WRONG" (5.6 s in). Fades out as the scope opens (about 7.6 s).
export function playHaunt() {
  if (!ctx) return null;
  resumeAudio();
  const t0 = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(master);
  const nodes = [];
  const track = (n) => { nodes.push(n); return n; };
  const env = (g, pts) => { g.gain.setValueAtTime(0.0001, t0); for (const [t, v] of pts) g.gain.linearRampToValueAtTime(Math.max(v, 0.0001), t0 + t); };

  // drone: two slightly detuned saws, low-passed, with a slow swell
  const dg = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 180;
  for (const f of [55, 55.8, 82.5]) {
    const o = track(ctx.createOscillator());
    o.type = "sawtooth"; o.frequency.value = f; o.connect(lp); o.start(t0);
  }
  lp.connect(dg).connect(out);
  env(dg, [[3.0, 0.16], [5.6, 0.22], [7.2, 0.2], [8.6, 0]]);

  // wind: looped noise through a band-pass that drifts up and down
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const noise = track(ctx.createBufferSource());
  noise.buffer = buf; noise.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass"; bp.Q.value = 2.5; bp.frequency.value = 450;
  const lfo = track(ctx.createOscillator());
  const lfoG = ctx.createGain();
  lfo.frequency.value = 0.35; lfoG.gain.value = 260;
  lfo.connect(lfoG).connect(bp.frequency);
  const wg = ctx.createGain();
  noise.connect(bp).connect(wg).connect(out);
  env(wg, [[2.0, 0.22], [4.2, 0.1], [6.2, 0.3], [8.6, 0]]);
  noise.start(t0); lfo.start(t0);

  // mournful whine: a minor second apart, with vibrato and tremolo
  const wh = ctx.createGain();
  const vib = track(ctx.createOscillator());
  const vibG = ctx.createGain();
  vib.frequency.value = 5; vibG.gain.value = 5;
  vib.connect(vibG);
  for (const f of [622, 659]) {
    const o = track(ctx.createOscillator());
    o.type = "sine"; o.frequency.value = f; vibG.connect(o.frequency); o.connect(wh); o.start(t0 + 1.0);
  }
  wh.connect(out);
  env(wh, [[1.0, 0], [3.2, 0.05], [4.6, 0.02], [7.0, 0.06], [8.6, 0]]);
  vib.start(t0);

  // boom on the red line
  const boom = track(ctx.createOscillator());
  const bg = ctx.createGain();
  boom.type = "sine";
  boom.frequency.setValueAtTime(70, t0 + 5.6);
  boom.frequency.exponentialRampToValueAtTime(28, t0 + 7.2);
  bg.gain.setValueAtTime(0.0001, t0);
  bg.gain.setValueAtTime(0.0001, t0 + 5.58);
  bg.gain.linearRampToValueAtTime(0.7, t0 + 5.7);
  bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 7.8);
  boom.connect(bg).connect(out);
  boom.start(t0);

  const end = t0 + 8.8;
  nodes.forEach((n) => { try { n.stop(end); } catch (e) { /* already scheduled */ } });
  noise.stop(end);
  return {
    stop() { // quick fade, used when the intro is skipped
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0.0001, t + 0.25);
    },
  };
}


// ---------------------------------------------------------------- engine loop
// The idle and driving engine sounds are short clips. Played one after another they click and leave
// gaps, so each is turned into a seamless loop (its tail is cross-faded into its head) and kept
// running, with gains fading between idling, driving and silence.
const loopBuffers = {};
function loopable(name) {
  if (loopBuffers[name]) return loopBuffers[name];
  const src = buffers[CUES[name].file];
  if (!src) return null;
  const fade = Math.floor(src.sampleRate * 0.09);
  const len = src.length - fade;
  const out = ctx.createBuffer(src.numberOfChannels, len, src.sampleRate);
  for (let c = 0; c < src.numberOfChannels; c++) {
    const a = src.getChannelData(c), o = out.getChannelData(c);
    o.set(a.subarray(0, len));
    for (let i = 0; i < fade; i++) { // equal-power blend of the tail into the head
      const k = i / fade;
      o[i] = a[i] * Math.sin(k * Math.PI / 2) + a[len + i] * Math.cos(k * Math.PI / 2);
    }
  }
  return (loopBuffers[name] = out);
}

const engines = {};
function engineLoop(name) {
  if (engines[name]) return engines[name];
  const buf = loopable(name);
  if (!buf) return null;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(gain).connect(master);
  src.start();
  return (engines[name] = { src, gain });
}

// names: the looping cues that should be audible right now ("tank" idling, "moving" driving, "rain"),
// anything else fades out and stops. Safe to call every update.
export function setLoops(names) {
  if (!ctx) return;
  for (const name of ["tank", "moving", "rain"]) {
    const on = names.includes(name);
    let l = engines[name];
    if (!on && !l) continue;
    if (on) l = engineLoop(name);
    if (!l) continue; // its file has not loaded yet
    const target = on ? Math.pow(10, CUES[name].vol / 2000) : 0;
    l.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
    if (!on && !l.stopping) { // let it fade out, then stop it so a silent loop is not left running
      l.stopping = setTimeout(() => {
        if (engines[name] === l && l.gain.gain.value < 0.001) { try { l.src.stop(); } catch (e) { /* stopped */ } delete engines[name]; }
        else l.stopping = null;
      }, 700);
    } else if (on && l.stopping) { clearTimeout(l.stopping); l.stopping = null; }
  }
}

// Warning horn for an incoming surge: two low brassy blasts (synthesised).
export function playHorn() {
  if (!ctx) return;
  resumeAudio();
  const t0 = ctx.currentTime;
  const out = ctx.createGain();
  out.connect(master);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 700;
  lp.connect(out);
  out.gain.setValueAtTime(0.0001, t0);
  for (const s of [0, 0.55]) {
    out.gain.linearRampToValueAtTime(0.0001, t0 + s);
    out.gain.linearRampToValueAtTime(0.3, t0 + s + 0.06);
    out.gain.linearRampToValueAtTime(0.22, t0 + s + 0.4);
    out.gain.linearRampToValueAtTime(0.0001, t0 + s + 0.5);
  }
  for (const f of [110, 110.7, 165]) {
    const o = ctx.createOscillator();
    o.type = "sawtooth"; o.frequency.value = f;
    o.connect(lp); o.start(t0); o.stop(t0 + 1.2);
  }
}
