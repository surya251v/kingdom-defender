// Reads the body from the camera's pose landmarks and turns it into runner moves:
// run on the spot (speed and step count), jump, duck or squat (held = keep sliding), lean or step left/right.
// Works from whatever is in the picture: the whole body is best, but the head and shoulders alone are enough.
// Measures in the picture's own units, so it is the same whether the phone is upright or sideways.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const vis = (p) => p && (p.visibility == null || p.visibility > 0.5) && p.y > -0.05 && p.y < 1.05 && p.x > -0.05 && p.x < 1.05;
export const FRAMES = ['none', 'head', 'upper', 'hips', 'full'];

export class Motion {
  constructor(opts = {}) { this.sens = opts.sens || 1; this.reset(); }

  reset() {
    this.cal = null; this.buf = []; this.events = []; this.present = false; this.lastSeen = -9; this.calStart = null;
    this.latch = { jump: false, duck: false, lean: 0, hands: false }; this.lastJump = -9; this.lastDuck = -9;
    this.ducking = false; this.run = 0; this.steps = 0; this.stepTimes = []; this.knee = 0; this.arm = 0; this.bob = { slow: null, sign: 0, last: 0 };
    this.view = { rise: 0, drop: 0, tilt: 0, shift: 0, legs: false, frame: 'none' }; this.t = 0; this.calibProgress = 0;
    this.last = null; this.goneDuck = 0; this.farT = 0;
  }
  take() { const e = this.events; this.events = []; return e; }
  push(type) { this.events.push(type); }

  // lm: 33 pose landmarks (x, y in 0..1 of the picture), or null when nobody is seen; aspect = picture width / height
  update(lm, t, aspect = 4 / 3) {
    const dt = clamp(t - (this.t || t), 0, 0.2); this.t = t;
    const P = (i) => (lm && lm[i] ? { x: (1 - lm[i].x) * aspect, y: lm[i].y, ok: vis(lm[i]) } : { x: 0, y: 0, ok: false }); // mirrored, in picture-height units
    const nose = P(0), lS = P(11), rS = P(12), lH = P(23), rH = P(24), lK = P(25), rK = P(26), lA = P(27), rA = P(28), lW = P(15), rW = P(16), lE = P(7), rE = P(8), lEy = P(2), rEy = P(5);
    const shOk = lS.ok && rS.ok;
    if (!lm || (!nose.ok && !shOk)) { this.lost(t, dt); return; }
    this.present = true; this.lastSeen = t; this.goneDuck = 0;

    const hipsOk = lH.ok && rH.ok && lH.y < 0.99 && rH.y < 0.99;
    const kneesOk = (lK.ok && rK.ok && lK.y < 0.99 && rK.y < 0.99) || (lA.ok && rA.ok && lA.y < 0.99 && rA.y < 0.99);
    const frame = kneesOk && hipsOk ? 'full' : hipsOk ? 'hips' : shOk ? 'upper' : 'head';
    this.view.frame = frame; this.view.legs = kneesOk;
    const sh = shOk ? { x: (lS.x + rS.x) / 2, y: (lS.y + rS.y) / 2 } : null;
    const hp = { x: (lH.x + rH.x) / 2, y: (lH.y + rH.y) / 2 };
    // body size: shoulder width, or guessed from the ears or eyes when the shoulders are out of the picture
    const sw = shOk ? Math.max(0.03, Math.hypot(lS.x - rS.x, lS.y - rS.y)) : lE.ok && rE.ok ? Math.hypot(lE.x - rE.x, lE.y - rE.y) * 2.5 : lEy.ok && rEy.ok ? Math.hypot(lEy.x - rEy.x, lEy.y - rEy.y) * 5.5 : null;
    // the head is the point that is almost always in view
    const head = nose.ok ? { x: nose.x, y: nose.y } : { x: sh.x, y: sh.y - 0.6 * (sw || 0.1) };

    // --- find the standing position: hold still for a moment
    if (!this.cal) {
      if (this.calStart == null) this.calStart = t;
      if (sw == null) return;
      this.buf.push({ hx: head.x, hy: head.y, shy: sh ? sh.y : null, hip: hipsOk ? hp.y : null, sw, t, rank: FRAMES.indexOf(frame) });
      while (this.buf.length && t - this.buf[0].t > 1.0) this.buf.shift();
      const b = this.buf; const m = (f) => b.reduce((s, q) => s + f(q), 0) / b.length;
      const span = b.length ? t - b[0].t : 0; const waited = t - this.calStart;
      // wait a little for a good view (knees in the picture); after a few seconds take what there is
      const need = waited > 3.5 ? 1 : waited > 2 ? 3 : 4; const rank = Math.min(...b.map((q) => q.rank));
      this.calibProgress = rank >= need ? clamp(span / 0.9, 0, 1) : 0;
      if (b.length >= 8 && span > 0.85 && rank >= need) {
        const my = m((q) => q.hy), msw = m((q) => q.sw);
        const spread = Math.max(...b.map((q) => Math.abs(q.hy - my))) / msw;
        const allow = 0.18 + clamp((waited - 2.5) / 3, 0, 1) * 0.34; // a still stance is best; accept a looser one if they keep moving
        if (spread < allow) {
          const avg = (k) => { const v = b.filter((q) => q[k] != null); return v.length >= b.length * 0.7 ? v.reduce((s, q) => s + q[k], 0) / v.length : null; };
          this.cal = { x: m((q) => q.hx), hy: my, shy: avg('shy'), hip: avg('hip'), sw: msw, frame: FRAMES[rank] };
          this.push('calibrated');
        } else { this.buf.splice(0, Math.floor(b.length / 2)); this.calibProgress = 0; }
      }
      return;
    }
    const c = this.cal; const S = this.sens; const u = c.sw;

    // --- up and down, from every part in view (hips, shoulders, head)
    const hipRise = c.hip != null && hipsOk ? (c.hip - hp.y) / u : null;
    const shRise = c.shy != null && sh ? (c.shy - sh.y) / u : null;
    const headRise = nose.ok ? (c.hy - nose.y) / u : null;
    const up = [shRise, headRise].filter((v) => v != null);
    const upper = up.length ? Math.min(...up) : -9;           // shoulders and head both going up (not just a nod)
    const rise = hipRise != null ? Math.max(hipRise, upper) : upper;
    const drop = up.length ? Math.max(...up.map((v) => -v)) : -9; // head or shoulders going down
    this.view.rise = rise; this.view.drop = drop;
    this.last = { t, rise, drop };

    // --- jump
    if (rise > 0.22 / S && !this.latch.jump && t - this.lastJump > 0.45) { this.latch.jump = true; this.lastJump = t; this.push('jump'); }
    if (rise < 0.08) this.latch.jump = false;
    // both hands up high also jumps
    const handsUp = lW.ok && rW.ok && lW.y < head.y - 0.2 * u && rW.y < head.y - 0.2 * u;
    if (handsUp && !this.latch.hands && t - this.lastJump > 0.45) { this.latch.hands = true; this.lastJump = t; this.push('jump'); }
    if (!handsUp && (!lW.ok || lW.y > head.y + 0.3 * u) && (!rW.ok || rW.y > head.y + 0.3 * u)) this.latch.hands = false;

    // --- duck / squat / bend (not the little dip just before or after a jump)
    const nearJump = t - this.lastJump < 0.35;
    if (drop > 0.38 / S && !this.latch.duck && !nearJump && rise < 0.05) { this.latch.duck = true; this.lastDuck = t; this.push('duck'); }
    if (drop < 0.22 / S) this.latch.duck = false;
    this.ducking = this.latch.duck && drop > 0.22 / S;

    // --- lean or step sideways
    const tilt = hipsOk && sh ? Math.atan2(sh.x - hp.x, hp.y - sh.y) : 0;
    const shift = (head.x - c.x) / u;
    this.view.tilt = tilt; this.view.shift = shift;
    const dir = (tilt < -0.2 / S || shift < -0.55 / S) ? -1 : (tilt > 0.2 / S || shift > 0.55 / S) ? 1 : 0;
    if (dir !== 0 && this.latch.lean !== dir && !this.ducking) { this.latch.lean = dir; this.push(dir < 0 ? 'left' : 'right'); }
    if (Math.abs(tilt) < 0.1 && Math.abs(shift) < 0.28) this.latch.lean = 0;

    // --- running on the spot: knees (or feet) in turn, else arms pumping, else the body bobbing
    let stepped = false, legs = false;
    if (kneesOk) {
      legs = true; let d = lK.ok && rK.ok ? (lK.y - rK.y) / u : 0;
      if (lA.ok && rA.ok) { const da = (lA.y - rA.y) / u; if (Math.abs(da) > Math.abs(d)) d = da; }
      const sg = d > 0.12 ? 1 : d < -0.12 ? -1 : 0;
      if (sg && sg !== this.knee) { if (this.knee) stepped = true; this.knee = sg; }
    } else if (lW.ok && rW.ok) {
      const d = (lW.y - rW.y) / u; const sg = d > 0.3 ? 1 : d < -0.3 ? -1 : 0;
      if (sg && sg !== this.arm) { if (this.arm) stepped = true; this.arm = sg; }
    }
    if (!legs) { // the body bobs up and down with each step
      const y = (hipsOk ? hp.y : sh ? sh.y : head.y) / u; const B = this.bob; if (B.slow == null) B.slow = y;
      B.slow += (y - B.slow) * Math.min(1, dt * 2.5); const hpf = y - B.slow; const sg = hpf > 0.03 ? 1 : hpf < -0.03 ? -1 : 0;
      if (sg && sg !== B.sign) { const gap = t - B.last; B.last = t; if (B.sign && gap > 0.1 && gap < 0.55 && !this.ducking) stepped = true; B.sign = sg; }
    }
    if (stepped && !this.latch.jump && t - this.lastJump > 0.35 && t - (this.lastStepT || 0) > 0.15) { this.steps++; this.stepTimes.push(t); this.lastStepT = t; }
    while (this.stepTimes.length && t - this.stepTimes[0] > 1.3) this.stepTimes.shift();
    const n = this.stepTimes.length; const target = n >= 2 ? clamp((n - 1) / 3, 0.45, 1) : (t - this.lastJump < 1.2 && this.run > 0.3 ? this.run : 0);
    this.run += (target - this.run) * Math.min(1, dt * (target > this.run ? 6 : 2.2));

    // --- follow the player's standing spot as they drift; if they moved much closer or further, start again from here
    if (sw != null && (sw / c.sw > 1.4 || sw / c.sw < 0.7)) { this.farT += dt; if (this.farT > 0.7) this.rebase(head, sh, hipsOk ? hp : null, sw); } else this.farT = 0;
    if (Math.abs(rise) < 0.12 && Math.abs(drop) < 0.15 && !this.latch.jump && !this.latch.duck) {
      const k = Math.min(1, dt * 0.6); c.hy += (head.y - c.hy) * k; if (sh && c.shy != null) c.shy += (sh.y - c.shy) * k; if (sw != null && shOk) c.sw += (sw - c.sw) * k;
      if (c.hip != null && hipsOk) c.hip += (hp.y - c.hip) * k;
      if (c.shy == null && sh) c.shy = sh.y; if (c.hip == null && hipsOk) c.hip = hp.y; // parts that come into view later
    }
    c.x += (head.x - c.x) * Math.min(1, dt * (this.latch.lean === 0 ? 0.35 : 0.7)); // a step to the side becomes the new centre
  }

  rebase(head, sh, hp, sw) { const c = this.cal; c.hy = head.y; c.x = head.x; c.shy = sh ? sh.y : null; c.hip = hp ? hp.y : null; c.sw = sw; this.farT = 0; this.latch.duck = this.latch.jump = false; }

  // nobody in the picture: if they just went down out of the bottom, that was a duck; out of the top, a jump
  lost(t, dt) {
    const L = this.last;
    if (this.cal && L && this.present && t - L.t < 0.3) {
      if (L.drop > 0.12 && !this.latch.duck && t - this.lastJump > 0.35) { this.latch.duck = true; this.lastDuck = t; this.push('duck'); this.goneDuck = 1.5; }
      else if (L.rise > 0.1 && !this.latch.jump && t - this.lastJump > 0.45) { this.latch.jump = true; this.lastJump = t; this.push('jump'); }
    }
    if (this.goneDuck > 0) { this.goneDuck -= dt; this.ducking = this.goneDuck > 0; if (!this.ducking) this.latch.duck = false; }
    this.present = t - this.lastSeen <= 0.6;
    if (!this.present) { this.run = Math.max(0, this.run - dt * 2); this.latch.jump = false; }
  }
}
