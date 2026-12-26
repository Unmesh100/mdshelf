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
    soften.frequency.value = 11000;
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

/* ---------------------------------------------------------------------------------------
 * The keyboard. A key is a click and a knock, not a note: the stem snaps past its click
 * (a bright transient a few milliseconds long), then the cap bottoms out on the plate (a
 * short hollow knock, a resonance in noise, never a sine). Letting go makes a smaller,
 * higher sound. Each sound dies away exponentially, the way struck things do.
 * ------------------------------------------------------------------------------------- */

/** A burst of noise through one resonance, starting at full strength and dying away. */
function knock(c: AudioContext, to: AudioNode, at: number, type: BiquadFilterType, freq: number, q: number, decay: number, level: number) {
  const src = c.createBufferSource();
  src.buffer = grain;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = Math.min(freq, 16000);
  f.Q.value = q;
  const env = c.createGain();
  env.gain.setValueAtTime(level, at);
  env.gain.setTargetAtTime(0, at + 0.0004, decay);
  src.connect(f).connect(env).connect(to);
  src.start(at, Math.random() * 0.8);
  src.stop(at + decay * 9);
}

/** A short struck note, for the keys that ring a little (Enter, Escape). */
function ping(c: AudioContext, to: AudioNode, at: number, freq: number, decay: number, level: number) {
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.value = freq;
  const env = c.createGain();
  env.gain.setValueAtTime(level, at);
  env.gain.setTargetAtTime(0, at + 0.0004, decay);
  o.connect(env).connect(to);
  o.start(at);
  o.stop(at + decay * 9);
}

/** The keyboard as it is laid out, row by row, so a key can sound from where it sits. */
const ROWS: string[][] = [
  ["Escape", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12"],
  ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal", "Backspace"],
  ["Tab", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight", "Backslash"],
  ["CapsLock", "KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote", "Enter"],
  ["ShiftLeft", "KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash", "ShiftRight"],
  ["ControlLeft", "AltLeft", "MetaLeft", "Space", "MetaRight", "AltRight", "ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"],
];
const PLACE = new Map<string, { row: number; col: number }>();
ROWS.forEach((keys, row) => keys.forEach((code, i) => PLACE.set(code, { row, col: keys.length > 1 ? i / (keys.length - 1) : 0.5 })));

type Family = "letter" | "digit" | "mark" | "space" | "enter" | "erase" | "tab" | "escape" | "arrow" | "modifier" | "function";

type KeyVoice = {
  family: Family;
  /** Multiplies every resonance: higher rows and keys to the right sound higher. */
  pitch: number;
  /** -1 is hard left, 1 hard right: where the key sits on the board. */
  pan: number;
  /** How hollow the knock is (the resonance's Q). */
  hollow: number;
  /** How bright the click of the stem is, in Hz. */
  click: number;
  /** Second resonance of the cap, as a ratio of the first: what makes one key's voice its own. */
  body: number;
  /** Longer or shorter ring. */
  ring: number;
  level: number;
};

function hash(text: string, seed: number) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007;
}

function familyOf(code: string, key: string): Family {
  if (key === " " || code === "Space") return "space";
  if (key === "Enter" || code === "Enter" || code === "NumpadEnter") return "enter";
  if (key === "Backspace" || key === "Delete") return "erase";
  if (key === "Tab") return "tab";
  if (key === "Escape") return "escape";
  if (key.startsWith("Arrow")) return "arrow";
  if (/^F\d+$/.test(key)) return "function";
  if (["Shift", "Meta", "Control", "Alt", "AltGraph", "CapsLock", "Fn"].includes(key)) return "modifier";
  if (/^Digit|^Numpad\d/.test(code)) return "digit";
  if (/^Key/.test(code) || /^\p{L}$/u.test(key)) return "letter";
  return "mark";
}

/**
 * Every key has a voice of its own, the same each time it is pressed: its row sets the
 * pitch (the number row highest, the space bar lowest), its column where it sounds from,
 * and its name the colour of its knock.
 */
function voiceOf(code: string, key: string): KeyVoice {
  const id = code || key;
  const place = PLACE.get(code) ?? { row: 3, col: hash(id, 7) };
  const family = familyOf(code, key);
  const rowPitch = [1.32, 1.2, 1.06, 0.95, 0.85, 0.74][place.row] ?? 1;
  const voice: KeyVoice = {
    family,
    pitch: rowPitch * (0.9 + place.col * 0.24) * (0.96 + hash(id, 1) * 0.08),
    pan: (place.col - 0.5) * 1.3,
    hollow: 1.6 + hash(id, 2) * 3.4,
    click: 2400 + hash(id, 3) * 2800,
    body: 1.45 + hash(id, 4) * 1.2,
    ring: 0.75 + hash(id, 5) * 0.6,
    level: 1,
  };
  if (family === "digit") Object.assign(voice, { click: voice.click * 1.2, ring: voice.ring * 0.8 });
  if (family === "mark") Object.assign(voice, { click: voice.click * 1.35, ring: voice.ring * 0.7, level: 0.85 });
  if (family === "space") Object.assign(voice, { pitch: 0.55, pan: 0, hollow: 2.2, ring: 1.9, level: 1.1 });
  if (family === "enter") Object.assign(voice, { pitch: 0.72, hollow: 3, ring: 1.5, level: 1.05 });
  if (family === "erase") Object.assign(voice, { pitch: voice.pitch * 1.08, click: 4600, ring: 0.7, level: 0.95 });
  if (family === "tab") Object.assign(voice, { pitch: 0.82, hollow: 1.4, ring: 1.3 });
  if (family === "escape") Object.assign(voice, { pitch: 1.4, click: 5200, ring: 0.6 });
  if (family === "modifier") Object.assign(voice, { pitch: voice.pitch * 0.8, hollow: 1.1, click: 1800, ring: 1.1, level: 0.6 });
  if (family === "function") Object.assign(voice, { pitch: voice.pitch * 1.1, click: 5600, ring: 0.5, level: 0.7 });
  if (family === "arrow") {
    const up = key === "ArrowUp" ? 1.25 : key === "ArrowDown" ? 0.85 : 1.02;
    Object.assign(voice, { pitch: up, pan: key === "ArrowLeft" ? -0.7 : key === "ArrowRight" ? 0.7 : 0.35, click: 4200, ring: 0.55, level: 0.8 });
  }
  return voice;
}

const KEY_GAIN = 0.9;

/**
 * Play the sound of a key going down (or, with `up`, coming back), unless sound is off.
 * `code` is the physical key (`KeyboardEvent.code`), `key` what it means.
 */
export function keySound(code: string, key: string, up = false) {
  if (typeof window === "undefined" || !soundOn()) return;
  const c = audio();
  if (!c || !out) return;
  const k = voiceOf(code, key);
  const t = c.currentTime + 0.002;
  const v = (0.92 + Math.random() * 0.16) * k.level * KEY_GAIN;
  const p = k.pitch * (0.992 + Math.random() * 0.016);
  const to = c.createStereoPanner();
  to.pan.value = Math.max(-0.85, Math.min(0.85, k.pan));
  to.connect(out);
  setTimeout(() => to.disconnect(), 400);

  if (up) {
    knock(c, to, t, "bandpass", k.click * 0.9 * p, 1.4, 0.0022, 0.1 * v);
    knock(c, to, t, "bandpass", 640 * p, k.hollow, 0.006 * k.ring, 0.15 * v);
    if (k.family === "space" || k.family === "enter") knock(c, to, t + 0.009, "bandpass", 1900 * p, 2.5, 0.003, 0.07 * v);
    return;
  }

  // The click of the stem, then the cap bottoming out: a hollow knock with a second body
  // resonance above it that gives the key its own voice.
  knock(c, to, t, "bandpass", k.click * p, 0.9, 0.0028, 0.26 * v);
  knock(c, to, t, "highpass", 6500, 0.7, 0.0012, 0.12 * v);
  knock(c, to, t + 0.003, "bandpass", 420 * p, k.hollow, 0.011 * k.ring, 0.6 * v);
  knock(c, to, t + 0.003, "bandpass", 420 * p * k.body, k.hollow * 1.4, 0.006 * k.ring, 0.22 * v);
  knock(c, to, t + 0.003, "lowpass", 1100 * p, 0.6, 0.005, 0.2 * v);

  switch (k.family) {
    case "space":
      // The long bar: a deep thock, and the wire stabiliser ticking at both ends.
      knock(c, to, t + 0.004, "lowpass", 260, 1.2, 0.03, 0.5 * v);
      knock(c, to, t + 0.012, "bandpass", 2100, 3, 0.004, 0.1 * v);
      knock(c, to, t + 0.017, "bandpass", 2400, 3, 0.003, 0.07 * v);
      break;
    case "enter":
      // A heavy press that lands with a small bright ring.
      knock(c, to, t + 0.004, "lowpass", 340, 1, 0.02, 0.4 * v);
      knock(c, to, t + 0.012, "bandpass", 2300, 3, 0.004, 0.09 * v);
      ping(c, to, t + 0.018, 1760, 0.05, 0.035 * v);
      break;
    case "erase":
      // Taking back: a second, smaller tick right behind the first.
      knock(c, to, t + 0.026, "bandpass", 3900 * p, 1.6, 0.0025, 0.12 * v);
      break;
    case "tab":
      knock(c, to, t + 0.008, "bandpass", 900 * p, 1.2, 0.012, 0.18 * v);
      break;
    case "escape":
      ping(c, to, t + 0.004, 2490, 0.03, 0.03 * v);
      break;
    case "arrow":
      knock(c, to, t + 0.014, "bandpass", 3000 * p, 2, 0.002, 0.08 * v);
      break;
  }
}
