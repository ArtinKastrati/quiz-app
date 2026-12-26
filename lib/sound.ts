"use client";

/**
 * Small synthesised sound effects and lobby music (Web Audio, no files).
 * Browsers only allow audio after a user gesture, so the context is created
 * lazily on the first call that follows a click or key press.
 */

const STORAGE_KEY = "quiz-sound";
type Listener = (on: boolean) => void;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicTimer: number | null = null;
const listeners = new Set<Listener>();

export function soundEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {}
  if (!on) stopMusic();
  listeners.forEach((l) => l(on));
}

export function onSoundChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !soundEnabled()) return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "sine", volume = 0.5) {
  const ac = audio();
  if (!ac || !master) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

/** A tone that slides from one pitch to another. */
function glide(from: number, to: number, start: number, duration: number, type: OscillatorType = "sine", volume = 0.3) {
  const ac = audio();
  if (!ac || !master) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

const ROAR = ["🐯", "🦁", "🐻", "🐲", "🦖"];
const CHIRP = ["🐥", "🐧", "🦉"];
const BUBBLE = ["🐸", "🐙", "🐢", "🦈"];

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export const sounds = {
  /** Someone joined the lobby. */
  join() {
    tone(NOTE(84), 0, 0.12, "triangle", 0.25);
    tone(NOTE(91), 0.07, 0.16, "triangle", 0.25);
  },
  /** Last seconds of a question. */
  tick(urgent = false) {
    tone(urgent ? 1320 : 990, 0, 0.06, "square", urgent ? 0.18 : 0.1);
  },
  /** A question appears. */
  question() {
    [72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), i * 0.07, 0.22, "triangle", 0.3));
  },
  /** Time is up / answers revealed. */
  reveal() {
    tone(NOTE(67), 0, 0.18, "sawtooth", 0.15);
    tone(NOTE(79), 0.12, 0.35, "triangle", 0.3);
  },
  /** A right answer: higher with every one in a row. */
  correct(streak = 1) {
    const up = Math.min(5, Math.max(0, streak - 1));
    [76, 80, 83, 88].forEach((n, i) => tone(NOTE(n + up), i * 0.08, 0.25, "triangle", 0.35));
  },
  wrong() {
    tone(NOTE(55), 0, 0.25, "sawtooth", 0.2);
    tone(NOTE(50), 0.18, 0.4, "sawtooth", 0.2);
  },
  /** Answer submitted. */
  lock() {
    tone(NOTE(79), 0, 0.08, "sine", 0.3);
  },
  /** Double points: a quick drum roll, then a big rising chord. */
  double() {
    for (let i = 0; i < 9; i++) tone(NOTE(43), i * 0.05, 0.06, "square", 0.08 + i * 0.012);
    [60, 64, 67, 72].forEach((n, i) => tone(NOTE(n), 0.5 + i * 0.05, 0.9, "sawtooth", 0.12));
    [72, 79, 84].forEach((n, i) => tone(NOTE(n), 0.55 + i * 0.09, 0.7, "triangle", 0.3));
    tone(NOTE(36), 0.5, 0.8, "sine", 0.45);
  },
  /** A picked or tickled character: each kind has its own voice. */
  voice(animal: string) {
    if (ROAR.includes(animal)) glide(210, 80, 0, 0.4, "sawtooth", 0.2);
    else if (CHIRP.includes(animal)) [0, 0.11, 0.2].forEach((t) => glide(1500, 2500, t, 0.08, "sine", 0.22));
    else if (BUBBLE.includes(animal)) [0, 0.1, 0.19].forEach((t, i) => glide(260 + i * 90, 620 + i * 160, t, 0.1, "sine", 0.3));
    else if (animal === "🤖") [76, 83, 71, 88].forEach((n, i) => tone(NOTE(n), i * 0.075, 0.06, "square", 0.1));
    else if (animal === "👻" || animal === "👽") {
      glide(380, 760, 0, 0.32, "sine", 0.28);
      glide(760, 330, 0.3, 0.45, "sine", 0.28);
    } else [84, 88, 86, 91].forEach((n, i) => tone(NOTE(n), i * 0.06, 0.08, "triangle", 0.22));
  },
  /** A jump or a dance on the big screen. */
  boing() {
    [60, 67, 74].forEach((n, i) => tone(NOTE(n), i * 0.04, 0.09, "sine", 0.14));
  },
  /** A snowball lands. */
  splat() {
    tone(NOTE(45), 0, 0.1, "square", 0.12);
    tone(NOTE(38), 0.04, 0.14, "sine", 0.3);
  },
  /** A gift box opens. */
  gift() {
    [72, 76, 79, 84, 88, 91, 96].forEach((n, i) => tone(NOTE(n), i * 0.06, 0.3, "triangle", 0.25));
  },
  /** Third, then second place appear. */
  place(step: number) {
    [60, 64, 67].forEach((n, i) => tone(NOTE(n + (step - 1) * 5), i * 0.05, 0.4, "triangle", 0.28));
  },
  /** The wait for the winner. */
  drumroll(seconds = 1.2) {
    const hits = Math.round(seconds / 0.055);
    for (let i = 0; i < hits; i++) tone(NOTE(i % 2 ? 43 : 45), i * 0.055, 0.06, "square", 0.04 + (i / hits) * 0.12);
  },
  /** The whole class was right. */
  cheer() {
    [72, 76, 79, 84, 88].forEach((n, i) => tone(NOTE(n), 0.35 + i * 0.06, 0.5, "triangle", 0.28));
  },
  /** Final podium. */
  fanfare() {
    const seq = [67, 72, 76, 79, 76, 79, 84];
    seq.forEach((n, i) => tone(NOTE(n), i * 0.14, i === seq.length - 1 ? 0.9 : 0.2, "triangle", 0.35));
    [48, 55, 60].forEach((n) => tone(NOTE(n), 0.84, 1.1, "sine", 0.2));
  },
};

// Lobby music: a gentle, looping chord progression with an arpeggio on top.
const PROGRESSION = [
  [60, 64, 67, 71],
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [55, 59, 62, 67],
];

// "Jingle Bells" (traditional, 1857): [note, length in eighths]; null rests.
const JINGLE: [number | null, number][] = [
  [76, 2], [76, 2], [76, 4], [76, 2], [76, 2], [76, 4], [76, 2], [79, 2], [72, 3], [74, 1], [76, 8],
  [77, 2], [77, 2], [77, 3], [77, 1], [77, 2], [76, 2], [76, 2], [76, 1], [76, 1], [76, 2], [74, 2], [74, 2], [76, 2], [74, 4], [79, 4],
  [76, 2], [76, 2], [76, 4], [76, 2], [76, 2], [76, 4], [76, 2], [79, 2], [72, 3], [74, 1], [76, 8],
  [77, 2], [77, 2], [77, 3], [77, 1], [77, 2], [76, 2], [76, 2], [76, 1], [76, 1], [79, 2], [79, 2], [77, 2], [74, 2], [72, 8],
  [null, 16],
];
// One chord root per bar of eight eighths.
const JINGLE_BASS = [48, 48, 48, 48, 53, 48, 50, 55, 48, 48, 48, 48, 53, 48, 55, 48, 48, 55];

function playJingle() {
  const beat = 0.2;
  const notes = new Map<number, [number, number]>();
  let at = 0;
  for (const [note, length] of JINGLE) {
    if (note !== null) notes.set(at, [note, length]);
    at += length;
  }
  let step = 0;
  const play = () => {
    const i = step % at;
    const n = notes.get(i);
    if (n) tone(NOTE(n[0]), 0, beat * Math.min(n[1], 4) * 0.9, "triangle", 0.14);
    if (i % 8 === 0) tone(NOTE(JINGLE_BASS[(i / 8) % JINGLE_BASS.length]), 0, beat * 3.5, "sine", 0.16);
    // Sleigh bells
    if (i % 2 === 0) tone(4200 + (i % 4) * 300, 0, 0.04, "square", 0.02);
    step += 1;
  };
  play();
  return window.setInterval(play, beat * 1000);
}

export function startMusic(festive = false) {
  if (musicTimer !== null || !audio()) return;
  if (festive) {
    musicTimer = playJingle();
    return;
  }
  let step = 0;
  const beat = 0.25; // seconds per eighth note
  const play = () => {
    const chord = PROGRESSION[Math.floor(step / 8) % PROGRESSION.length];
    const i = step % 8;
    if (i === 0) tone(NOTE(chord[0] - 12), 0, beat * 7.5, "sine", 0.18);
    const arp = [0, 1, 2, 3, 2, 1, 2, 3][i];
    tone(NOTE(chord[arp] + 12), 0, beat * 0.9, "triangle", i % 2 === 0 ? 0.12 : 0.07);
    step += 1;
  };
  play();
  musicTimer = window.setInterval(play, beat * 1000);
}

/** Quiet music while the class thinks: a soft bass pulse and a few plucks. */
export function startThinking() {
  if (musicTimer !== null || !audio()) return;
  let step = 0;
  const beat = 0.3;
  const bass = [45, 45, 41, 43];
  const play = () => {
    const root = bass[Math.floor(step / 8) % bass.length];
    const i = step % 8;
    if (i % 4 === 0) tone(NOTE(root), 0, beat * 2.2, "sine", 0.16);
    const pluck = [12, null, 19, null, 24, 19, null, 15][i];
    if (pluck !== null) tone(NOTE(root + pluck + 12), 0, beat * 0.8, "triangle", 0.05);
    step += 1;
  };
  play();
  musicTimer = window.setInterval(play, beat * 1000);
}

export function stopMusic() {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

/** A short vibration on phones (follows the sound switch). */
export function buzz(pattern: number | number[]) {
  if (typeof navigator === "undefined" || !soundEnabled()) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not supported: ignore.
  }
}
