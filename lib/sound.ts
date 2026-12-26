/**
 * The sounds of the shelf, made on the spot with the Web Audio API: no files to fetch.
 * Everything is quiet and short (under a third of a second), sits in the paper and cloth
 * of the concept, and is off for anyone who turns it off with the speaker in the header.
 *
 * The audio context only starts inside a click or key press, as browsers require.
 */

export type Cue =
  | "tap" // a link: a fingertip on paper
  | "press" // a button: a soft knock on board
  | "page" // a page of this site opening: a riffle of paper
  | "open" // a book taken off the shelf: cloth sliding, then the cover landing
  | "switch" // the lamp: a pull-chain switch
  | "copy" // code copied: two small bells
  | "fold" // the menu: a sheet folding open
  | "run" // code sent to run: a key struck on a typewriter
  | "on"; // sound turned on

const KEY = "sound";
export const SOUND_EVENT = "mdshelf:sound";

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let grain: AudioBuffer | null = null;
const last = new Map<Cue, number>();

export function soundOn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  document.documentElement.dataset.audio = on ? "on" : "off";
  window.dispatchEvent(new Event(SOUND_EVENT));
}

function audio(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor({ latencyHint: "interactive" });
    out = ctx.createGain();
    out.gain.value = 0.55;
    // A gentle low-pass takes the edge off every cue, so nothing is ever shrill.
    const soften = ctx.createBiquadFilter();
    soften.type = "lowpass";
    soften.frequency.value = 7200;
    out.connect(soften).connect(ctx.destination);
    // One second of noise, reused for every paper and cloth sound.
    grain = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = grain.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** A pitched body: a sine or triangle that falls from one pitch to another and dies away. */
function tone(c: AudioContext, at: number, from: number, to: number, dur: number, level: number, type: OscillatorType = "sine") {
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(level, at + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(env).connect(out!);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

/** Filtered noise: paper, cloth or a click, depending on the filter and its sweep. */
function hiss(
  c: AudioContext,
  at: number,
  dur: number,
  level: number,
  filter: BiquadFilterType,
  from: number,
  to = from,
  q = 0.8,
  shape?: [number, number][],
) {
  const src = c.createBufferSource();
  src.buffer = grain;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, at);
  if (shape) {
    for (const [t, v] of shape) env.gain.linearRampToValueAtTime(v * level, at + t * dur);
  } else {
    env.gain.exponentialRampToValueAtTime(level, at + Math.min(0.006, dur / 4));
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  }
  src.connect(f).connect(env).connect(out!);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.02);
}

const CUES: Record<Cue, (c: AudioContext, t: number) => void> = {
  tap: (c, t) => {
    hiss(c, t, 0.035, 0.16, "bandpass", 3400, 2400, 0.9);
    tone(c, t, 240, 150, 0.045, 0.07);
  },
  press: (c, t) => {
    tone(c, t, 180, 92, 0.085, 0.2);
    hiss(c, t, 0.018, 0.05, "highpass", 2600);
  },
  page: (c, t) => {
    // A leaf turning: a sweep through the paper band, ruffled by a few small dips.
    hiss(c, t, 0.24, 0.12, "bandpass", 900, 3800, 0.7, [
      [0.08, 0.9],
      [0.25, 0.45],
      [0.42, 1],
      [0.6, 0.4],
      [0.78, 0.55],
      [1, 0],
    ]);
  },
  open: (c, t) => {
    hiss(c, t, 0.34, 0.13, "lowpass", 260, 1700, 0.6, [
      [0.25, 1],
      [0.8, 0.5],
      [1, 0],
    ]);
    tone(c, t + 0.3, 120, 70, 0.16, 0.16);
    hiss(c, t + 0.3, 0.05, 0.06, "bandpass", 1100, 900, 1.2);
  },
  switch: (c, t) => {
    hiss(c, t, 0.012, 0.22, "highpass", 3800);
    tone(c, t, 2100, 1700, 0.018, 0.03, "triangle");
    hiss(c, t + 0.055, 0.01, 0.14, "highpass", 3000);
  },
  copy: (c, t) => {
    tone(c, t, 1318.5, 1318.5, 0.16, 0.05);
    tone(c, t + 0.07, 1975.5, 1975.5, 0.22, 0.04);
  },
  fold: (c, t) => {
    hiss(c, t, 0.11, 0.1, "bandpass", 2600, 1200, 0.9, [
      [0.2, 1],
      [0.5, 0.35],
      [0.62, 0.8],
      [1, 0],
    ]);
    tone(c, t + 0.07, 210, 130, 0.05, 0.05);
  },
  run: (c, t) => {
    hiss(c, t, 0.014, 0.24, "highpass", 2400);
    tone(c, t, 320, 180, 0.03, 0.09, "triangle");
    hiss(c, t + 0.04, 0.05, 0.05, "bandpass", 900, 600, 1.4);
  },
  on: (c, t) => {
    tone(c, t, 660, 660, 0.12, 0.05);
    tone(c, t + 0.06, 990, 990, 0.18, 0.04);
  },
};

export const isCue = (name: string | undefined): name is Cue => !!name && Object.hasOwn(CUES, name);

/** Play one cue, unless sound is off. The same cue twice within 45 ms plays once. */
export function play(cue: Cue, { force = false }: { force?: boolean } = {}) {
  if (typeof window === "undefined" || (!force && !soundOn())) return;
  const now = performance.now();
  if (now - (last.get(cue) ?? 0) < 45) return;
  last.set(cue, now);
  const make = CUES[cue];
  if (!make) return;
  const c = audio();
  if (!c || !out) return;
  make(c, c.currentTime + 0.005);
}
