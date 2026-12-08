/* Joystick Club — tiny WebAudio cue engine, no samples, no dependencies */

const KEY = "jc:muted";

let ctx = null;
let muted = false;
const ticks = [];

try {
  muted = JSON.parse(localStorage.getItem(KEY) || "false") === true;
} catch {
  muted = false;
}

function audio() {
  if (muted) return null;
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, start, dur, type = "square", gain = 0.04, endFreq) {
  const ac = audio();
  if (!ac) return;
  const at = ac.currentTime + start;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), at + dur);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.linearRampToValueAtTime(gain, at + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(at);
  osc.stop(at + dur + 0.03);
}

export const sound = {
  isMuted() {
    return muted;
  },

  setMuted(next) {
    muted = Boolean(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(muted));
    } catch {
      /* private mode — the choice just does not persist */
    }
    if (!muted) tone(420, 0, 0.06, "triangle", 0.04, 620);
  },

  toggle() {
    sound.setMuted(!muted);
    return muted;
  },

  /* called from the first real gesture so the context is allowed to start */
  unlock() {
    audio();
  },

  click() {
    tone(440, 0, 0.045, "square", 0.025, 660);
  },

  start() {
    tone(392, 0, 0.09, "triangle", 0.05);
    tone(523, 0.075, 0.11, "triangle", 0.045);
  },

  /* short rise on a score increase; capped so counters cannot drone */
  tick(step = 0) {
    const now = performance.now();
    while (ticks.length && now - ticks[0] > 2500) ticks.shift();
    if (ticks.length >= 6) return;
    if (now - (ticks[ticks.length - 1] || 0) < 120) return;
    ticks.push(now);
    const base = 520 + Math.min(12, step) * 26;
    tone(base, 0, 0.04, "square", 0.016, base + 70);
  },

  best() {
    [523, 659, 784, 1046].forEach((freq, index) => tone(freq, index * 0.075, 0.12, "triangle", 0.05));
  },

  fail() {
    tone(240, 0, 0.16, "sawtooth", 0.04, 110);
    tone(170, 0.12, 0.22, "sawtooth", 0.03, 70);
  },
};
