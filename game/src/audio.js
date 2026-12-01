// All sound is synthesised with WebAudio: no audio files, no network. The context is
// created lazily on the first user gesture, so a headless screenshot run stays silent
// and never throws.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(c.currentTime + dur + 0.02);
    } catch { /* a silent game is still a game */ }
  }

  function noise(dur, vol, lowpass) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = c.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
    } catch { /* silent */ }
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    chop() {
      noise(0.09, 0.5, 900);
      tone(140, 0.08, 'triangle', 0.35, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.3, 880);
    },
    build() {
      tone(180, 0.12, 'triangle', 0.4, 90);
      setTimeout(() => tone(520, 0.18, 'sine', 0.25, 780), 90);
    },
    eat() {
      tone(300, 0.07, 'square', 0.18, 200);
      setTimeout(() => tone(340, 0.07, 'square', 0.18, 220), 90);
    },
    hurt() {
      tone(220, 0.25, 'sawtooth', 0.35, 60);
      noise(0.15, 0.3, 500);
    },
    boar() {
      tone(90, 0.5, 'sawtooth', 0.4, 55);
      tone(65, 0.6, 'square', 0.2, 45);
    },
    repel() {
      tone(440, 0.12, 'sine', 0.3, 660);
      setTimeout(() => tone(660, 0.2, 'sine', 0.25, 880), 110);
    },
    dawn() {
      [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.28), i * 130));
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.3), i * 160));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.28), i * 200));
    },
  };
}
