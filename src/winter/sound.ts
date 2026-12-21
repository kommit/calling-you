import type { Cue } from "./story";

const files: Record<string, string> = JSON.parse(document.querySelector("#media")?.textContent || "{}");
export const url = (name: string) => files[name] || "./winter/" + name;

let ctx: AudioContext;
let music: GainNode, fx: GainNode;
let current: Cue = "silent",
  source: AudioBufferSourceNode | undefined;
let gain: GainNode | undefined;
let fade = 0,
  ringTimer = 0;
export const tones = ["初雪", "星光", "薄暮"];
let volume = 0.7,
  effects = 0.6,
  mute = false,
  ducked = false;

export function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    music = ctx.createGain();
    fx = ctx.createGain();
    music.connect(ctx.destination);
    fx.connect(ctx.destination);
    mix(volume, effects, mute);
  }
  if (ctx.state === "suspended") void ctx.resume();
}
export function mix(v: number, e: number, m: boolean) {
  volume = v;
  effects = e;
  mute = m;
  if (!ctx) return;
  music.gain.setTargetAtTime(m ? 0 : v * (ducked ? 0.25 : 1), ctx.currentTime, 0.06);
  fx.gain.setTargetAtTime(m ? 0 : e, ctx.currentTime, 0.03);
}
export function duck(active: boolean) {
  if (ducked === active) return;
  ducked = active;
  if (!ctx) return;
  music.gain.setTargetAtTime(mute ? 0 : volume * (ducked ? 0.25 : 1), ctx.currentTime, 0.25);
}
export async function score(cue: Cue) {
  if (!ctx || cue === current) return;
  const ticket = ++fade;
  const t = ctx.currentTime;
  if (source && gain) {
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0, t, cue === "silent" ? 0.18 : 0.49);
    source.stop(t + 2.5);
    source = undefined;
  }
  current = cue;
  if (cue === "silent") return;
  try {
    const audio = await (await fetch(url(cue + ".mp3"))).arrayBuffer();
    const buffer = await ctx.decodeAudioData(audio);
    if (fade !== ticket) return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.4);
    source.connect(gain).connect(music);
    source.start();
  } catch (err) {
    if (fade === ticket) current = "silent";
    console.warn("配乐未能载入", err);
  }
}
function note(hz: number, delay: number, duration: number, level: number, type: OscillatorType = "sine") {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator(),
    envelope = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = hz;
  envelope.gain.setValueAtTime(0, t);
  envelope.gain.linearRampToValueAtTime(level, t + 0.011);
  envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  oscillator.connect(envelope).connect(fx);
  oscillator.start(t);
  oscillator.stop(t + duration + 0.02);
}
function noise(length: number, hz: number, level: number) {
  if (!ctx) return;
  const b = ctx.createBuffer(1, length * ctx.sampleRate, ctx.sampleRate);
  const ch = b.getChannelData(0);
  for (let n = 0; n < ch.length; n++)
    ch[n] = (Math.random() * 2 - 1) * Math.exp((-6 * n) / ch.length) * level;
  const f = ctx.createBiquadFilter(),
    s = ctx.createBufferSource();
  f.type = "bandpass";
  f.frequency.value = hz;
  s.buffer = b;
  s.connect(f).connect(fx);
  s.start();
}
export function effect(id = "page") {
  switch (id) {
    case "page":
      noise(0.15, 1600, 0.06);
      break;
    case "tick":
      noise(0.12, 3300, 0.32);
      note(920, 0, 0.09, 0.09);
      break;
    case "crash":
      noise(1.9, 170, 0.98);
      noise(1.4, 3400, 0.27);
      note(51, 0.01, 2.8, 0.34);
      break;
    case "beep":
      note(850, 0, 0.18, 0.17);
      note(850, 0.23, 0.18, 0.17);
      break;
    case "hang":
      for (let n = 0; n < 2; n++) note(425, n * 0.64, 0.57, 0.14);
      break;
    case "tape":
      noise(0.2, 220, 0.7);
      noise(5, 3600, 0.04);
      break;
    default:
      note(587, 0, 0.39, 0.095);
      note(880, 0.065, 0.54, 0.07);
  }
}
export function key(i: number) {
  note([941, 697, 697, 697, 770, 770, 770, 852, 852, 852][i], 0, 0.17, 0.105);
  note(i ? [1209, 1336, 1477][(i - 1) % 3] : 1336, 0, 0.17, 0.09);
}
let ringVersion = 0;
export function stopRing() {
  ++ringVersion;
  clearInterval(ringTimer);
}
export function preview(tone: number) {
  const v = ++ringVersion;
  const pitches = [
    [81, 76, 78, 74],
    [74, 78, 81, 83, 86],
    [78, 76, 74, 69, 71],
  ][tone];
  pitches.forEach((p, i) =>
    setTimeout(() => {
      if (v !== ringVersion) return;
      const h = 440 * 2 ** ((p - 69) / 12);
      note(h, 0, 0.99, 0.48);
      note(h * 2.004, 0, 0.51, 0.14);
      note(h / 2, 0.08, 1.12, 0.2);
    }, i * 240),
  );
}
export function ring(tone: number) {
  stopRing();
  duck(true);
  preview(tone);
  ringTimer = window.setInterval(() => preview(tone), 3500);
}
document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (document.hidden) void ctx.suspend();
  else void ctx.resume();
});
