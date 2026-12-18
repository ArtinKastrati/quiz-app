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
  correct() {
    [76, 80, 83, 88].forEach((n, i) => tone(NOTE(n), i * 0.08, 0.25, "triangle", 0.35));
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

export function startMusic() {
  if (musicTimer !== null || !audio()) return;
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
