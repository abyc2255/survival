// Embervale's sounds: small procedural blips from the Web Audio API, no audio
// files at all. In Node there is no audio device, so every call is a no-op.
export function createSound() {
  let ctx = null;
  let muted = false;
  function audio() {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function blip(freq, dur, type, gain, slide) {
    if (muted) return;
    const ac = audio();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), ac.currentTime + dur);
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }
  return {
    chop() {
      blip(190, 0.09, 'square', 0.12, 90);
    },
    pickup() {
      blip(660, 0.12, 'sine', 0.14, 990);
    },
    build() {
      blip(140, 0.18, 'triangle', 0.16, 70);
      blip(280, 0.14, 'triangle', 0.1, 140);
    },
    hurt() {
      blip(130, 0.22, 'sawtooth', 0.16, 55);
    },
    wolfDown() {
      blip(320, 0.2, 'sawtooth', 0.12, 70);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => blip(f, 0.3, 'sine', 0.14), i * 130);
      });
    },
    lose() {
      [330, 262, 196].forEach((f, i) => {
        setTimeout(() => blip(f, 0.35, 'triangle', 0.12), i * 170);
      });
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
