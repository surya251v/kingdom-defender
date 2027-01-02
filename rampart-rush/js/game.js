// Game rules for Rampart Rush: lanes, running, jumping, sliding, obstacles, coins, the tiger,
// speed, score and the workout tally. No drawing here, so it runs the same in the browser and in tests.

export const LANE_W = 2.3;     // metres between lane centres
export const TILE = 4;         // floor tiles are 4 m long; gaps are whole tiles
export const JUMP_V = 10;      // take-off speed (m/s)
export const GRAV = 20;        // so a jump lasts 1 s and peaks at 2.5 m
export const SLIDE_T = 0.9;    // a duck slides for this long (longer while you stay down)

const DIFF = {
  easy:   { v0: 9,  vmax: 17, ramp: 160, react: 1.9, hit: 0.34, recover: 0.05, fallOver: false },
  normal: { v0: 11, vmax: 22, ramp: 130, react: 1.5, hit: 0.5,  recover: 0.045, fallOver: false },
  hard:   { v0: 13, vmax: 27, ramp: 110, react: 1.15, hit: 0.6, recover: 0.04, fallOver: true },
};

function rng(seed) { let s = (seed >>> 0) % 2147483647 || 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor(opts = {}) {
    this.opts = { difficulty: 'normal', camera: false, seed: (Math.random() * 1e9) | 0, ...opts };
    this.reset();
  }

  reset() {
    const o = this.opts; this.D = DIFF[o.difficulty] || DIFF.normal; this.rand = rng(o.seed);
    this.state = 'ready'; this.time = 0; this.runTime = 0;
    this.p = { lane: 0, x: 0, y: 0, vy: 0, air: false, slide: 0, holdDuck: false, stumble: 0, safe: 0, dist: 0, lean: 0, bufJump: 0 };
    this.speed = this.D.v0; this.run = o.camera ? 0 : 1; this.coins = 0; this.gems = 0; this.chase = 1; this.streak = 0;
    this.obstacles = []; this.coinList = []; this.gaps = new Set(); this.nextId = 1;
    this.genZ = 40; this.tutorial = 0; this.events = []; this.overReason = '';
    this.work = { jumps: 0, ducks: 0, lanes: 0, steps: 0, activeTime: 0 };
    this.notRunT = 0; this.cause = '';
    this.generate(this.p.dist + 340);
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  takeEvents() { const e = this.events; this.events = []; return e; }
  get score() { return Math.floor(this.p.dist) + this.coins * 10 + this.gems * 50; }

  // ------------------------------------------------------------ input
  left() { this.move(-1); }
  right() { this.move(1); }
  move(d) {
    if (this.state !== 'run') return;
    const nl = clamp(this.p.lane + d, -1, 1); if (nl === this.p.lane) { this.emit('bump', { dir: d }); return; }
    this.p.lane = nl; this.work.lanes++; this.emit('lane', { dir: d });
  }
  jump() {
    if (this.state !== 'run') return; const p = this.p;
    if (p.air) { if (p.y < 0.9 && p.vy < 0) p.bufJump = 0.25; return; }
    p.vy = JUMP_V; p.air = true; p.slide = 0; if (!this.opts.camera) this.work.jumps++; this.emit('jump');
  }
  duck(hold = false) {
    if (this.state !== 'run') return; const p = this.p;
    if (p.air) { p.vy = Math.min(p.vy, -14); } // drop quickly, then slide on landing
    if (p.slide <= 0) { if (!this.opts.camera) this.work.ducks++; this.emit('slide'); }
    p.slide = SLIDE_T; p.holdDuck = hold;
  }
  release() { this.p.holdDuck = false; }
  setRun(v) { this.run = clamp(v, 0, 1); }   // 0..1 from running on the spot (camera play)
  addStep(n = 1) { this.work.steps += n; }
  // camera play counts every real jump and squat for the workout, even one made while the runner is still in the air
  countMove(kind) { if (this.state === 'run') { if (kind === 'jump') this.work.jumps++; else if (kind === 'duck') this.work.ducks++; } }

  start() { if (this.state === 'ready') { this.state = 'run'; this.emit('start'); } }

  // ------------------------------------------------------------ world building
  isGap(z) { return this.gaps.has(Math.floor(z / TILE)); }
  laneX(l) { return l * LANE_W; }

  addObs(kind, z, lanes, len) { const o = { id: this.nextId++, kind, z, lanes, len, hit: false, passed: false }; this.obstacles.push(o); return o; }
  addCoins(z0, lane, n, gapM = 2.2, arc = null) {
    for (let i = 0; i < n; i++) {
      const z = z0 + i * gapM; let y = 0.9;
      if (arc) { const u = (z - arc.z0) / arc.len; if (u > 0 && u < 1) y = 0.9 + Math.sin(u * Math.PI) * arc.h; }
      if (!arc && this.isGap(z)) continue;
      this.coinList.push({ id: this.nextId++, z, lane, y, taken: false, gem: false });
    }
  }

  // expected speed when the player gets to z (used to space things so there is time to react)
  speedAt(z) { const ahead = Math.max(0, z - this.p.dist); return Math.min(this.D.vmax, this.speed + ahead * 0.004); }

  generate(upTo) {
    const R = this.rand;
    while (this.genZ < upTo) {
      const z = this.genZ; const v = this.speedAt(z); const lvl = clamp(this.p.dist / 2200 + z / 6000, 0, 1);
      let used = 2;
      const k = this.tutorial < 4 ? ['hurdle', 'beam', 'block', 'gap'][this.tutorial++] : this.pick(lvl);
      const freeLane = (lanes) => [-1, 0, 1].filter((l) => !lanes.includes(l));
      if (k === 'hurdle') { // jump over (all lanes)
        this.addObs('hurdle', z, [-1, 0, 1], 0.4); used = 1;
        const cl = [-1, 0, 1][(R() * 3) | 0]; const jd = v * 1.0; this.addCoins(z - jd * 0.45, cl, 5, jd * 0.9 / 4, { z0: z - jd * 0.5, len: jd, h: 1.7 });
      } else if (k === 'hurdle2') { // hurdle in some lanes: jump it or go round
        const open = [-1, 0, 1][(R() * 3) | 0]; const lanes = [-1, 0, 1].filter((l) => l !== open);
        this.addObs('hurdle', z, lanes, 0.4); this.addCoins(z - 8, open, 6, 2.6); used = 1;
      } else if (k === 'beam') { // duck under (all lanes)
        this.addObs('beam', z, [-1, 0, 1], 0.5); this.addCoins(z - 5, [-1, 0, 1][(R() * 3) | 0], 5, 2.2); used = 1;
      } else if (k === 'block') { // statue in one lane: move
        const l = this.p.lane === undefined ? 0 : [-1, 0, 1][(R() * 3) | 0]; const lane = this.tutorial === 3 ? 0 : l;
        this.addObs('block', z, [lane], 1.6); const f = freeLane([lane]); this.addCoins(z - 10, f[(R() * f.length) | 0], 7, 2.2); used = 1.6;
      } else if (k === 'block2') { // statues in two lanes: move to the open one
        const open = [-1, 0, 1][(R() * 3) | 0]; const lanes = [-1, 0, 1].filter((l) => l !== open);
        this.addObs('block', z, lanes, 1.6); this.addCoins(z - 10, open, 8, 2.2); used = 1.6;
      } else if (k === 'gap') { // broken rampart: jump
        const t0 = Math.ceil((z + 1) / TILE); const tiles = lvl > 0.55 && v > 17 && R() < 0.5 ? 2 : 1;
        for (let i = 0; i < tiles; i++) this.gaps.add(t0 + i);
        const gz = t0 * TILE; const len = tiles * TILE; this.addObs('gap', gz, [-1, 0, 1], len);
        const air = v * (2 * JUMP_V / GRAV); this.addCoins(gz + len / 2 - air * 0.4, [-1, 0, 1][(R() * 3) | 0], 5, air * 0.8 / 4, { z0: gz + len / 2 - air / 2, len: air, h: 2.3 });
        used = len + 1;
      } else if (k === 'mix') { // statue in one lane and a hurdle in the others
        const lane = [-1, 0, 1][(R() * 3) | 0]; this.addObs('block', z, [lane], 1.6); this.addObs('hurdle', z + 0.6, freeLane([lane]), 0.4); used = 1.6;
      } else if (k === 'coins') {
        this.addCoins(z, [-1, 0, 1][(R() * 3) | 0], 10, 2.2); used = 22;
        if (R() < 0.25) this.coinList.push({ id: this.nextId++, z: z + 26, lane: [-1, 0, 1][(R() * 3) | 0], y: 1.2, taken: false, gem: true });
      }
      const space = v * this.D.react * (0.95 + R() * 0.55);
      this.genZ = z + used + Math.max(12, space);
    }
  }

  pick(lvl) {
    const w = { hurdle: 3, hurdle2: 2, beam: 3, block: 3, block2: 1 + lvl * 2, gap: 1.5 + lvl * 2, mix: lvl * 2.5, coins: 1.6 };
    let s = 0; for (const k in w) s += w[k]; let r = this.rand() * s;
    for (const k in w) { r -= w[k]; if (r <= 0) return k; } return 'hurdle';
  }

  // ------------------------------------------------------------ simulation
  step(dt) {
    if (this.state !== 'run') return; dt = Math.min(dt, 0.05);
    const p = this.p, D = this.D; this.time += dt;
    // speed ramps up over the run; running on the spot (camera) gives the full speed
    const target = D.v0 + (D.vmax - D.v0) * (1 - Math.exp(-this.time / D.ramp));
    this.speed += (target - this.speed) * Math.min(1, dt * 0.8);
    let v = this.speed * (this.opts.camera ? 0.72 + 0.28 * this.run : 1);
    if (p.stumble > 0) { p.stumble -= dt; v *= 0.62; }
    p.safe = Math.max(0, p.safe - dt);
    const z0 = p.dist; p.dist += v * dt; this.curV = v;
    // workout: time spent actually running on the spot
    if (this.opts.camera && this.run > 0.3) this.work.activeTime += dt;
    // the tiger: falls back while you run well, gains if you stumble or stop running
    if (this.opts.camera && this.run < 0.2) { this.notRunT += dt; if (this.notRunT > 2.5) { this.chase -= 0.05 * dt; if (this.notRunT > 2.5 && this.notRunT - dt <= 2.5) this.emit('keepRunning'); } }
    else { this.notRunT = 0; this.chase = Math.min(1, this.chase + D.recover * dt); }
    // sideways
    const tx = this.laneX(p.lane); const dx = tx - p.x; const mv = Math.sign(dx) * Math.min(Math.abs(dx), dt * 16); p.x += mv; p.lean = clamp(dx / LANE_W, -1, 1);
    // up and down
    const overGap = this.isGap(p.dist);
    if (p.air || p.vy !== 0) {
      p.vy -= GRAV * dt; p.y += p.vy * dt;
      if (p.y <= 0 && !overGap) { p.y = 0; p.vy = 0; p.air = false; this.emit('land'); if (p.bufJump > 0) { p.bufJump = 0; this.jump(); } }
    } else if (overGap) { p.air = true; p.vy = -1; }
    p.bufJump = Math.max(0, p.bufJump - dt);
    if (p.slide > 0) { if (p.holdDuck && !p.air) p.slide = Math.max(p.slide, 0.12); p.slide -= dt; if (p.slide <= 0) { p.slide = 0; this.emit('slideEnd'); } }
    // fell into the lake through a gap
    if (p.y < -1.2) { this.fall(); if (this.state !== 'run') return; }
    // obstacles
    for (const o of this.obstacles) {
      if (o.passed) continue;
      if (o.z + o.len < z0 - 1) { o.passed = true; continue; }
      if (o.kind === 'gap') { if (p.dist > o.z + o.len) { o.passed = true; if (!o.hit) this.emit('cleared', { kind: 'gap' }); } continue; }
      const front = p.dist + 0.35, back = p.dist - 0.35;
      if (front < o.z || back > o.z + o.len) { if (back > o.z + o.len) { o.passed = true; if (!o.hit && this.inLanes(o)) this.emit('cleared', { kind: o.kind }); } continue; }
      if (o.hit || !this.inLanes(o) || p.safe > 0) continue;
      let hit = false;
      if (o.kind === 'hurdle') hit = p.y < 0.72;
      else if (o.kind === 'beam') hit = p.slide <= 0;
      else if (o.kind === 'block') hit = p.y < 2.6;
      if (hit) this.hitObs(o);
    }
    // coins
    for (const c of this.coinList) {
      if (c.taken) continue; if (c.z < p.dist - 2) { c.taken = true; c.missed = true; continue; }
      if (Math.abs(c.z - p.dist) < 0.9 && Math.abs(this.laneX(c.lane) - p.x) < 1.1 && Math.abs((c.y - 0.9) - (p.slide > 0 ? 0 : p.y)) < 1.3) {
        c.taken = true; if (c.gem) { this.gems++; this.emit('gem', { c }); } else { this.coins++; this.streak++; this.emit('coin', { c, streak: this.streak }); }
      }
    }
    if (this.chase <= 0) this.over('caught');
    // tidy up and build ahead
    if (this.obstacles.length > 60) this.obstacles = this.obstacles.filter((o) => o.z + o.len > p.dist - 20);
    if (this.coinList.length > 200) this.coinList = this.coinList.filter((c) => c.z > p.dist - 10);
    for (const g of this.gaps) if (g * TILE < p.dist - 40) this.gaps.delete(g);
    this.generate(p.dist + 340);
  }

  inLanes(o) { const p = this.p; return o.lanes.some((l) => Math.abs(this.laneX(l) - p.x) < (o.kind === 'block' ? 1.35 : 1.5)); }

  hitObs(o) {
    const p = this.p; o.hit = true; this.streak = 0;
    this.chase -= this.D.hit; p.stumble = 0.8; p.safe = 1.1; this.cause = o.kind;
    if (o.kind === 'block') { // bounce into an open lane
      const free = [-1, 0, 1].filter((l) => !o.lanes.includes(l)).sort((a, b) => Math.abs(a - p.lane) - Math.abs(b - p.lane));
      if (free.length) p.lane = free[0];
    }
    this.emit('hit', { kind: o.kind, chase: this.chase });
    if (this.chase <= 0.001) this.over('caught');
  }

  fall() {
    const p = this.p;
    if (this.D.fallOver || this.chase - this.D.hit <= 0.001) { this.cause = 'gap'; this.chase = Math.min(this.chase, 0); this.over('fell'); return; }
    // the broken stones give way but you scramble back up
    this.chase -= this.D.hit; this.streak = 0; p.y = 0.2; p.vy = 12; p.air = true; p.safe = 1.2; p.stumble = 0.6;
    const o = this.obstacles.find((q) => q.kind === 'gap' && p.dist >= q.z - 1 && p.dist <= q.z + q.len + 1); if (o) o.hit = true;
    this.emit('hit', { kind: 'gap', chase: this.chase });
  }

  over(reason) { if (this.state === 'over') return; this.state = 'over'; this.overReason = reason; this.emit('over', { reason }); }

  // the next thing the player has to act on, and what to do (for the on-screen prompt)
  nextAction(maxT = 1.8) {
    const p = this.p; const v = Math.max(6, this.curV || this.speed); let best = null;
    for (const o of this.obstacles) {
      if (o.passed || o.hit || o.z + o.len < p.dist) continue; const t = (o.z - p.dist) / v; if (t > maxT) continue;
      if (o.kind !== 'gap' && !o.lanes.includes(p.lane)) continue;
      let act = o.kind === 'beam' ? 'duck' : o.kind === 'block' ? 'move' : 'jump';
      if (o.kind === 'hurdle' && o.lanes.length < 3) act = 'jump';
      if (!best || t < best.t) best = { t, act, o, dir: act === 'move' ? this.freeDir(o) : 0 };
    }
    return best;
  }
  freeDir(o) { const p = this.p; const free = [-1, 0, 1].filter((l) => !o.lanes.includes(l)).sort((a, b) => Math.abs(a - p.lane) - Math.abs(b - p.lane)); return free.length ? Math.sign(free[0] - p.lane) : 0; }

  // a rough calorie estimate: running in place about 8 kcal a minute, plus jumps and squats
  kcal() { const w = this.work; return w.activeTime / 60 * 8 + w.jumps * 0.3 + w.ducks * 0.35; }
}

// a pretend player for the demo and the tests: reacts after a delay, like a person with a camera
export class Bot {
  constructor(game, delay = 0.3, skill = 1) { this.g = game; this.delay = delay; this.skill = skill; this.planned = new Set(); this.q = []; this.t = 0; }
  update(dt) {
    const g = this.g; this.t += dt; if (g.state !== 'run') return;
    const a = g.nextAction(2.2);
    if (a && !this.planned.has(a.o.id)) {
      const v = Math.max(6, g.curV || g.speed); const d = a.o.z - g.p.dist;
      let when;
      if (a.act === 'jump') when = a.o.kind === 'gap' ? (d - 0.6 - v * 0.15) / v : (d - v * 0.45) / v;
      else if (a.act === 'duck') when = (d - v * 0.5) / v;
      else when = Math.max(0, d / v - 1.0);
      if (when < 2.0) {
        this.planned.add(a.o.id); const ok = Math.random() < this.skill; const at = this.t + Math.max(this.delay, when);
        if (a.act === 'move') { const free = [-1, 0, 1].filter((l) => !a.o.lanes.includes(l)).sort((x, y) => Math.abs(x - g.p.lane) - Math.abs(y - g.p.lane)); const n = free.length ? Math.abs(free[0] - g.p.lane) : 1; for (let i = 0; i < n; i++) this.q.push({ at: at + i * 0.25, act: ok ? 'move' : 'none', dir: a.dir }); }
        else this.q.push({ at, act: ok ? a.act : 'none', dir: a.dir });
      }
    }
    for (const e of this.q) if (!e.done && this.t >= e.at) {
      e.done = true; if (e.act === 'jump') g.jump(); else if (e.act === 'duck') g.duck(); else if (e.act === 'move') g.move(e.dir || 1);
    }
    this.q = this.q.filter((e) => !e.done);
  }
}
