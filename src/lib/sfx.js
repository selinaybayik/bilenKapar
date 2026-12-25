let audioCtx = null;

function getCtx() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function playTone({ freq, endFreq, duration = 0.14, type = "sine", volume = 0.14, delay = 0 }) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playBuzzSfx(enabled = true) {
  if (!enabled) return;
  playTone({ freq: 520, endFreq: 880, duration: 0.14, type: "triangle", volume: 0.18 });
}

export function playCorrectSfx(enabled = true) {
  if (!enabled) return;
  playTone({ freq: 523.25, duration: 0.14, type: "triangle", volume: 0.16, delay: 0 });
  playTone({ freq: 659.25, duration: 0.14, type: "triangle", volume: 0.16, delay: 0.09 });
  playTone({ freq: 783.99, duration: 0.28, type: "triangle", volume: 0.18, delay: 0.18 });
}

export function playWrongSfx(enabled = true) {
  if (!enabled) return;
  playTone({ freq: 220, endFreq: 145, duration: 0.22, type: "sawtooth", volume: 0.12, delay: 0 });
  playTone({ freq: 165, endFreq: 110, duration: 0.28, type: "sawtooth", volume: 0.11, delay: 0.14 });
}

export function playTickSfx(enabled = true) {
  if (!enabled) return;
  playTone({ freq: 920, duration: 0.05, type: "square", volume: 0.06 });
}

export function playReactionSfx(enabled = true) {
  if (!enabled) return;
  playTone({ freq: 640, endFreq: 960, duration: 0.09, type: "sine", volume: 0.08 });
}