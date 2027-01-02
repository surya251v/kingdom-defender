// Kingdom Defender - body tracking to king controls.
// Turns MediaPipe pose / hand / face results into directions for the 3D king
// (in the king's own frame: +X = his right, +Y = up, -Z = forward) and into
// gesture events (jump, arrow, knife, roar, smile, surprise, conch, command).
// Nothing here touches the DOM, so it can be tested in node.

const I = { nose: 0, lEar: 7, rEar: 8, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16,
  lPi: 17, rPi: 18, lIn: 19, rIn: 20, lHip: 23, rHip: 24, lKn: 25, rKn: 26, lAn: 27, rAn: 28 };

export const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const vsub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
export const vadd = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
export const vscale = (a, s) => v3(a.x * s, a.y * s, a.z * s);
export const vlen = (a) => Math.hypot(a.x, a.y, a.z);
export const vdot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const vnorm = (a, fb = v3(0, 1, 0)) => { const l = vlen(a); return l > 1e-6 ? vscale(a, 1 / l) : { ...fb }; };
export const vlerp = (a, b, t) => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// MediaPipe world coords (x right in image, y down, z away from camera) -> king frame.
// The player faces the phone and we look at the king from behind, so it acts like a mirror.
export const toKing = (p) => v3(-p.x, -p.y, p.z);

export class BodyState {
  constructor(opts = {}) {
    this.o = { swordHand: 'R', sens: 1, ...opts };
    this.reset();
  }

  reset() {
    this.present = false; this.tPose = -9; this.tFace = -9; this.tHand = { L: -9, R: -9 };
    this.W = {}; this.vis = {}; this.img = null;
    this.legs = false;
    this.stick = { L: v3(0, 0.3, -1), R: v3(0, 0.3, -1) };
    this.open = { L: 0.5, R: 0.5 }; this.fist = { L: true, R: true };
    this.hist = { L: [], R: [] };
    this.face = { vis: false, jaw: 0, smile: 0, brow: 0, browUp: 0, wide: 0, puff: 0, pucker: 0, fierce: 0, frown: 0, funnel: 0, blinkL: 0, blinkR: 0, mood: 'calm' };
    this.bow = { state: 'idle', t: 0, power: 0, maxP: 0, steady: 0, nockT: 0, bowHand: 'L', aim: v3(0, 0, -1), lastD: 0, coolT: 0 };
    this.guard = false; this.guardT = 0;
    this.calib = null; this.calibBuf = [];
    this.root = { crouch: 0, lateral: 0, run: 0, turn: 0, rise: 0 };
    this.events = []; this.hold = {}; this.latch = {}; this.knifeCd = 0; this.cmdT = 0;
    this.bob = { slow: null, last: 0, sign: 0, peak: 0, steps: [], lastFlip: 0 };
    this.knee = { sign: 0, steps: [] };
    this.rig = this.defaultRig();
    this.frames = 0;
  }

  defaultRig() {
    return {
      upL: v3(-0.15, -1, 0), foL: v3(0, -1, -0.2), upR: v3(0.15, -1, 0), foR: v3(0, -1, -0.2),
      spine: v3(0, 1, 0), shoulders: v3(1, 0, 0), headF: v3(0, 0, -1),
      thL: null, shL: null, thR: null, shR: null, stickL: v3(0, 0.3, -1), stickR: v3(0, 0.3, -1),
    };
  }

  push(type, data = {}) { this.events.push({ type, ...data }); }

  // frame = { pose:{img,world}|null|undefined, hands:[{img,world,label}]|null|undefined, face:{blend}|null|undefined }
  // undefined means "that model did not run this frame".
  update(frame, t, dt) {
    this.frames++;
    if (frame.poses !== undefined) frame.pose = this.pickPlayer(frame.poses);
    if (frame.pose) this.updatePose(frame.pose, t, dt);
    this.present = t - this.tPose < 0.8;
    if (frame.hands !== undefined) this.updateHands(frame.hands || [], t);
    if (frame.face !== undefined) this.updateFace(frame.face, t, dt);
    if (t - this.tFace > 0.6) this.face.vis = false;
    this.updateStick(t);
    this.updateGestures(t, dt);
    this.buildRig();
  }

  // Whoever is in front of the camera is the king: take the biggest, most central person in the picture.
  pickPlayer(poses) {
    if (!poses || !poses.length) return null;
    if (poses.length === 1) return poses[0];
    let best = null, bs = -1e9;
    for (const p of poses) { const img = p.img; const x = (img[11].x + img[12].x) / 2; const sw = Math.hypot(img[11].x - img[12].x, img[11].y - img[12].y); const sc = sw * 3 - Math.abs(x - 0.5); if (sc > bs) { bs = sc; best = p; } }
    return best;
  }

  updatePose(pose, t, dt) {
    const { img, world } = pose;
    this.tPose = t; this.img = img;
    const a = 0.62;
    for (const k in I) {
      const i = I[k]; const vis = img[i].visibility ?? 1; this.vis[k] = vis;
      if (!world[i]) continue;
      const s = toKing(world[i]);
      if (vis > 0.3 || !this.W[k]) this.W[k] = this.W[k] ? vlerp(this.W[k], s, a) : s;
    }
    this.legs = (this.vis.lKn > 0.6 && this.vis.rKn > 0.6 && this.vis.lAn > 0.45 && this.vis.rAn > 0.45);
    this.knees = this.vis.lKn > 0.5 && this.vis.rKn > 0.5 && img[25].y < 0.99 && img[26].y < 0.99;
    for (const S of ['L', 'R']) {
      const h = this.hist[S]; h.push({ t, p: { ...this.W[S === 'L' ? 'lWr' : 'rWr'] } });
      while (h.length > 2 && t - h[0].t > 0.16) h.shift();
    }
    this.updateRoot(img, t, dt);
  }

  // ---- whole-body moves from the 2D picture: jump, crouch, side steps, running in place, turning ----
  updateRoot(img, t, dt) {
    const sh = { x: (img[11].x + img[12].x) / 2, y: (img[11].y + img[12].y) / 2 };
    const swN = Math.max(0.04, Math.hypot(img[11].x - img[12].x, img[11].y - img[12].y));
    const hipsVis = (img[23].visibility ?? 1) > 0.6 && (img[24].visibility ?? 1) > 0.6 && img[23].y < 0.98;
    const hipY = (img[23].y + img[24].y) / 2;
    if (!this.calib) {
      this.calibBuf.push({ shx: sh.x, shy: sh.y, sw: swN, hip: hipsVis ? hipY : null });
      if (this.calibBuf.length > 40) this.calibBuf.shift();
      if (this.calibBuf.length >= 18) {
        const b = this.calibBuf.slice(-18); const m = (f) => b.reduce((s, q) => s + f(q), 0) / b.length;
        const spread = Math.max(...b.map((q) => Math.abs(q.shy - m((q2) => q2.shy))));
        if (spread < 0.03) {
          const hips = b.filter((q) => q.hip != null);
          this.calib = { shx: m((q) => q.shx), shy: m((q) => q.shy), sw: m((q) => q.sw), hip: hips.length > 12 ? hips.reduce((s, q) => s + q.hip, 0) / hips.length : null };
          this.push('calibrated');
        }
      }
      return;
    }
    const c = this.calib;
    // jump: hips (or shoulders) rise quickly above standing height
    const ref = (c.hip != null && hipsVis) ? (c.hip - hipY) : (c.shy - sh.y) * 0.85;
    const rise = ref / c.sw;
    this.root.rise = rise;
    if (rise > 0.32 / this.o.sens && !this.latch.jump) { this.latch.jump = true; this.push('jump'); }
    if (rise < 0.12) this.latch.jump = false;
    // crouch / duck
    const drop = (sh.y - c.shy) / c.sw;
    this.root.crouch = clamp((drop - 0.22) / 0.8, 0, 1);
    // lean or step sideways (mirror: moving to your right moves the king right)
    const lat = -(sh.x - c.shx) / c.sw;
    this.root.lateral = this.root.lateral * 0.5 + clamp(lat, -2.5, 2.5) * 0.5;
    // turning: shoulder line depth
    if (this.W.lSh && this.W.rSh) {
      const s = vsub(this.W.rSh, this.W.lSh); const yaw = Math.atan2(s.z, s.x);
      const dz = Math.abs(yaw) - 0.45; this.turnHold = dz > 0 ? (this.turnHold || 0) + dt : 0;
      const want = dz > 0 && this.turnHold > 0.35 ? -Math.sign(yaw) * Math.min(1, dz * 2.2 + 0.25) : 0;
      this.root.turn += (want - this.root.turn) * Math.min(1, dt * 8);
    }
    // running in place: knees alternating, or a steady up-down bob of the shoulders
    const now = t;
    if (this.knees) { // marching or running on the spot: knees (or ankles) go up and down in turn
      let d = (img[25].y - img[26].y) / c.sw;
      if (this.legs) { const da = (img[27].y - img[28].y) / c.sw; if (Math.abs(da) > Math.abs(d)) d = da; }
      const sg = d > 0.11 ? 1 : d < -0.11 ? -1 : 0;
      if (sg !== 0 && sg !== this.knee.sign) { this.knee.sign = sg; this.knee.steps.push(now); }
    }
    const y = (hipsVis ? hipY : sh.y) / c.sw;
    const B = this.bob; if (B.slow == null) B.slow = y;
    B.slow += (y - B.slow) * Math.min(1, dt * 2.5);
    const hp = y - B.slow; const sg = hp > 0.045 ? 1 : hp < -0.045 ? -1 : 0;
    if (sg !== 0 && sg !== B.sign) { const gap = now - B.lastFlip; B.lastFlip = now; B.sign = sg; if (gap > 0.1 && gap < 0.5) B.steps.push(now); }
    const recent = (arr) => { while (arr.length && now - arr[0] > 1.1) arr.shift(); return arr.length; };
    const kn = recent(this.knee.steps), bb = recent(B.steps);
    const steps = Math.max(kn, this.knees ? 0 : bb - 1);
    const target = steps >= 2 ? clamp((steps - 1) / 4, 0.45, 1) : 0;
    this.root.run += (target - this.root.run) * Math.min(1, dt * (target > this.root.run ? 8 : 4));
  }

  updateHands(hands, t) {
    const img = this.img;
    const used = {};
    const cand = hands.map((h) => {
      let side = h.label === 'Left' ? 'R' : 'L'; // labels assume a mirrored picture; ours is not mirrored
      if (img && this.present) {
        const w = h.img[0];
        const dl = Math.hypot(w.x - img[15].x, w.y - img[15].y), dr = Math.hypot(w.x - img[16].x, w.y - img[16].y);
        side = dl < dr ? 'L' : 'R'; h._d = Math.min(dl, dr);
      }
      if (this.o.swap) side = side === 'L' ? 'R' : 'L';
      return { h, side };
    }).sort((a, b) => (a.h._d ?? 0) - (b.h._d ?? 0));
    for (const c of cand) {
      let S = c.side; if (used[S]) S = S === 'L' ? 'R' : 'L'; if (used[S]) continue; used[S] = true;
      const w = c.h.world; if (!w || !w[17]) continue;
      const d = vsub(toKing(w[5]), toKing(w[17]));
      const pw = vlen(d); if (pw < 1e-4) continue;
      this.stick[S] = vnorm(vlerp(this.stick[S], vnorm(d), 0.6));
      const size = vlen(vsub(w[9], w[0])) || 0.08;
      let o = 0; for (const k of [8, 12, 16, 20]) o += vlen(vsub(w[k], w[0])); o /= 4 * size;
      this.open[S] = o; this.fist[S] = o < 1.45;
      this.tHand[S] = t;
    }
  }

  updateStick(t) {
    for (const S of ['L', 'R']) {
      if (t - this.tHand[S] < 0.3) continue;
      const pre = S === 'L' ? 'l' : 'r';
      const inx = this.W[pre + 'In'], pi = this.W[pre + 'Pi'], wr = this.W[pre + 'Wr'], el = this.W[pre + 'El'];
      if (!wr) continue;
      let d = (inx && pi && (this.vis[pre + 'In'] > 0.4)) ? vsub(inx, pi) : null;
      if (!d || vlen(d) < 0.01) d = el ? vsub(wr, el) : v3(0, 1, -0.3);
      this.stick[S] = vnorm(vlerp(this.stick[S], vnorm(d), 0.35));
    }
  }

  updateFace(face, t, dt) {
    const F = this.face;
    if (face && face.list) { face = this.pickFace(face.list); }
    if (!face) return;
    const b = face.blend || {}; const g = (k) => b[k] || 0;
    this.tFace = t; F.vis = true;
    const s = 0.55;
    const mix = (k, v) => { F[k] = F[k] * (1 - s) + v * s; };
    mix('jaw', g('jawOpen'));
    mix('smile', (g('mouthSmileLeft') + g('mouthSmileRight')) / 2);
    mix('brow', (g('browDownLeft') + g('browDownRight')) / 2);
    mix('browUp', g('browInnerUp'));
    mix('wide', (g('eyeWideLeft') + g('eyeWideRight')) / 2);
    mix('puff', g('cheekPuff'));
    mix('pucker', g('mouthPucker'));
    F.blinkL = (F.blinkL || 0) * 0.3 + g('eyeBlinkLeft') * 0.7; F.blinkR = (F.blinkR || 0) * 0.3 + g('eyeBlinkRight') * 0.7;
    mix('frown', (g('mouthFrownLeft') + g('mouthFrownRight')) / 2); mix('funnel', g('mouthFunnel'));
    const frown = (g('mouthFrownLeft') + g('mouthFrownRight')) / 2, sneer = (g('noseSneerLeft') + g('noseSneerRight')) / 2;
    F.fierce = Math.max(F.brow * 1.15, frown * 1.2, sneer * 1.1);
    const k = 1 / this.o.sens;
    const trig = (name, cond, holdS, offCond) => {
      if (cond) { this.hold[name] = (this.hold[name] || 0) + dt; if (this.hold[name] > holdS && !this.latch[name]) { this.latch[name] = true; this.push(name); } }
      else { this.hold[name] = 0; if (offCond) this.latch[name] = false; }
    };
    trig('roar', F.jaw > 0.45 * k, 0.22, F.jaw < 0.25);
    trig('smile', F.smile > 0.5 * k && F.jaw < 0.45, 0.45, F.smile < 0.3);
    trig('surprise', F.browUp > 0.45 * k && F.wide > 0.18 * k && F.jaw < 0.4 && F.smile < 0.35, 0.35, F.browUp < 0.25);
    trig('conch', (F.puff > 0.38 * k || F.pucker > 0.55 * k) && F.jaw < 0.3 && F.smile < 0.35, 0.45, F.puff < 0.2 && F.pucker < 0.35);
    F.mood = F.jaw > 0.45 ? 'roar' : F.smile > 0.45 ? 'joy' : F.fierce > 0.35 ? 'fierce' : (F.browUp > 0.45 && F.wide > 0.18) ? 'surprise' : (F.puff > 0.38 || F.pucker > 0.55) ? 'conch' : 'calm';
  }

  pickFace(list) {
    if (!list.length) return null; if (!this.img || !this.present || list.length === 1) return list[0];
    const n = this.img[0]; let best = null, bd = 1e9;
    for (const f of list) { const p = f.lm ? f.lm[1] : null; const d = p ? Math.hypot(p.x - n.x, p.y - n.y) : 1; if (d < bd) { bd = d; best = f; } }
    return best;
  }

  velocity(S) {
    const h = this.hist[S]; if (h.length < 2) return v3();
    const a = h[0], b = h[h.length - 1]; const dt = b.t - a.t; if (dt < 0.03) return v3();
    return vscale(vsub(b.p, a.p), 1 / dt);
  }

  updateGestures(t, dt) {
    const W = this.W; if (!this.present || !W.lWr || !W.rWr || !W.nose) return;
    const S = this.o.swordHand, O = S === 'R' ? 'L' : 'R';
    const wr = { L: W.lWr, R: W.rWr };
    const d = vlen(vsub(W.lWr, W.rWr));
    const chestY = (W.lSh.y + W.rSh.y) / 2;
    // guard: both hands raised in front of the face
    const g = W.lWr.y > W.nose.y - 0.14 && W.rWr.y > W.nose.y - 0.14 && Math.abs(W.lWr.x) < 0.5 && Math.abs(W.rWr.x) < 0.5 && d < 0.75 && d > 0.04;
    this.guardT = g ? Math.min(0.3, this.guardT + dt) : Math.max(0, this.guardT - dt * 2);
    // or just the shield hand (the free hand) raised in front of the chest or face
    const oW = wr[O === 'L' ? 'L' : 'R'], shY = (W.lSh.y + W.rSh.y) / 2;
    const one = d > 0.3 && oW.y > shY - 0.1 && oW.z < -0.08 && Math.abs(oW.x) < 0.55 && vlen(this.velocity(O)) < 2.2;
    this.guardT1 = one ? Math.min(0.3, (this.guardT1 || 0) + dt) : Math.max(0, (this.guardT1 || 0) - dt * 2);
    this.guard = this.bow.state === 'idle' && (this.guardT > 0.12 || this.guardT1 > 0.12);
    // bow: bring hands together at chest height, pull one back, then hold still (or snap or drop) to let go
    const B = this.bow; B.t += dt; B.coolT = Math.max(0, B.coolT - dt);
    const low = Math.min(W.lWr.y, W.rWr.y) > -0.3 && Math.max(W.lWr.y, W.rWr.y) < W.nose.y - 0.04;
    if (B.state === 'idle') {
      B.power = 0; B.steady = 0;
      const still = vlen(this.velocity('L')) < 1.1 && vlen(this.velocity('R')) < 1.1;
      if (B.coolT <= 0 && d < 0.28 && low && still) { B.nockT += dt; if (B.nockT > 0.15) { B.state = 'nocked'; B.t = 0; B.start = { L: { ...W.lWr }, R: { ...W.rWr } }; B.maxP = 0; B.steady = 0; B.dS = d; B.lastD = d; B.spd = 0; this.push('nock'); } }
      else B.nockT = Math.max(0, B.nockT - dt);
    } else if (B.state === 'nocked' || B.state === 'drawing') {
      if (!this.present) { B.state = 'idle'; B.coolT = 0.2; return; }
      if (B.state === 'nocked' && (vlen(this.velocity('L')) > 3.2 || vlen(this.velocity('R')) > 3.2)) { B.state = 'idle'; B.nockT = 0; B.power = 0; B.coolT = 0.4; return; } // a fast swing, not a bow draw
      B.dS = B.dS * 0.5 + d * 0.5;
      const mL = vlen(vsub(W.lWr, B.start.L)), mR = vlen(vsub(W.rWr, B.start.R));
      const draw = mR > mL ? 'R' : 'L'; const bowH = draw === 'R' ? 'L' : 'R';
      B.bowHand = bowH;
      B.power = clamp((B.dS - 0.22) / 0.4, 0, 1);
      let aim = vsub(wr[bowH], wr[draw]); if (aim.z > 0.2) aim.z = -aim.z;
      B.aim = vnorm(vlerp(B.aim, vnorm(aim, v3(0, 0, -1)), 0.5), v3(0, 0, -1));
      if (B.power > 0.12) B.state = 'drawing';
      const sp = (B.dS - B.lastD) / Math.max(dt, 1e-3); B.lastD = B.dS; B.spd = B.spd * 0.6 + sp * 0.4;
      B.maxP = Math.max(B.maxP, B.power);
      if (B.power > 0.25 && Math.abs(B.spd) < 0.9) B.steady += dt; else B.steady = Math.max(0, B.steady - dt * 0.3);
      const opened = this.open[draw] > 1.7 && t - this.tHand[draw] < 0.25;
      const dropped = Math.min(W.lWr.y, W.rWr.y) < -0.3;
      const snapped = B.spd < -1.2 && B.maxP - B.power > 0.1;
      if (B.state === 'drawing' && B.maxP > 0.25 && (B.steady > 0.3 || snapped || opened || dropped || B.t > 2.6)) {
        const p = Math.max(B.power, B.maxP * 0.9);
        this.push('arrow', { power: p, aim: { ...B.aim }, hand: bowH });
        B.state = 'idle'; B.coolT = 0.3; B.nockT = 0; B.power = 0;
      } else if ((B.state === 'nocked' && B.t > 2.5) || (dropped && B.maxP <= 0.25)) {
        B.state = 'idle'; B.nockT = 0; B.power = 0; B.coolT = 0.2;
      }
    }
    // knife: a quick outward flick of the free hand
    this.knifeCd = Math.max(0, this.knifeCd - dt);
    if (B.state === 'idle' && !this.guard && this.knifeCd <= 0) {
      const v = this.velocity(O); const sp = vlen(v);
      const out = vdot(v, vnorm(v3(wr[O].x, 0, wr[O].z - 0.05), v3(O === 'L' ? -1 : 1, 0, -1)));
      if (sp > 2.6 / this.o.sens && wr[O].y > -0.1 && v.y > -0.6 * sp && out > 0.35 * sp) {
        let dir = vnorm(v); if (dir.z > 0) dir.z *= -0.5; dir = vnorm(v3(dir.x, dir.y * 0.4 + 0.05, Math.min(dir.z, -0.35)));
        this.push('knife', { dir, hand: O }); this.knifeCd = 0.5;
      }
    }
    // royal command: raise the sword high over your head and hold it
    const sw = wr[S];
    const up = sw.y > W.nose.y + 0.12 && this.stick[S].y > 0.55 && B.state === 'idle';
    this.cmdT = up ? this.cmdT + dt : 0;
    if (this.cmdT > 0.9 && !this.latch.cmd) { this.latch.cmd = true; this.push('command'); }
    if (!up) this.latch.cmd = false;
  }

  buildRig() {
    const W = this.W, R = this.rig;
    if (!W.lSh || !W.rSh) return;
    const a = 0.7;
    const dirTo = (from, to, prev, fb) => (W[from] && W[to]) ? vnorm(vlerp(prev || fb, vnorm(vsub(W[to], W[from]), fb), a), fb) : prev || fb;
    R.upL = dirTo('lSh', 'lEl', R.upL, v3(0, -1, 0)); R.foL = dirTo('lEl', 'lWr', R.foL, v3(0, -1, 0));
    R.upR = dirTo('rSh', 'rEl', R.upR, v3(0, -1, 0)); R.foR = dirTo('rEl', 'rWr', R.foR, v3(0, -1, 0));
    const shMid = vscale(vadd(W.lSh, W.rSh), 0.5);
    const hipMid = (W.lHip && W.rHip) ? vscale(vadd(W.lHip, W.rHip), 0.5) : v3(0, 0, 0);
    R.spine = vnorm(vlerp(R.spine, vnorm(vsub(shMid, hipMid)), a));
    R.shoulders = vnorm(vlerp(R.shoulders, vnorm(vsub(W.rSh, W.lSh), v3(1, 0, 0)), a), v3(1, 0, 0));
    if (W.nose && W.lEar && W.rEar) {
      const em = vscale(vadd(W.lEar, W.rEar), 0.5); const f = vsub(W.nose, em); f.y += 0.02;
      R.headF = vnorm(vlerp(R.headF, vnorm(f, v3(0, 0, -1)), a), v3(0, 0, -1));
    }
    if (this.legs) {
      R.thL = dirTo('lHip', 'lKn', R.thL, v3(0, -1, 0)); R.shL = dirTo('lKn', 'lAn', R.shL, v3(0, -1, 0));
      R.thR = dirTo('rHip', 'rKn', R.thR, v3(0, -1, 0)); R.shR = dirTo('rKn', 'rAn', R.shR, v3(0, -1, 0));
    } else { R.thL = R.shL = R.thR = R.shR = null; }
    R.stickL = this.stick.L; R.stickR = this.stick.R;
  }

  take() { const e = this.events; this.events = []; return e; }
}

// Two players (king and queen): split one camera frame into one frame per player.
// The picture is shown mirrored, so the person on the left of the screen has the larger x
// in the raw camera image. That person is the king (index 0), the other one the queen (1).
const midX = (img) => (img[11].x + img[12].x) / 2;
export function splitForTwo(frame, bodies) {
  const out = [{}, {}];
  if (frame.poses !== undefined) {
    const ps = (frame.poses || []).filter((p) => p && p.img);
    out[0].poses = []; out[1].poses = [];
    if (ps.length >= 2) {
      const s = ps.slice().sort((a, b) => midX(b.img) - midX(a.img));
      out[0].poses = [s[0]]; out[1].poses = [s[s.length - 1]];
    } else if (ps.length === 1) {
      const x = midX(ps[0].img);
      const d = bodies.map((b) => (b.img && b.present ? Math.abs(midX(b.img) - x) : null));
      let i;
      if (d[0] != null && d[1] != null) i = d[0] <= d[1] ? 0 : 1;
      else if (d[0] != null) i = d[0] < 0.2 ? 0 : 1;
      else if (d[1] != null) i = d[1] < 0.2 ? 1 : 0;
      else i = x >= 0.5 ? 0 : 1;
      out[i].poses = [ps[0]];
    }
  }
  const ref = [0, 1].map((i) => (out[i].poses && out[i].poses[0] ? out[i].poses[0].img : bodies[i].present ? bodies[i].img : null));
  const owner = (pt, lmA, lmB) => { // which player a point (a hand or a face) belongs to
    let best = -1, bd = 1e9;
    for (let i = 0; i < 2; i++) { const r = ref[i]; if (!r) continue; const d = Math.min(...[lmA, lmB].map((k) => Math.hypot(pt.x - r[k].x, pt.y - r[k].y))); if (d < bd) { bd = d; best = i; } }
    if (best < 0) best = pt.x >= 0.5 ? 0 : 1;
    return best;
  };
  if (frame.hands !== undefined) {
    out[0].hands = []; out[1].hands = [];
    for (const h of frame.hands || []) out[owner(h.img[0], 15, 16)].hands.push(h);
  }
  if (frame.face !== undefined) {
    if (!frame.face || !frame.face.list) { out[0].face = frame.face || null; out[1].face = frame.face || null; }
    else {
      const lists = [[], []];
      for (const f of frame.face.list) { const p = f.lm && f.lm[1] ? f.lm[1] : { x: 0.5, y: 0.3 }; lists[owner(p, 0, 0)].push(f); }
      out[0].face = lists[0].length ? { list: lists[0] } : null; out[1].face = lists[1].length ? { list: lists[1] } : null;
    }
  }
  return out;
}
