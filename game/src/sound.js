// Sound, all synthesized — no audio files, no network. A chop is a short
// filtered thump, a pickup a bright blip, a wolf a low growl, a win a little
// rising line. Everything is guarded: with no audio device the game stays
// silent instead of throwing.
export function createSound() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || !ctx || !master) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  function thump() {
    if (!ensure() || !ctx || !master) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t0);
      osc.frequency.exponentialRampToValueAtTime(55, t0 + 0.09);
      gain.gain.setValueAtTime(0.9, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.13);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    chop() {
      thump();
    },
    fell() {
      thump();
      tone(90, 0.25, 'triangle', 0.5, 45);
    },
    pick() {
      tone(660, 0.09, 'sine', 0.5, 990);
    },
    hit() {
      tone(220, 0.08, 'square', 0.35, 140);
    },
    kill() {
      tone(320, 0.3, 'sawtooth', 0.4, 60);
    },
    build() {
      tone(392, 0.12, 'triangle', 0.5);
      setTimeout(() => tone(523, 0.14, 'triangle', 0.5), 90);
    },
    eat() {
      tone(520, 0.08, 'sine', 0.45, 760);
    },
    hurt() {
      tone(140, 0.18, 'sawtooth', 0.5, 70);
    },
    howl() {
      tone(300, 0.7, 'sawtooth', 0.22, 520);
    },
    dawn() {
      tone(523, 0.16, 'triangle', 0.45);
      setTimeout(() => tone(659, 0.16, 'triangle', 0.45), 130);
      setTimeout(() => tone(784, 0.3, 'triangle', 0.45), 260);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.5), i * 150));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.45), i * 170));
    },
  };
}
