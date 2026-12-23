// Original Web Audio cues. No samples, no copyrighted music.
const MUTE_KEY = 'c9cc.mute';

let ctx = null;
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* ignore */ }

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function isMuted() { return muted; }

export function setMuted(next) {
  muted = !!next;
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
  return muted;
}

export function unlock() { ac(); }

function tone({ freq = 440, dur = 0.12, type = 'sine', gain = 0.08, at = 0, slide = 0 }) {
  const c = ac();
  if (!c || muted) return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.08, gain = 0.04, at = 0 }) {
  const c = ac();
  if (!c || muted) return;
  const t0 = c.currentTime + at;
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource();
  const g = c.createGain();
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 800;
  src.buffer = buf;
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  tap() { tone({ freq: 620, dur: 0.06, type: 'triangle', gain: 0.05 }); },
  start() {
    tone({ freq: 220, dur: 0.18, type: 'sawtooth', gain: 0.04, slide: 180 });
    tone({ freq: 440, dur: 0.22, type: 'triangle', gain: 0.06, at: 0.08 });
    tone({ freq: 660, dur: 0.28, type: 'sine', gain: 0.05, at: 0.16 });
  },
  card() { noise({ dur: 0.07, gain: 0.03 }); tone({ freq: 380, dur: 0.08, type: 'triangle', gain: 0.03 }); },
  correct(mult = 1) {
    tone({ freq: 523, dur: 0.1, type: 'triangle', gain: 0.07 });
    tone({ freq: 659, dur: 0.12, type: 'triangle', gain: 0.07, at: 0.07 });
    tone({ freq: 784 + mult * 20, dur: 0.18, type: 'sine', gain: 0.06, at: 0.14 });
  },
  wrong() {
    tone({ freq: 196, dur: 0.22, type: 'square', gain: 0.04, slide: -80 });
    noise({ dur: 0.12, gain: 0.05 });
  },
  streak() {
    tone({ freq: 880, dur: 0.08, type: 'sine', gain: 0.05 });
    tone({ freq: 1174, dur: 0.1, type: 'sine', gain: 0.05, at: 0.07 });
    tone({ freq: 1396, dur: 0.16, type: 'triangle', gain: 0.05, at: 0.14 });
  },
  urgent() { tone({ freq: 740, dur: 0.07, type: 'square', gain: 0.035 }); },
  over() {
    tone({ freq: 392, dur: 0.16, type: 'triangle', gain: 0.06 });
    tone({ freq: 330, dur: 0.18, type: 'triangle', gain: 0.06, at: 0.14 });
    tone({ freq: 262, dur: 0.32, type: 'sine', gain: 0.07, at: 0.28 });
  },
  save() {
    tone({ freq: 587, dur: 0.1, type: 'sine', gain: 0.06 });
    tone({ freq: 880, dur: 0.16, type: 'sine', gain: 0.05, at: 0.09 });
  },
};
