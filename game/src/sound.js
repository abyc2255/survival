// Small sounds, synthesised with the Web Audio API — no audio files to ship. Everything
// is guarded: no context exists until the player's first gesture, and silence is always fine.

let context = null;
let muted = false;

function ensure() {
  if (context) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  } catch {
    return null;
  }
  return context;
}

/** Unlock audio on the first gesture; call from a click or key handler. */
export function unlockSound() {
  const ctx = ensure();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
}

/** One short tone: a frequency that slides, for a given time, at a given loudness. */
function blip(from, to, seconds, gainValue, type) {
  if (muted) return;
  const ctx = ensure();
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type || 'sine';
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds + 0.02);
}

function noise(seconds, gainValue, low) {
  if (muted) return;
  const ctx = ensure();
  if (!ctx || ctx.state !== 'running') return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low || 900;
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

export const sound = {
  chop() {
    noise(0.09, 0.25, 500);
    blip(160, 70, 0.09, 0.2, 'triangle');
  },
  crack() {
    noise(0.07, 0.2, 1400);
  },
  pickup() {
    blip(620, 940, 0.09, 0.14, 'sine');
  },
  eat() {
    blip(300, 420, 0.12, 0.14, 'sine');
  },
  build() {
    blip(220, 330, 0.12, 0.16, 'triangle');
    noise(0.12, 0.12, 700);
  },
  hurt() {
    blip(220, 90, 0.22, 0.22, 'sawtooth');
  },
  wolfDown() {
    blip(180, 60, 0.3, 0.18, 'sawtooth');
  },
  howl() {
    blip(520, 760, 0.7, 0.07, 'sine');
  },
  click() {
    blip(500, 500, 0.05, 0.1, 'sine');
  },
  win() {
    blip(523, 523, 0.14, 0.14, 'sine');
    setTimeout(() => blip(659, 659, 0.14, 0.14, 'sine'), 130);
    setTimeout(() => blip(784, 784, 0.26, 0.16, 'sine'), 260);
  },
};
