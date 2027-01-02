// Original music and sounds, made live with Web Audio: tanpura drone, tabla rhythm,
// a plucked melody in an Indian scale, conch and shehnai-like horns, and battle effects.
const SA = 146.83; // tonic (D3)
const SCALE = [0, 1, 4, 5, 7, 8, 11, 12, 13, 16]; // Bhairav-like scale
const f = (semi, oct = 0) => SA * Math.pow(2, semi / 12 + oct);

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.mode = 'off'; this.step = 0; this.next = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.gain.value = 0.42; this.musicBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
    // a short reverb for space
    const len = c.sampleRate * 1.6; const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.28; this.verb.connect(vg); vg.connect(this.master);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noiseBuf = nb;
    this.timer = setInterval(() => this.schedule(), 50);
    this.ambience();
  }

  setOn(v) { this.on = v; if (this.master) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.05); }

  // ---------- building blocks ----------
  env(g, t, a, peak, d, end = 0.0001) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
  osc(type, freq, t, dur, bus, peak = 0.3, a = 0.005, opts = {}) {
    const c = this.ctx; const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + (opts.glide || dur));
    if (opts.detune) o.detune.value = opts.detune;
    const g = c.createGain(); this.env(g, t, a, peak, dur);
    let node = o;
    if (opts.filter) { const fl = c.createBiquadFilter(); fl.type = opts.filter; fl.frequency.value = opts.ff || 1200; fl.Q.value = opts.q || 1; node.connect(fl); node = fl; }
    node.connect(g); g.connect(bus || this.sfxBus); if (opts.verb) g.connect(this.verb);
    if (opts.vib) { const l = c.createOscillator(); l.frequency.value = opts.vib; const lg = c.createGain(); lg.gain.value = opts.vibAmt || 6; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + a + 0.1); }
    o.start(t); o.stop(t + dur + a + 0.05); return o;
  }
  noise(t, dur, bus, peak = 0.3, type = 'bandpass', ff = 1200, q = 1, a = 0.003, opts = {}) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(ff, t); fl.Q.value = q;
    if (opts.to) fl.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const g = c.createGain(); this.env(g, t, a, peak, dur);
    s.connect(fl); fl.connect(g); g.connect(bus || this.sfxBus); if (opts.verb) g.connect(this.verb);
    s.start(t, Math.random()); s.stop(t + dur + a + 0.05);
  }

  // ---------- music ----------
  music(mode) {
    if (!this.ctx) { this.mode = mode; return; }
    if (mode === this.mode) return; this.mode = mode; this.step = 0; this.next = this.ctx.currentTime + 0.1; this.phrase = null;
  }
  schedule() {
    const c = this.ctx; if (!c || this.mode === 'off' || !this.on) return;
    const bpm = this.mode === 'boss' ? 132 : this.mode === 'battle' ? 112 : 76;
    const beat = 60 / bpm / 2; // eighth notes
    while (this.next < c.currentTime + 0.25) { this.playStep(this.step, this.next, beat); this.next += beat; this.step++; }
  }
  playStep(i, t, beat) {
    const M = this.musicBus; const pos = i % 32; const cal = this.mode === 'calm';
    // tanpura: Pa Sa Sa Sa(low), one string every two beats
    if (i % 4 === 0) { const s = [f(7, -1), f(0), f(0), f(0, -1)][(i / 4) % 4]; this.tanpura(s, t); }
    if (cal && i % 2) return;
    // tabla theka (teental): Dha Dhin Dhin Dha | Dha Dhin Dhin Dha | Dha Tin Tin Ta | Ta Dhin Dhin Dha
    const bols = ['Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Tin', 'Tin', 'Ta', 'Ta', 'Dhin', 'Dhin', 'Dha'];
    if (i % 2 === 0) this.bol(bols[(i / 2) % 16], t);
    else if (!cal && Math.random() < (this.mode === 'boss' ? 0.55 : 0.3)) this.bol('te', t);
    if (this.mode === 'boss' && (pos === 0 || pos === 16 || pos === 24)) { this.osc('sine', 60, t, 0.6, M, 0.8, 0.003, { to: 38 }); this.noise(t, 0.15, M, 0.25, 'lowpass', 400); }
    // melody: phrases of plucked notes (battle) or a horn line (boss)
    if (!this.phrase || pos === 0) this.phrase = this.makePhrase();
    const n = this.phrase[pos]; if (n == null) return;
    if (this.mode === 'boss') this.horn(f(SCALE[n], 0), t, beat * 1.8, M, 0.09);
    else this.pluck(f(SCALE[n], cal ? 0 : 1), t, M, cal ? 0.12 : 0.1);
  }
  makePhrase() {
    const p = new Array(32).fill(null); let n = 4 + (Math.random() * 3 | 0);
    const rhythm = Math.random() < 0.5 ? [0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 16, 18, 19, 20, 24, 28] : [0, 3, 4, 6, 8, 11, 12, 14, 16, 19, 20, 22, 24, 26, 28];
    for (const r of rhythm) { n = Math.max(0, Math.min(SCALE.length - 1, n + [-2, -1, -1, 0, 1, 1, 2][Math.random() * 7 | 0])); p[r] = n; }
    p[28] = [0, 4, 7][Math.random() * 3 | 0]; return p;
  }
  tanpura(freq, t) {
    const M = this.musicBus;
    for (const [m, g] of [[1, 0.05], [2, 0.03], [3, 0.02], [4.01, 0.018], [5, 0.012]]) this.osc('sine', freq * m, t, 3.2, M, g, 0.04);
    this.osc('sawtooth', freq, t, 2.6, M, 0.018, 0.03, { filter: 'bandpass', ff: freq * 9, q: 6 });
  }
  bol(b, t) {
    const M = this.musicBus; const low = b === 'Dha' || b === 'Dhin'; const hi = f(12, 1); // dayan tuned to Sa
    if (low) { this.osc('sine', 115, t, 0.5, M, 0.5, 0.004, { to: 70, glide: 0.35 }); }
    if (b === 'Dha' || b === 'Ta' || b === 'Na') { this.osc('sine', hi, t, 0.22, M, 0.16); this.osc('sine', hi * 2.01, t, 0.12, M, 0.06); this.noise(t, 0.04, M, 0.12, 'bandpass', 3200, 2); }
    if (b === 'Dhin' || b === 'Tin') { this.osc('sine', hi, t, 0.45, M, 0.12, 0.004); this.osc('sine', hi * 2.93, t, 0.18, M, 0.04); }
    if (b === 'te') { this.noise(t, 0.05, M, 0.13, 'highpass', 2500, 1); }
  }
  pluck(freq, t, bus, peak = 0.1) {
    // sitar-like: bright saw through a resonant filter with a little pitch slide (meend)
    const slide = Math.random() < 0.3;
    this.osc('sawtooth', slide ? freq * 0.944 : freq, t, 0.9, bus, peak, 0.002, { to: freq, glide: slide ? 0.08 : 0.001, filter: 'bandpass', ff: freq * 3.2, q: 3, verb: true });
    this.osc('triangle', freq * 2, t, 0.35, bus, peak * 0.5, 0.002, { verb: true });
  }
  horn(freq, t, dur, bus, peak = 0.1) {
    this.osc('sawtooth', freq, t, dur, bus, peak, 0.06, { filter: 'bandpass', ff: 1400, q: 1.5, vib: 5.5, vibAmt: 5, verb: true });
    this.osc('square', freq * 2, t, dur, bus, peak * 0.25, 0.08, { filter: 'lowpass', ff: 2200, vib: 5.5, vibAmt: 8 });
  }

  // a short vocal cry made from a buzzing source shaped by vowel formants ("aah", "ohh", "uhh")
  voice(t, pitch = 1, kind = 0) {
    const c = this.ctx; const B = this.sfxBus;
    const vow = [[800, 1200, 2500], [500, 900, 2400], [640, 1190, 2390], [700, 1100, 2600]][kind % 4];
    const f0 = 150 * pitch, dur = 0.55 + Math.random() * 0.25;
    const src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.setValueAtTime(f0 * 1.25, t); src.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + 0.12); src.frequency.exponentialRampToValueAtTime(f0 * 0.55, t + dur);
    const vib = c.createOscillator(); vib.frequency.value = 7; const vg = c.createGain(); vg.gain.value = f0 * 0.04; vib.connect(vg); vg.connect(src.frequency);
    const nz = c.createBufferSource(); nz.buffer = this.noiseBuf; const ng = c.createGain(); ng.gain.value = 0.18;
    const mix = c.createGain(); src.connect(mix); nz.connect(ng); ng.connect(mix);
    const out = c.createGain(); this.env(out, t, 0.02, 0.55, dur);
    vow.forEach((fr, i) => { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(fr, t); bp.frequency.linearRampToValueAtTime(fr * 0.85, t + dur); bp.Q.value = 7 + i * 2; const g = c.createGain(); g.gain.value = [1, 0.55, 0.25][i]; mix.connect(bp); bp.connect(g); g.connect(out); });
    out.connect(B); out.connect(this.verb);
    src.start(t); vib.start(t); nz.start(t, Math.random()); src.stop(t + dur + 0.1); vib.stop(t + dur + 0.1); nz.stop(t + dur + 0.1);
  }
  ambience() { // distant battle: wind and far-off shouts and drums
    const c = this.ctx; if (!c || this.amb) return; this.amb = true;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 500; const g = c.createGain(); g.gain.value = 0.05;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.15; const lg = c.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(fl.frequency); lfo.start();
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start();
    setInterval(() => { if (!this.on || this.mode === 'off' || this.mode === 'calm') return; const t = c.currentTime; if (Math.random() < 0.5) this.voice(t, 0.8 + Math.random() * 0.6, Math.random() * 4 | 0); }, 2600);
  }

  // ---------- effects ----------
  play(name, o = {}) {
    const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime; const B = this.sfxBus;
    switch (name) {
      case 'swish': this.noise(t, 0.2, B, 0.38, 'bandpass', 600, 1.6, 0.02, { to: 3400 }); this.osc('sine', 2600, t + 0.02, 0.35, B, 0.03, 0.01, { to: 1900, verb: true }); break;
      case 'hit': this.osc('sine', 170, t, 0.2, B, 0.65, 0.002, { to: 50 }); this.noise(t, 0.09, B, 0.35, 'lowpass', 1800); this.noise(t, 0.03, B, 0.25, 'highpass', 3000); break;
      case 'clang': { const b = 700 + Math.random() * 300; for (const m of [1, 2.31, 2.76, 4.1, 5.4, 8.9]) this.osc('sine', b * m, t, 0.7 / m + 0.15, B, 0.1, 0.001, { verb: true }); this.noise(t, 0.06, B, 0.3, 'highpass', 4500); break; }
      case 'ko': this.noise(t, 0.35, B, 0.3, 'lowpass', 600, 0.7, 0.01); this.osc('sine', 110, t, 0.25, B, 0.4, 0.002, { to: 45 }); break;
      case 'twang': this.osc('triangle', 220, t, 0.25, B, 0.35, 0.001, { to: 110, glide: 0.2 }); this.noise(t + 0.02, 0.25, B, 0.12, 'bandpass', 2000, 2, 0.01, { to: 800 }); break;
      case 'twangLow': this.osc('triangle', 150, t, 0.2, B, 0.18, 0.001, { to: 80 }); break;
      case 'knife': this.noise(t, 0.14, B, 0.3, 'bandpass', 2500, 3, 0.01, { to: 5000 }); break;
      case 'whoosh': this.noise(t, 0.3, B, 0.22, 'bandpass', 500, 1, 0.05, { to: 1800 }); break;
      case 'hurt': this.osc('sawtooth', 120, t, 0.3, B, 0.35, 0.003, { to: 60, filter: 'lowpass', ff: 700 }); this.noise(t, 0.15, B, 0.3, 'lowpass', 900); break;
      case 'roar': this.noise(t, 0.9, B, 0.6, 'bandpass', 380, 1.2, 0.05, { to: 220, verb: true }); this.osc('sawtooth', 90, t, 0.9, B, 0.25, 0.05, { to: 70, filter: 'lowpass', ff: 600 }); break;
      case 'mahaRoar': this.play('roar'); this.osc('sine', 48, t, 1.4, B, 0.8, 0.02, { to: 30 }); this.noise(t + 0.1, 1.5, B, 0.4, 'lowpass', 300, 0.7, 0.05, { verb: true }); break;
      case 'heal': [0, 4, 7, 12].forEach((s, i) => this.osc('sine', f(s, 2), t + i * 0.09, 0.9, B, 0.15, 0.005, { verb: true })); break;
      case 'conch': this.horn(f(0), t, 1.2, B, 0.22); this.horn(f(0), t + 1.2, 0.9, B, 0.18); this.horn(f(7), t + 1.25, 0.8, B, 0.08); break;
      case 'horn': this.horn(f(7), t, 0.35, B, 0.18); this.horn(f(12), t + 0.38, 0.7, B, 0.18); break;
      case 'trumpet': this.osc('sawtooth', 420, t, 0.9, B, 0.22, 0.08, { to: 620, glide: 0.4, filter: 'bandpass', ff: 1600, q: 2, vib: 9, vibAmt: 25, verb: true }); break;
      case 'hawk': this.osc('sine', 2400, t, 0.5, B, 0.12, 0.01, { to: 1600, vib: 12, vibAmt: 80 }); this.noise(t, 0.6, B, 0.15, 'bandpass', 1800, 4, 0.1); break;
      case 'volley': for (let i = 0; i < 6; i++) this.noise(t + i * 0.07, 0.2, B, 0.08, 'bandpass', 1500 + Math.random() * 1500, 3, 0.01); break;
      case 'combo': this.osc('triangle', f(12, 1), t, 0.12, B, 0.12); this.osc('triangle', f(16, 1), t + 0.08, 0.2, B, 0.12); break;
      case 'shout': this.noise(t, 0.25, B, 0.12, 'bandpass', 900, 3, 0.02, { to: 600 }); break;
      case 'gallop': for (let i = 0; i < 6; i++) this.osc('sine', 90, t + i * 0.11, 0.06, B, 0.25, 0.002, { to: 60 }); break;
      case 'jump': this.noise(t, 0.2, B, 0.12, 'bandpass', 400, 1, 0.02, { to: 1200 }); break;
      case 'drumroll': for (let i = 0; i < 12; i++) this.bol(i % 2 ? 'Ta' : 'te', t + i * 0.06); this.bol('Dha', t + 0.75); break;
      case 'victory': [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => this.horn(f(s), t + i * 0.22, 0.3, B, 0.14)); this.osc('sine', 55, t, 1.2, B, 0.6, 0.003, { to: 40 }); break;
      case 'defeat': [7, 5, 4, 1, 0].forEach((s, i) => this.horn(f(s, -1), t + i * 0.35, 0.4, B, 0.14)); break;
      case 'start': this.play('conch'); break;
      case 'deathCry': this.voice(t, o.pitch || 1, o.kind || 0); break;
      case 'kingHurt': this.voice(t, 0.62, 3); break;
      case 'power': [0, 7, 12, 16, 19].forEach((s2, i) => this.osc('triangle', f(s2, 1), t + i * 0.07, 0.5, B, 0.13, 0.004, { verb: true })); this.noise(t, 0.6, B, 0.15, 'highpass', 5000, 1, 0.05, { verb: true }); break;
      case 'dinoRoar': this.noise(t, 1.4, B, 0.7, 'bandpass', 260, 1.5, 0.08, { to: 140, verb: true }); this.osc('sawtooth', 70, t, 1.4, B, 0.35, 0.1, { to: 45, filter: 'lowpass', ff: 500, vib: 18, vibAmt: 10 }); this.osc('square', 140, t + 0.1, 1.1, B, 0.08, 0.1, { to: 90, filter: 'bandpass', ff: 900, q: 3, vib: 24, vibAmt: 20 }); break;
      case 'stomp': this.osc('sine', 70, t, 0.6, B, 0.9, 0.002, { to: 28 }); this.noise(t, 0.5, B, 0.45, 'lowpass', 500, 0.7, 0.005, { verb: true }); break;
      default: break;
    }
  }
}
