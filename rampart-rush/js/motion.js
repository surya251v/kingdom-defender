// Reads the body from the camera's pose landmarks and turns it into runner moves:
// run on the spot (speed and step count), jump, duck or squat (held = keep sliding), lean or step left/right.
// Works in the picture's own units, so it is the same whether the phone is upright or sideways.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const vis = (p) => p && (p.visibility == null || p.visibility > 0.5) && p.y > -0.05 && p.y < 1.05;

export class Motion {
  constructor(opts = {}) { this.sens = opts.sens || 1; this.reset(); }

  reset() {
    this.cal = null; this.buf = []; this.events = []; this.present = false; this.lastSeen = -9;
    this.latch = { jump: false, duck: false, lean: 0, hands: false }; this.lastJump = -9; this.lastDuck = -9; this.lastLane = -9;
    this.ducking = false; this.run = 0; this.steps = 0; this.stepTimes = []; this.knee = 0; this.arm = 0; this.bob = { slow: null, sign: 0, last: 0 };
    this.view = { rise: 0, drop: 0, tilt: 0, shift: 0, legs: false }; this.t = 0; this.calibProgress = 0; this.calStart = null;
  }
  take() { const e = this.events; this.events = []; return e; }
  push(type) { this.events.push(type); }

  // lm: 33 pose landmarks (x, y in 0..1 of the picture), or null when nobody is seen; aspect = picture width / height
  update(lm, t, aspect = 4 / 3) {
    const dt = clamp(t - (this.t || t), 0, 0.2); this.t = t;
    if (!lm || !vis(lm[11]) || !vis(lm[12])) {
      if (t - this.lastSeen > 0.6) { this.present = false; this.run = Math.max(0, this.run - dt * 2); this.ducking = false; }
      return;
    }
    this.present = true; this.lastSeen = t;
    const P = (i) => ({ x: (1 - lm[i].x) * aspect, y: lm[i].y, ok: vis(lm[i]) }); // mirrored like a mirror, in picture-height units
    const lS = P(11), rS = P(12), lH = P(23), rH = P(24), lK = P(25), rK = P(26), lA = P(27), rA = P(28), lW = P(15), rW = P(16), nose = P(0);
    const sh = { x: (lS.x + rS.x) / 2, y: (lS.y + rS.y) / 2 };
    const hipsOk = lH.ok && rH.ok && lH.y < 0.99 && rH.y < 0.99;
    const hp = { x: (lH.x + rH.x) / 2, y: (lH.y + rH.y) / 2 };
    const sw = Math.max(0.03, Math.hypot(lS.x - rS.x, lS.y - rS.y));

    // --- find the standing position: hold still for a moment
    if (!this.cal) {
      if (this.calStart == null) this.calStart = t;
      this.buf.push({ shx: sh.x, shy: sh.y, hip: hipsOk ? hp.y : null, sw, t });
      while (this.buf.length && t - this.buf[0].t > 1.0) this.buf.shift();
      const b = this.buf; const m = (f) => b.reduce((s, q) => s + f(q), 0) / b.length;
      const span = b.length ? t - b[0].t : 0; this.calibProgress = clamp(span / 0.9, 0, 1);
      if (b.length >= 8 && span > 0.85) {
        const my = m((q) => q.shy), msw = m((q) => q.sw);
        const spread = Math.max(...b.map((q) => Math.abs(q.shy - my))) / msw;
        // a still stance is best, but if someone keeps moving (say, running on the spot) accept a looser one after a few seconds
        const allow = 0.16 + clamp((t - this.calStart - 2.5) / 3, 0, 1) * 0.34;
        if (spread < allow) {
          const hips = b.filter((q) => q.hip != null);
          this.cal = { x: m((q) => q.shx), shy: my, sw: msw, hip: hips.length >= b.length * 0.7 ? hips.reduce((s, q) => s + q.hip, 0) / hips.length : null };
          this.push('calibrated');
        } else { this.buf.splice(0, Math.floor(b.length / 2)); this.calibProgress = 0; }
      }
      return;
    }
    const c = this.cal; const S = this.sens;

    // --- jump: the hips (or shoulders) go up well above standing height
    const rise = (c.hip != null && hipsOk) ? (c.hip - hp.y) / c.sw : (c.shy - sh.y) / c.sw * 0.9;
    const drop = (sh.y - c.shy) / c.sw;
    this.view.rise = rise; this.view.drop = drop;
    if (rise > 0.27 / S && !this.latch.jump && t - this.lastJump > 0.45) { this.latch.jump = true; this.lastJump = t; this.push('jump'); }
    if (rise < 0.1) this.latch.jump = false;
    // both hands up high also jumps (handy when your legs are out of the picture)
    const handsUp = lW.ok && rW.ok && lW.y < nose.y - 0.25 * c.sw && rW.y < nose.y - 0.25 * c.sw;
    if (handsUp && !this.latch.hands && t - this.lastJump > 0.45) { this.latch.hands = true; this.lastJump = t; this.push('jump'); }
    if (!handsUp && lW.y > sh.y && rW.y > sh.y) this.latch.hands = false;

    // --- duck / squat: shoulders drop well below standing height (not the dip just before or after a jump)
    const nearJump = t - this.lastJump < 0.4;
    if (drop > 0.5 / S && !this.latch.duck && !nearJump && rise < 0.05) { this.latch.duck = true; this.lastDuck = t; this.push('duck'); }
    if (drop < 0.3 / S) this.latch.duck = false;
    this.ducking = this.latch.duck && drop > 0.3 / S;

    // --- lean or step sideways
    const tilt = hipsOk ? Math.atan2(sh.x - hp.x, hp.y - sh.y) : 0;
    const shift = (sh.x - c.x) / c.sw;
    this.view.tilt = tilt; this.view.shift = shift;
    const dir = (tilt < -0.22 / S || shift < -0.85 / S) ? -1 : (tilt > 0.22 / S || shift > 0.85 / S) ? 1 : 0;
    if (dir !== 0 && this.latch.lean !== dir && !this.ducking) { this.latch.lean = dir; this.lastLane = t; this.push(dir < 0 ? 'left' : 'right'); }
    if (Math.abs(tilt) < 0.1 && Math.abs(shift) < 0.4) this.latch.lean = 0;

    // --- running on the spot: knees (or feet) going up and down in turn, else arms pumping, else a body bob
    const legs = (lK.ok && rK.ok && lK.y < 0.99 && rK.y < 0.99) || (lA.ok && rA.ok && lA.y < 0.99 && rA.y < 0.99);
    this.view.legs = legs;
    let stepped = false;
    if (legs) {
      let d = lK.ok && rK.ok ? (lK.y - rK.y) / c.sw : 0;
      if (lA.ok && rA.ok) { const da = (lA.y - rA.y) / c.sw; if (Math.abs(da) > Math.abs(d)) d = da; }
      const sg = d > 0.13 ? 1 : d < -0.13 ? -1 : 0;
      if (sg && sg !== this.knee) { if (this.knee) stepped = true; this.knee = sg; }
    } else if (lW.ok && rW.ok) {
      const d = (lW.y - rW.y) / c.sw; const sg = d > 0.35 ? 1 : d < -0.35 ? -1 : 0;
      if (sg && sg !== this.arm) { if (this.arm) stepped = true; this.arm = sg; }
    }
    if (!legs) { // body bob as a last resort
      const y = (hipsOk ? hp.y : sh.y) / c.sw; const B = this.bob; if (B.slow == null) B.slow = y;
      B.slow += (y - B.slow) * Math.min(1, dt * 2.5); const hpf = y - B.slow; const sg = hpf > 0.05 ? 1 : hpf < -0.05 ? -1 : 0;
      if (sg && sg !== B.sign) { const gap = t - B.last; B.last = t; if (B.sign && gap > 0.12 && gap < 0.5 && !stepped && !this.ducking) stepped = true; B.sign = sg; }
    }
    if (stepped && !this.latch.jump && t - this.lastJump > 0.35) { this.steps++; this.stepTimes.push(t); }
    while (this.stepTimes.length && t - this.stepTimes[0] > 1.3) this.stepTimes.shift();
    const n = this.stepTimes.length; const target = n >= 2 ? clamp((n - 1) / 3.2, 0.45, 1) : (t - this.lastJump < 1.2 && this.run > 0.3 ? this.run : 0);
    this.run += (target - this.run) * Math.min(1, dt * (target > this.run ? 6 : 2.2));

    // --- slowly follow the player's standing spot (they drift closer or further while playing)
    if (Math.abs(rise) < 0.12 && drop < 0.15 && drop > -0.15 && !this.latch.jump && !this.latch.duck) {
      const k = Math.min(1, dt * 0.6); c.shy += (sh.y - c.shy) * k; c.sw += (sw - c.sw) * k;
      if (c.hip != null && hipsOk) c.hip += (hp.y - c.hip) * k;
    }
    c.x += (sh.x - c.x) * Math.min(1, dt * (this.latch.lean === 0 ? 0.35 : 0.7)); // a step to the side becomes the new centre
  }
}
