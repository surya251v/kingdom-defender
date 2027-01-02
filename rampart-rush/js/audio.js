// Music and sounds made live with Web Audio (no sound files): a running rhythm on dhol and tabla
// with a bansuri-like flute over a tanpura drone, plus footsteps, coins, jumps, slides, the tiger and more.
const SA = 220; // A3
const RAAG = [0, 2, 4, 7, 9, 12, 14, 16]; // a bright five-note (Bhoopali-like) scale
const hz = (n, o = 0) => SA * Math.pow(2, n / 12 + o);

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.playing = false; this.step = 0; this.next = 0; this.tempo = 120; this.coinRun = 0; this.lastCoin = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; this.master.connect(comp); comp.connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = 0.38; this.mus.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.85; this.sfx.connect(this.master);
    const len = c.sampleRate * 1.2; const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.3; this.verb.connect(vg); vg.connect(this.master);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noiseBuf = nb;
    this.timer = setInterval(() => this.tick(), 40);
    // wind over the lake
    const w = c.createBufferSource(); w.buffer = nb; w.loop = true; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.6;
    this.wind = c.createGain(); this.wind.gain.value = 0.02; w.connect(wf); wf.connect(this.wind); this.wind.connect(this.master); w.start();
  }
  setOn(v) { this.on = v; if (this.master) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.05); }
  now() { return this.ctx ? this.ctx.currentTime : 0; }

  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  osc(type, f, t, d, bus, peak = 0.2, a = 0.005, o = {}) {
    const c = this.ctx; const x = c.createOscillator(); x.type = type; x.frequency.setValueAtTime(f, t); if (o.to) x.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || d));
    const g = c.createGain(); this.env(g, t, a, peak, d); let n = x;
    if (o.lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; n.connect(fl); n = fl; }
    if (o.vib) { const l = c.createOscillator(); l.frequency.value = o.vib; const lg = c.createGain(); lg.gain.value = o.vibAmt || 4; l.connect(lg); lg.connect(x.frequency); l.start(t); l.stop(t + a + d + 0.1); }
    n.connect(g); g.connect(bus || this.sfx); if (o.verb) g.connect(this.verb); x.start(t); x.stop(t + a + d + 0.05);
  }
  noise(t, d, bus, peak = 0.2, type = 'bandpass', f = 1000, q = 1, a = 0.003, o = {}) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + d);
    const g = c.createGain(); this.env(g, t, a, peak, d); s.connect(fl); fl.connect(g); g.connect(bus || this.sfx); if (o.verb) g.connect(this.verb); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05);
  }

  // ---------------------------------------------------------- music
  music(on, tempo = 120) { this.tempo = tempo; if (!this.ctx) { this.playing = on; return; } if (on && !this.playing) { this.next = this.ctx.currentTime + 0.08; this.step = 0; } this.playing = on; }
  setTempo(bpm) { this.tempo = bpm; }
  tick() {
    const c = this.ctx; if (!c || !this.playing || !this.on) return; const b = 60 / this.tempo / 4; // sixteenth notes
    while (this.next < c.currentTime + 0.2) { this.play(this.step, this.next, b); this.next += b; this.step++; }
  }
  play(i, t, b) {
    const M = this.mus; const p = i % 16, bar = (i >> 4) % 8;
    if (p === 0 && bar % 2 === 0) this.drone(t, b * 32);
    // dhol: deep on 1 and the "and" of 2, bright tilli on the offbeats
    if (p === 0 || p === 6 || p === 10) { this.osc('sine', 95, t, 0.32, M, 0.55, 0.002, { to: 55 }); this.noise(t, 0.05, M, 0.12, 'lowpass', 600); }
    if (p === 4 || p === 12) { this.noise(t, 0.09, M, 0.22, 'bandpass', 2300, 1.4); this.osc('triangle', 420, t, 0.06, M, 0.07, 0.002, { to: 300 }); }
    if (p % 2 === 1) this.noise(t, 0.025, M, p % 4 === 3 ? 0.06 : 0.035, 'highpass', 7000, 0.8);
    // tabla na on some sixteenths
    if ((p === 3 || p === 9 || p === 14) && Math.random() < 0.7) this.osc('sine', 520 + (p % 3) * 40, t, 0.12, M, 0.08, 0.002, { to: 480 });
    // bass line
    const bassNotes = [0, 0, 7, 5, 0, 0, 9, 7]; if (p === 0 || p === 8) this.osc('triangle', hz(bassNotes[bar] + (p === 8 ? 0 : 0), -2), t, b * 6, M, 0.18, 0.01, { lp: 500 });
    // flute melody: two-bar phrases built from the scale
    if (!this.phrase || p === 0 && bar % 2 === 0) this.phrase = this.makePhrase();
    const n = this.phrase[(bar % 2) * 16 + p]; if (n != null) this.flute(hz(RAAG[n], 1), t, b * (n >= 0 ? 3 : 2), M);
  }
  makePhrase() {
    const ph = new Array(32).fill(null); let n = 3 + (Math.random() * 3) | 0;
    const rhythm = [0, 3, 6, 8, 10, 12, 14, 16, 19, 22, 24, 26, 28];
    for (const pos of rhythm) { if (Math.random() < 0.82) { n = Math.max(0, Math.min(RAAG.length - 1, n + [-2, -1, -1, 1, 1, 2, 0][(Math.random() * 7) | 0])); ph[pos] = n; } }
    ph[28] = 0; return ph;
  }
  flute(f, t, d, bus) { this.osc('sine', f, t, d, bus, 0.09, 0.03, { vib: 5.5, vibAmt: f * 0.008, verb: true }); this.osc('triangle', f * 2, t, d * 0.7, bus, 0.012, 0.04); this.noise(t, 0.05, bus, 0.02, 'bandpass', f * 2, 3); }
  drone(t, d) { for (const [f, k] of [[hz(0, -1), 0.05], [hz(7, -1), 0.035], [hz(0, -2), 0.04]]) { this.osc('sawtooth', f, t, d, this.mus, k * 0.5, 0.5, { lp: 900, verb: true }); } }

  // ---------------------------------------------------------- effects
  foot(k = 1) { if (!this.ctx) return; const t = this.now(); this.noise(t, 0.05, this.sfx, 0.05 * k, 'lowpass', 500 + Math.random() * 200); this.osc('sine', 80, t, 0.05, this.sfx, 0.06 * k, 0.002); }
  coin() {
    if (!this.ctx) return; const t = this.now(); if (t - this.lastCoin > 0.6) this.coinRun = 0; this.lastCoin = t; this.coinRun = Math.min(this.coinRun + 1, 10);
    const f = hz(RAAG[this.coinRun % RAAG.length], 2); this.osc('sine', f, t, 0.16, this.sfx, 0.12, 0.002, { verb: true }); this.osc('triangle', f * 1.5, t + 0.045, 0.14, this.sfx, 0.06, 0.002, { verb: true });
  }
  gem() { if (!this.ctx) return; const t = this.now(); [0, 4, 7, 12, 16].forEach((n, i) => this.osc('sine', hz(n, 2), t + i * 0.05, 0.3, this.sfx, 0.1, 0.003, { verb: true })); }
  jump() { if (!this.ctx) return; const t = this.now(); this.noise(t, 0.22, this.sfx, 0.12, 'bandpass', 600, 1.2, 0.01, { to: 2400 }); this.osc('sine', 220, t, 0.18, this.sfx, 0.08, 0.005, { to: 440 }); }
  land() { if (!this.ctx) return; const t = this.now(); this.osc('sine', 110, t, 0.12, this.sfx, 0.22, 0.002, { to: 50 }); this.noise(t, 0.1, this.sfx, 0.12, 'lowpass', 700); }
  slide() { if (!this.ctx) return; const t = this.now(); this.noise(t, 0.45, this.sfx, 0.13, 'bandpass', 1800, 0.8, 0.02, { to: 700 }); }
  lane() { if (!this.ctx) return; const t = this.now(); this.noise(t, 0.14, this.sfx, 0.1, 'bandpass', 1200, 1.5, 0.01, { to: 2600 }); }
  bump() { if (!this.ctx) return; const t = this.now(); this.osc('sine', 160, t, 0.1, this.sfx, 0.15, 0.002, { to: 90 }); }
  hit() { if (!this.ctx) return; const t = this.now(); this.noise(t, 0.3, this.sfx, 0.35, 'lowpass', 900); this.osc('square', 140, t, 0.25, this.sfx, 0.1, 0.002, { to: 60, lp: 700 }); this.growl(t + 0.12, 0.9); }
  growl(t = this.now(), d = 1.0) { if (!this.ctx) return; this.osc('sawtooth', 70, t, d, this.sfx, 0.22, 0.08, { to: 48, lp: 420, vib: 18, vibAmt: 9 }); this.noise(t, d, this.sfx, 0.18, 'bandpass', 380, 2, 0.05, { to: 180 }); }
  roar() { if (!this.ctx) return; const t = this.now(); this.osc('sawtooth', 120, t, 1.3, this.sfx, 0.3, 0.1, { to: 55, lp: 900, vib: 22, vibAmt: 14, verb: true }); this.noise(t, 1.2, this.sfx, 0.25, 'bandpass', 700, 1.2, 0.08, { to: 220, verb: true }); }
  splash() { if (!this.ctx) return; const t = this.now(); this.noise(t, 0.5, this.sfx, 0.3, 'bandpass', 2000, 0.5, 0.01, { to: 300 }); this.noise(t + 0.6, 0.9, this.sfx, 0.3, 'lowpass', 1400, 0.7, 0.01, { verb: true }); }
  beep(high = false) { if (!this.ctx) return; const t = this.now(); this.osc('sine', high ? 880 : 587, t, high ? 0.5 : 0.18, this.sfx, 0.18, 0.004, { verb: true }); }
  cue() { if (!this.ctx) return; const t = this.now(); this.osc('sine', hz(12, 1), t, 0.1, this.sfx, 0.05, 0.003); }
  over() { if (!this.ctx) return; const t = this.now(); [7, 4, 2, 0].forEach((n, i) => this.osc('triangle', hz(n), t + i * 0.18, 0.4, this.sfx, 0.12, 0.01, { verb: true })); }
  cheer() { if (!this.ctx) return; const t = this.now(); [0, 4, 7, 12].forEach((n, i) => this.osc('triangle', hz(n, 1), t + i * 0.09, 0.35, this.sfx, 0.1, 0.01, { verb: true })); }
  setWind(v) { if (this.wind) this.wind.gain.setTargetAtTime(0.012 + Math.min(1, v / 25) * 0.05, this.ctx.currentTime, 0.3); }
}
