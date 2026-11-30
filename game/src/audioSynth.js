// audioSynth.js: every sound in MIRRORMASON is synthesised here with the Web Audio API — crystal
// chimes for a twin sync, a dull glass crunch for a break, a warm thump for a place, and a low
// shimmering drone under it all. There are no audio files and no samples.
export function createAudio() {
  let ctx = null;
  let master = null;
  let drone = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    return ctx;
  }

  /** One short oscillator note, with an optional exponential pitch slide and a delayed start. */
  function tone(freq, dur, type = 'sine', gain = 0.16, slide = 0, delay = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** A decaying burst of white noise through a biquad, for crunches and shatters. */
  function noise(dur, gain = 0.14, filterFreq = 1800, type = 'bandpass') {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    f.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(master);
    src.start(t0);
  }

  /** Four detuned triangles through a slow-swept lowpass: the bed the other sounds sit on. */
  function startAmbience() {
    if (!ensure() || drone) return;
    const t0 = ctx.currentTime;
    drone = ctx.createGain();
    drone.gain.value = 0;
    drone.gain.linearRampToValueAtTime(0.045, t0 + 4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.06;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
    for (const [f, detune] of [[98, 0], [147, 4], [196, -5], [293.7, 2]]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = 0.2;
      o.connect(g).connect(filter);
      o.start();
    }
    filter.connect(drone).connect(master);
  }

  return {
    resume() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      startAmbience();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    breakBlock(kind) { noise(0.16, 0.12, 900 + kind * 120, 'bandpass'); tone(180 + kind * 20, 0.1, 'square', 0.05, -40); },
    place(kind) { tone(150 + kind * 26, 0.09, 'triangle', 0.12, 60); noise(0.06, 0.05, 500, 'lowpass'); },
    sync() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.9 - i * 0.12, 'sine', 0.10, 0, i * 0.06));
      noise(0.5, 0.03, 5000, 'highpass');
    },
    jump() { tone(260, 0.09, 'sine', 0.045, 120); },
    fail() { tone(220, 1.3, 'sawtooth', 0.10, -170); noise(0.7, 0.12, 300, 'lowpass'); },
    win() {
      [392, 493.9, 587.3, 784, 987.8, 1174.7].forEach((f, i) => tone(f, 1.4 - i * 0.1, 'triangle', 0.11, 0, i * 0.11));
    },
    shatter() { noise(1.1, 0.18, 2600, 'highpass'); tone(90, 1.0, 'sine', 0.12, -50); },
    tick() { tone(880, 0.04, 'sine', 0.025); },
  };
}
