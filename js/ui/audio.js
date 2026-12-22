// Subtle Web Audio sound effects (zero external assets)

let audioCtx = null;
let muted = false;

function ctx() {
  if (muted) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, duration = 0.12, type = "triangle", gainVal = 0.08, delay = 0) {
  const c = ctx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + delay);
  gain.gain.setValueAtTime(0.0001, c.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(gainVal, c.currentTime + delay + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(c.currentTime + delay);
  osc.stop(c.currentTime + delay + duration + 0.02);
}

export function playDice() {
  tone(280, 0.05, "square", 0.04, 0);
  tone(360, 0.05, "square", 0.04, 0.06);
  tone(320, 0.06, "square", 0.04, 0.12);
}

export function playCash() {
  tone(587.33, 0.1, "triangle", 0.07, 0);
  tone(880, 0.16, "triangle", 0.07, 0.07);
}

export function playStateWin() {
  tone(523.25, 0.14, "triangle", 0.09, 0);
  tone(659.25, 0.14, "triangle", 0.09, 0.09);
  tone(783.99, 0.14, "triangle", 0.09, 0.18);
  tone(1046.5, 0.28, "triangle", 0.1, 0.28);
}

export function playGavel() {
  tone(140, 0.14, "sawtooth", 0.08, 0);
  tone(110, 0.18, "sawtooth", 0.08, 0.16);
}

export function playCard() {
  tone(420, 0.06, "sine", 0.05, 0);
  tone(520, 0.09, "sine", 0.05, 0.05);
}

export function playCall() {
  tone(660, 0.07, "sine", 0.045, 0);
}

export function playSuspense() {
  for (let i = 0; i < 6; i++) tone(i % 2 ? 185 : 165, 0.22, "triangle", 0.07, i * 0.5);
}

export function playVictory() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
  notes.forEach((f, i) => tone(f, 0.2, "triangle", 0.1, i * 0.12));
}
