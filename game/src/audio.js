// WebAudio-synthesised effects only — no audio files, no network. Every sound is
// built from oscillators and filtered noise, and the mute toggle silences them all.
export function createAudio() {
  let ctx = null;
  let enabled = true;
  let master = null;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.35;
        master.connect(ctx.destination);
      } catch {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!enabled || !ensure()) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type = 'lowpass') {
    if (!enabled || !ensure()) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    setEnabled(v) { enabled = v; },
    isEnabled() { return enabled; },
    toggle() { enabled = !enabled; return enabled; },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.4, 70); },
    mine() { noise(0.07, 0.45, 2400, 'highpass'); tone(220, 0.06, 'square', 0.18, 110); },
    pickup() { tone(660, 0.09, 'sine', 0.3, 990); },
    eat() { tone(420, 0.08, 'sine', 0.3, 300); tone(560, 0.08, 'sine', 0.22, 380); },
    craft() { tone(520, 0.07, 'square', 0.22, 520); setTimeout(() => tone(390, 0.09, 'square', 0.22, 390), 90); },
    swing() { noise(0.12, 0.25, 1600, 'bandpass'); },
    hurt() { tone(110, 0.22, 'sawtooth', 0.5, 55); noise(0.15, 0.4, 500); },
    growl() { tone(75, 0.7, 'sawtooth', 0.35, 55); tone(112, 0.6, 'sawtooth', 0.18, 80); },
    wolfDie() { tone(300, 0.4, 'sawtooth', 0.3, 60); },
    chime() { tone(523, 0.35, 'sine', 0.28); setTimeout(() => tone(784, 0.5, 'sine', 0.28), 140); },
    nightChime() { tone(392, 0.4, 'sine', 0.25); setTimeout(() => tone(262, 0.6, 'sine', 0.25), 160); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.3), i * 130)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'sine', 0.28), i * 150)); },
  };
}
