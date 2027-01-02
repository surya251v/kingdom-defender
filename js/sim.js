// A pretend player: builds MediaPipe-shaped landmark frames from a scripted skeleton.
// Used for the "Watch a demo" mode and for automated tests. It goes through the same
// BodyState code as the real camera, so the demo exercises the real gesture logic.

const lerp = (a, b, t) => a + (b - a) * t;
const L3 = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sc = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a) => Math.hypot(a.x, a.y, a.z);
const nrm = (a) => { const l = len(a) || 1; return sc(a, 1 / l); };
const toWorld = (p) => ({ x: -p.x, y: -p.y, z: p.z }); // king frame -> MediaPipe world

// two-bone arm: shoulder S, wrist target W, bend pole
function arm(S, Wt, upLen = 0.29, foLen = 0.27, pole = { x: 0, y: -1, z: 0.4 }) {
  let d = sub(Wt, S); let dl = len(d); const maxL = upLen + foLen - 0.005;
  if (dl > maxL) { d = sc(d, maxL / dl); dl = maxL; }
  const W = add(S, d);
  const a = (upLen * upLen - foLen * foLen + dl * dl) / (2 * dl); const h = Math.sqrt(Math.max(0, upLen * upLen - a * a));
  const dn = nrm(d); let p = sub(pole, sc(dn, pole.x * dn.x + pole.y * dn.y + pole.z * dn.z)); p = nrm(p);
  const E = add(add(S, sc(dn, a)), sc(p, h));
  return { E, W };
}

export class SimPlayer {
  constructor(opts = {}) {
    this.o = { swordHand: 'R', ...opts };
    this.t = 0; this.mode = 'idle'; this.modeT = 0; this.plan = null;
    this.face = { jaw: 0, smile: 0, brow: 0.1, browUp: 0, wide: 0, puff: 0 };
    this.body = { lat: 0, rise: 0, drop: 0, yaw: 0, run: 0 };
    this.wr = { L: { x: -0.18, y: 0.25, z: -0.3 }, R: { x: 0.2, y: 0.3, z: -0.35 } };
    this.stick = { L: { x: 0, y: 0.6, z: -0.8 }, R: { x: 0.1, y: 0.7, z: -0.7 } };
    this.open = { L: 0.6, R: 0.6 };
    this.cool = { react: 0, bow: 2, knife: 3, roar: 4, smile: 6, conch: 18, hawk: 25, cmd: 30, jump: 0 };
    this.kneePh = 0;
  }

  // choose what to do from the game state (the bot "sees" the battlefield)
  think(game, dt) {
    const C = this.cool; for (const k in C) C[k] -= dt;
    if (this.mode !== 'idle' && this.mode !== 'run') return;
    const kp = game.king.root.position; const f = game.forwardVec(), r = game.rightVec();
    let near = null, nd = 1e9, count = 0, warn = null, far = null, fd = 1e9;
    for (const e of game.enemies) {
      if (e.dead) continue; const dx = e.root.position.x - kp.x, dz = e.root.position.z - kp.z; const d = Math.hypot(dx, dz);
      if (d < 8) count++;
      if (d < nd) { nd = d; near = e; }
      if (e.state === 'windup' && d < e.T.reach + 1) warn = e;
      if (e.type === 'rider' && e.state === 'charge' && d < 7 && !e.passed) warn = e;
      if (d > 7 && d < 34 && d < fd) { fd = d; far = e; }
    }
    const rel = (e) => { const dx = e.root.position.x - kp.x, dz = e.root.position.z - kp.z; return { x: dx * r.x + dz * r.z, z: dx * f.x + dz * f.z, d: Math.hypot(dx, dz) }; };
    if (near) { const q = rel(near); const ang = Math.atan2(q.x, q.z); this.body.yaw = Math.abs(ang) > 0.5 ? -Math.sign(ang) * 0.75 : 0; }
    if (warn && warn.state === 'windup' && warn.atkT > warn.T.windup * 0.4 && (C.react || 0) <= 0) {
      C.react = 1.0;
      if (warn.band === 'high') return this.set('duck', 0.7);
      if (warn.band === 'low' && C.jump <= 0) { C.jump = 1.5; return this.set('jump', 0.55); }
      return this.set('guard', 0.6);
    }
    if (warn && warn.type === 'rider') { return this.set(warn.band === 'high' ? 'duck' : 'dodge', 0.8, { dir: Math.random() < 0.5 ? 1 : -1 }); }
    if (game.hp < 55 && C.smile <= 0) { C.smile = 16; return this.set('smile', 1.0); }
    if (count >= 3 && C.roar <= 0) { C.roar = 8; return this.set('roar', 0.6); }
    if (near && nd < (near.T.reach || 1.5) + 1.3 && Math.abs(Math.atan2(rel(near).x, rel(near).z)) < 0.9) { const q = rel(near); return this.set('slash', 0.32, { side: q.x > 0 ? 1 : -1, high: Math.random() < 0.5 }); }
    if (C.conch <= 0 && game.alive().length >= 4) { C.conch = 32; return this.set('conch', 0.8); }
    if (C.cmd <= 0 && game.alive().length >= 3) { C.cmd = 20; return this.set('command', 1.2); }
    if (C.hawk <= 0 && game.alive().length >= 3) { C.hawk = 26; return this.set('surprise', 0.6); }
    if (far && C.bow <= 0) { C.bow = 2.5; const q = rel(far); return this.set('bow', 1.7, { aim: nrm({ x: q.x, y: 0.05 + q.d * 0.004, z: -Math.max(1, q.z) }) }); }
    if (far && C.knife <= 0 && fd < 16) { C.knife = 3.5; const q = rel(far); return this.set('knife', 0.35, { dir: nrm({ x: q.x, y: 0.1, z: -Math.max(1, q.z) }) }); }
    const wantRun = near && nd > 13 && game.state === 'wave';
    if (wantRun && this.mode !== 'run') return this.set('run', 2.5);
    if (!wantRun && this.mode === 'run') return this.set('idle', 0.3);
  }

  set(mode, dur, plan = {}) { this.mode = mode; this.modeT = 0; this.dur = dur; this.plan = plan; }

  // update the skeleton for the current action
  step(dt) {
    this.t += dt; this.modeT += dt; const m = this.mode, k = Math.min(1, this.modeT / this.dur), P = this.plan || {};
    const S = this.o.swordHand, O = S === 'R' ? 'L' : 'R', sx = S === 'R' ? 1 : -1;
    const F = this.face; const B = this.body;
    const ease = (a, b, s) => a + (b - a) * Math.min(1, dt * s);
    // relax toward neutral
    F.jaw = ease(F.jaw, 0, 10); F.smile = ease(F.smile, 0, 8); F.puff = ease(F.puff, 0, 8); F.browUp = ease(F.browUp, 0, 8); F.wide = ease(F.wide, 0, 8);
    F.brow = ease(F.brow, 0.15, 3);
    B.drop = ease(B.drop, 0, 8); B.rise = ease(B.rise, 0, 14); B.lat = ease(B.lat, 0, 4); B.run = ease(B.run, 0, 6);
    const rest = { [S]: { x: sx * 0.24, y: 0.22, z: -0.32 }, [O]: { x: -sx * 0.2, y: 0.18, z: -0.25 } };
    let wS = rest[S], wO = rest[O], stS = { x: sx * 0.1, y: 0.75, z: -0.65 }, stO = { x: 0, y: 0.6, z: -0.8 };
    let openO = 0.6, openS = 0.6;
    if (m === 'slash') {
      F.brow = 0.6; // fierce face while slashing
      const a = P.side > 0 ? 1 : -1; const s = Math.sin(k * Math.PI);
      const x = lerp(a * 0.55, -a * 0.45, k); const y = P.high ? lerp(0.75, 0.15, k) : 0.35 + s * 0.08;
      wS = { x, y, z: -0.42 - s * 0.12 }; stS = nrm({ x: -a * 0.6, y: P.high ? 0.2 : 0.35, z: -0.8 });
    } else if (m === 'bow') {
      const aim = P.aim || { x: 0, y: 0, z: -1 };
      if (this.modeT < 0.35) { wS = { x: 0.03, y: 0.32, z: -0.38 }; wO = { x: -0.03, y: 0.32, z: -0.42 }; }
      else { const pull = Math.min(1, (this.modeT - 0.35) / 0.35); const bow = add({ x: 0, y: 0.38, z: 0 }, sc(aim, 0.55)); const draw = add(bow, sc(aim, -(0.2 + 0.42 * pull)));
        wO = bow; wS = draw; }
      stO = nrm({ x: 0, y: 1, z: 0 });
    } else if (m === 'knife') {
      const d = P.dir || { x: -sx * 0.4, y: 0.1, z: -1 }; const flick = Math.min(1, this.modeT / 0.14);
      wO = add({ x: -sx * 0.18, y: 0.45, z: -0.05 }, sc(nrm({ x: d.x - sx * 0.35, y: d.y, z: d.z }), flick * 0.5));
    } else if (m === 'duck') { B.drop = 1; }
    else if (m === 'jump') { B.rise = this.modeT < 0.35 ? 1 : 0; }
    else if (m === 'dodge') { B.lat = P.dir * 1.3; }
    else if (m === 'guard') { wS = { x: 0.1, y: 0.8, z: -0.3 }; wO = { x: -0.12, y: 0.8, z: -0.3 }; }
    else if (m === 'roar') { F.jaw = 0.85; F.brow = 0.6; }
    else if (m === 'smile') { F.smile = 0.85; }
    else if (m === 'conch') { F.puff = 0.7; }
    else if (m === 'surprise') { F.browUp = 0.8; F.wide = 0.5; }
    else if (m === 'command') { wS = { x: sx * 0.12, y: 0.95, z: -0.1 }; stS = { x: 0, y: 1, z: -0.1 }; }
    else if (m === 'run') { B.run = 1; }
    if (this.modeT >= this.dur && m !== 'idle') this.set('idle', 0.2);
    const sm = m === 'slash' || m === 'knife' ? 1 : Math.min(1, dt * 14);
    this.wr[S] = L3(this.wr[S], wS, sm); this.wr[O] = L3(this.wr[O], wO, m === 'bow' ? Math.min(1, dt * 20) : sm);
    this.stick[S] = nrm(L3(this.stick[S], stS, Math.min(1, dt * 18))); this.stick[O] = nrm(L3(this.stick[O], stO, Math.min(1, dt * 12)));
    this.open[S] = openS; this.open[O] = m === 'bow' && this.modeT > 1.5 ? 2.0 : openO;
    if (B.run > 0.5) this.kneePh += dt * 14;
  }

  // produce a MediaPipe-like frame
  frame() {
    const B = this.body; const yaw = B.yaw * 0.6;
    const cy = Math.cos(yaw), syw = Math.sin(yaw);
    const rot = (p) => ({ x: p.x * cy + p.z * syw, y: p.y, z: -p.x * syw + p.z * cy });
    const K = {};
    K.lSh = rot({ x: -0.19, y: 0.5, z: 0 }); K.rSh = rot({ x: 0.19, y: 0.5, z: 0 });
    K.lHip = { x: -0.11, y: 0, z: 0 }; K.rHip = { x: 0.11, y: 0, z: 0 };
    K.nose = rot({ x: 0, y: 0.72, z: -0.1 }); K.lEar = rot({ x: -0.08, y: 0.72, z: 0.02 }); K.rEar = rot({ x: 0.08, y: 0.72, z: 0.02 });
    const A = { L: arm(K.lSh, this.wr.L), R: arm(K.rSh, this.wr.R) };
    K.lEl = A.L.E; K.lWr = A.L.W; K.rEl = A.R.E; K.rWr = A.R.W;
    const ph = this.kneePh; const lift = B.run > 0.5 ? 1 : 0;
    const kneeUp = (s) => Math.max(0, s) * 0.3 * lift;
    K.lKn = { x: -0.11, y: -0.45 + kneeUp(Math.sin(ph)), z: -kneeUp(Math.sin(ph)) }; K.rKn = { x: 0.11, y: -0.45 + kneeUp(-Math.sin(ph)), z: -kneeUp(-Math.sin(ph)) };
    K.lAn = add(K.lKn, { x: 0, y: -0.44, z: 0.05 }); K.rAn = add(K.rKn, { x: 0, y: -0.44, z: 0.05 });
    const world = new Array(33).fill(null).map(() => ({ x: 0, y: 0, z: 0 }));
    const set = (i, p) => { world[i] = toWorld(p); };
    set(0, K.nose); for (const i of [1, 2, 3]) set(i, add(K.nose, { x: -0.035, y: 0.03, z: 0.02 })); for (const i of [4, 5, 6]) set(i, add(K.nose, { x: 0.035, y: 0.03, z: 0.02 }));
    set(7, K.lEar); set(8, K.rEar); set(9, add(K.nose, { x: -0.03, y: -0.05, z: 0 })); set(10, add(K.nose, { x: 0.03, y: -0.05, z: 0 }));
    set(11, K.lSh); set(12, K.rSh); set(13, K.lEl); set(14, K.rEl); set(15, K.lWr); set(16, K.rWr);
    for (const [S, wi, pi, ii, ti] of [['L', 15, 17, 19, 21], ['R', 16, 18, 20, 22]]) {
      const w = S === 'L' ? K.lWr : K.rWr; const d = this.stick[S];
      set(pi, add(w, sc(d, -0.04))); set(ii, add(w, sc(d, 0.045))); set(ti, add(w, { x: 0, y: 0.02, z: -0.04 }));
      void wi;
    }
    set(23, K.lHip); set(24, K.rHip); set(25, K.lKn); set(26, K.rKn); set(27, K.lAn); set(28, K.rAn);
    set(29, add(K.lAn, { x: 0, y: -0.04, z: 0.05 })); set(30, add(K.rAn, { x: 0, y: -0.04, z: 0.05 })); set(31, add(K.lAn, { x: 0, y: -0.05, z: -0.12 })); set(32, add(K.rAn, { x: 0, y: -0.05, z: -0.12 }));
    // image: body placed in the picture, shifted by leaning, rising and dropping
    const D = 2.3, foc = 0.95;
    const off = { x: -B.lat * 0.2, y: -B.rise * 0.18 + B.drop * 0.2 };
    const proj = (w) => ({ x: 0.5 + (this.o.shiftX || 0) + off.x + (w.x * foc) / (D + w.z), y: 0.62 + off.y + (w.y * foc) / (D + w.z), z: w.z, visibility: 0.99 });
    const img = world.map(proj);
    const hands = [];
    for (const S of ['L', 'R']) {
      const w = S === 'L' ? K.lWr : K.rWr; const d = this.stick[S]; const o = this.open[S];
      const hw = new Array(21).fill(null).map(() => ({ x: 0, y: 0, z: 0 }));
      const c = { x: 0, y: 0, z: 0 };
      const perp = nrm({ x: -d.y, y: d.x, z: 0.2 });
      const P = (p) => toWorld(p);
      hw[0] = P(sc(perp, -0.05));
      hw[5] = P(add(c, sc(d, 0.04))); hw[17] = P(add(c, sc(d, -0.04))); hw[9] = P(add(c, sc(d, 0.013))); hw[13] = P(add(c, sc(d, -0.013)));
      const tip = (f) => P(add(add(c, sc(d, f)), sc(perp, 0.05 * o)));
      hw[8] = tip(0.04); hw[12] = tip(0.013); hw[16] = tip(-0.013); hw[20] = tip(-0.04);
      for (let i = 0; i < 21; i++) if (!hw[i]) hw[i] = P(c);
      for (const i of [1, 2, 3, 4, 6, 7, 10, 11, 14, 15, 18, 19]) hw[i] = P(add(c, sc(perp, 0.02)));
      const wImg = proj(toWorld(w));
      const himg = hw.map((q) => ({ x: wImg.x + q.x * foc / D, y: wImg.y + q.y * foc / D, z: 0 }));
      hands.push({ img: himg, world: hw, label: S === 'R' ? 'Left' : 'Right' });
    }
    const F = this.face;
    const blend = { jawOpen: F.jaw, mouthSmileLeft: F.smile, mouthSmileRight: F.smile, browDownLeft: F.brow, browDownRight: F.brow, browInnerUp: F.browUp, eyeWideLeft: F.wide, eyeWideRight: F.wide, cheekPuff: F.puff, mouthPucker: F.puff * 0.8 };
    return { pose: { img, world }, hands, face: { blend, lm: [img[0], img[0]] } };
  }
}
