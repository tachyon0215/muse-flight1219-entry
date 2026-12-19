// Small WebAudio engine: propeller hum tied to throttle, delivery chime, thuds. No audio files.
export function makeAudio() {
  let ctx = null, osc = null, gain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 55;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    gain = ctx.createGain(); gain.gain.value = 0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
  }
  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    const t = ctx.currentTime + when;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (gain) gain.gain.value = 0; return muted; },
    engine(throttle, flying) {
      if (!ctx || !osc) return;
      osc.frequency.value = 48 + throttle * 74;
      gain.gain.value = muted || !flying ? 0 : 0.012 + throttle * 0.05;
    },
    event(name) {
      if (name === 'ring') { tone(880, 0.35, 'sine', 0.16); tone(1318, 0.5, 'sine', 0.14, 0.09); }
      if (name === 'touchdown') tone(90, 0.3, 'triangle', 0.22);
      if (name === 'scrape' || name === 'crash') { tone(60, 0.7, 'sawtooth', 0.2); tone(45, 0.9, 'square', 0.12, 0.05); }
      if (name === 'landed') { tone(659, 0.4, 'sine', 0.15); tone(880, 0.4, 'sine', 0.15, 0.14); tone(1175, 0.7, 'sine', 0.15, 0.28); }
      if (name === 'fuel') tone(440, 0.25, 'square', 0.07);
      if (name === 'takeoff') tone(523, 0.3, 'sine', 0.1);
    },
  };
}
