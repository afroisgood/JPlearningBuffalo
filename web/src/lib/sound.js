// Sound effects made with the Web Audio API (no audio files), plus a light
// vibration on wrong answers. Sound can be turned off with one tap; the
// choice is kept in localStorage.

import { useSyncExternalStore } from "react";

const KEY = "jp-sound";
const listeners = new Set();
let ctx = null;

export const soundEnabled = () => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};

export function setSoundEnabled(on) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // private mode: keep the default
  }
  listeners.forEach((l) => l());
}

/** [enabled, toggle] for a mute button. */
export function useSound() {
  const on = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    soundEnabled,
    () => true,
  );
  return [on, () => setSoundEnabled(!on)];
}

function audio() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** One note with a quick attack and an exponential fade. */
function tone(a, out, freq, at, dur, { type = "sine", gain = 0.2, to } = {}) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.02);
}

/** A bell: the note plus a quieter inharmonic overtone. */
function bell(a, out, freq, at, dur, gain = 0.16) {
  tone(a, out, freq, at, dur, { gain });
  tone(a, out, freq * 2.76, at, dur * 0.45, { gain: gain * 0.35 });
  tone(a, out, freq * 5.4, at, dur * 0.2, { gain: gain * 0.12 });
}

/** A short burst of filtered noise (stamps, clicks). */
function thud(a, out, at, { dur = 0.08, freq = 900, gain = 0.5 } = {}) {
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(out);
  src.start(at);
}

const NOTE = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note number to Hz

const SOUNDS = {
  correct(a, out, t) {
    bell(a, out, NOTE(88), t, 0.18, 0.14); // E6
    bell(a, out, NOTE(93), t + 0.09, 0.45, 0.16); // A6
  },
  wrong(a, out, t) {
    tone(a, out, 160, t, 0.38, { type: "triangle", gain: 0.32, to: 90 });
    tone(a, out, 80, t, 0.3, { gain: 0.25, to: 55 });
  },
  combo(a, out, t) {
    [84, 88, 91, 96].forEach((n, i) => bell(a, out, NOTE(n), t + i * 0.07, 0.25, 0.12));
  },
  stamp(a, out, t) {
    thud(a, out, t, { dur: 0.09, freq: 700, gain: 0.7 });
    tone(a, out, 110, t, 0.14, { gain: 0.35, to: 60 });
  },
  // A short departure chime, the way station platforms play before the doors close.
  depart(a, out, t) {
    const melody = [
      [79, 0], [84, 0.16], [88, 0.32], [91, 0.48], [88, 0.64], [84, 0.8],
      [86, 0.96], [91, 1.12], [96, 1.32],
    ];
    melody.forEach(([n, at], i) => bell(a, out, NOTE(n), t + at, i === melody.length - 1 ? 0.9 : 0.32, 0.12));
  },
  crank(a, out, t) {
    for (let i = 0; i < 6; i++) thud(a, out, t + i * 0.12, { dur: 0.03, freq: 2400, gain: 0.35 });
  },
  drop(a, out, t) {
    tone(a, out, 520, t, 0.12, { type: "triangle", gain: 0.2, to: 260 });
    thud(a, out, t + 0.1, { dur: 0.06, freq: 500, gain: 0.5 });
    tone(a, out, 300, t + 0.22, 0.08, { type: "triangle", gain: 0.1, to: 220 });
  },
  reveal1(a, out, t) {
    [79, 84].forEach((n, i) => bell(a, out, NOTE(n), t + i * 0.1, 0.4, 0.13));
  },
  reveal2(a, out, t) {
    [79, 83, 86, 91].forEach((n, i) => bell(a, out, NOTE(n), t + i * 0.09, 0.5, 0.13));
  },
  reveal3(a, out, t) {
    [72, 76, 79, 84, 88, 91, 96].forEach((n, i) => bell(a, out, NOTE(n), t + i * 0.08, 0.7, 0.12));
    bell(a, out, NOTE(100), t + 0.62, 1.2, 0.1);
  },
};

/** Plays a named effect if sound is on. Never throws. */
export function play(name) {
  if (!soundEnabled() || !SOUNDS[name]) return;
  try {
    const a = audio();
    if (!a) return;
    const out = a.createGain();
    out.gain.value = 0.9;
    out.connect(a.destination);
    SOUNDS[name](a, out, a.currentTime + 0.01);
  } catch {
    // audio is a nice-to-have
  }
}

/** A short vibration on phones that support it (not iPhone Safari). */
export function buzz(pattern = 70) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // ignore
  }
}
