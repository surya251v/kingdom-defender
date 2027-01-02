// Kingdom Defender - the battle: waves of rival kingdoms, combat, powers and effects.
import * as THREE from 'three';
import { King, buildArrowMesh } from './king.js';
import { createEnemy, animateEnemy, setFlash, TYPES } from './enemies.js';
import { buildWorld } from './world.js';
import { sprite as spriteTex } from './textures.js';
import { Dino } from './mount.js';
import { segHitsCapsule, segSegDist2 } from './geom.js';

export const DIFF = {
  easy: { dmg: 0.5, spd: 0.8, cap: -1, hp: 0.8, cd: 0.75, regen: 1.2, slash: 0.8, arrow: 1.35, assist: 0.55 },
  normal: { dmg: 1, spd: 1, cap: 0, hp: 1, cd: 1, regen: 0.5, slash: 1, arrow: 1.0, assist: 0.38 },
  hard: { dmg: 1.45, spd: 1.2, cap: 2, hp: 1.3, cd: 1.25, regen: 0, slash: 1.15, arrow: 0.85, assist: 0.25 },
};

export const KINGDOMS = [
  { id: 'north', name: 'Northern Hill Clans', color: 0x2a9d8f, trim: 0xe9c46a, intro: 'The northern army approaches!', boss: { name: 'Chief Ugraksh', hp: 22 },
    waves: [{ soldier: 4 }, { soldier: 5, spear: 2 }, { soldier: 5, spear: 2, archer: 2 }] },
  { id: 'desert', name: 'Desert Riders of Maru', color: 0xe76f51, trim: 0xf4d35e, intro: 'Riders from the desert are charging!', boss: { name: 'Sardar Rethpal', hp: 26 },
    waves: [{ soldier: 4, archer: 3 }, { rider: 2, soldier: 4, archer: 2 }, { rider: 3, soldier: 3, archer: 3 }] },
  { id: 'river', name: 'Eastern River Kingdom', color: 0x7b5ea7, trim: 0xd9a53a, intro: 'Shields of the river kingdom march on us!', boss: { name: 'Raja Jalendra', hp: 30 },
    waves: [{ shield: 4, soldier: 3 }, { spear: 4, archer: 3, shield: 2 }, { shield: 3, spear: 3, archer: 3, rider: 2 }] },
  { id: 'sea', name: 'Southern Sea Raiders', color: 0x2b6cb0, trim: 0xf1f1f1, intro: 'Raiders land on the southern shore!', boss: { name: 'Captain Samudrak', hp: 32 },
    waves: [{ soldier: 6, archer: 4 }, { rider: 3, spear: 4, archer: 3 }, { soldier: 5, shield: 3, archer: 4, rider: 2 }] },
  { id: 'fort', name: 'Western Fort Clan', color: 0x4a7c3a, trim: 0xe2b33c, intro: 'War elephants from the west!', boss: { name: 'Rani Durjaya', hp: 36 },
    waves: [{ elephant: 1, soldier: 5 }, { elephant: 1, archer: 4, spear: 3 }, { elephant: 2, shield: 3, rider: 2 }] },
  { id: 'iron', name: 'The Iron Empire', color: 0x4a4e57, trim: 0xc0c6cf, helmet: true, armour: true, intro: 'The Iron Empire brings its whole army!', boss: { name: 'Emperor Lohavarman', hp: 45 },
    waves: [{ soldier: 6, shield: 3, archer: 4 }, { elephant: 2, rider: 3, spear: 3 }, { elephant: 2, rider: 3, archer: 5, shield: 3 }] },
];

const HINTS = [
  { id: 'sword', text: 'Swing your stick like a sword', when: (g) => g.kIdx === 0 && g.waveIdx === 0 },
  { id: 'duck', text: 'Watch for DUCK and JUMP warnings', when: (g) => g.kIdx === 0 && g.waveIdx >= 1 },
  { id: 'bow', text: 'Hands together, pull one back, hold still: arrow!', when: (g) => g.enemies.some((e) => e.type === 'archer') },
  { id: 'knife', text: 'Flick your free hand out to throw a knife', when: (g) => g.kIdx >= 0 && g.time > 35 },
  { id: 'roar', text: 'Open your mouth wide and roar', when: (g) => g.time > 50 },
  { id: 'run', text: 'Run in place to charge, lean to step aside', when: (g) => g.time > 65 },
  { id: 'smile', text: 'Smile to heal and rally your archers', when: (g) => g.hp < 75 },
  { id: 'fierce', text: 'Make a fierce face for a burning sword', when: (g) => g.time > 90 },
  { id: 'command', text: 'Raise your sword high to call a volley', when: (g) => g.time > 110 },
  { id: 'conch', text: 'Puff your cheeks to blow the conch', when: (g) => g.kIdx >= 1 },
  { id: 'hawk', text: 'Raise your eyebrows wide for hawk eyes', when: (g) => g.kIdx >= 2 },
];

const V = () => new THREE.Vector3();
const _f = new THREE.Vector3(), _r = new THREE.Vector3();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Each hero (the king, and the queen in the two-player mode) keeps its own copy of these.
// Game code reads them through this.cur, the hero being handled right now.
const HERO_KEYS = ['king', 'base', 'heading', 'offset', 'tmp', 'primed', 'swingOn', 'swingOffT', 'swordSpeed', 'fury', 'trail', 'trailPts', 'trailAge', 'kingSpeed', 'invuln', 'superJumpT', 'rideT', 'dino', 'stompCd', 'body'];

export class Game {
  constructor(scene, camera, opts = {}) {
    this.scene = scene; this.camera = camera;
    this.opts = { diff: 'normal', swordHand: 'R', quality: 'high', ...opts };
    this.D = DIFF[this.opts.diff];
    this.sfx = opts.sfx || { play() {}, music() {} };
    this.hooks = { hud() {}, banner() {}, float() {}, hurt() {}, hint() {}, over() {}, msg() {}, ...(opts.hooks || {}) };
    this.world = buildWorld(scene, this.opts.quality);
    this.players = this.opts.players === 2 ? 2 : 1;
    this.heroes = [];
    for (let i = 0; i < this.players; i++) {
      const h = { idx: i, tmp: { hilt: V(), tip: V(), pHilt: V(), pTip: V() }, base: V(), heading: 0, offset: 0 };
      h.king = new King({ queen: i === 1 }); scene.add(h.king.root); h.king.setSwordHand(this.opts.swordHand);
      this.heroes.push(h);
    }
    this.cur = this.heroes[0];
    this.M = this.king.M;
    this.dustTex = spriteTex('dust'); this.glowTex = spriteTex('glow'); this.sparkTex = spriteTex('glow'); this.flashTex = spriteTex('flash'); this.starTex = spriteTex('star');
    this.petalTex = spriteTex('petal'); this.flameTex = spriteTex('flame'); this.bloodTex = spriteTex('blood'); this.smokeTex = spriteTex('smoke');
    this.particles = []; this.projectiles = []; this.rings = []; this.allies = [];
    this.arrowProto = buildArrowMesh(this.M); this.enemyArrowProto = buildArrowMesh(this.M, 0x3b2a1a);
    this.knifeProto = this.makeKnife();
    this.reset();
  }

  makeKnife() {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.28, 4), this.M.steel); b.rotation.x = -Math.PI / 2; b.position.z = -0.12; g.add(b);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 6), this.M.gold); h.rotation.x = Math.PI / 2; h.position.z = 0.05; g.add(h);
    return g;
  }

  reset() {
    for (const e of this.enemies || []) this.scene.remove(e.root);
    for (const p of this.projectiles || []) this.scene.remove(p.mesh);
    for (const p of this.particles || []) this.scene.remove(p.s);
    for (const r of this.rings || []) this.scene.remove(r.m);
    for (const a of this.allies || []) this.scene.remove(a.root);
    this.enemies = []; this.projectiles = []; this.particles = []; this.rings = []; this.allies = [];
    this.hp = 100; this.maxHp = 100; this.score = 0; this.combo = 0; this.comboT = 0; this.rage = 0; this.knives = 6; this.knifeT = 0;
    this.kIdx = 0; this.waveIdx = 0; this.cycle = 0; this.state = 'ready'; this.stateT = 0; this.time = 0;
    this.queue = []; this.spawnT = 0; this.invuln = 0; this.lastHurt = -9; this.kos = 0; this.kingdomsWon = 0;
    this.cd = { roar: 0, smile: 0, conch: 0, hawk: 0, command: 0 };
    this.hawkT = 0; this.shake = 0; this.swingId = 0;
    this.hintsShown = {}; this.hintT = 6; this.hudT = 0; this.boss = null; this.paused = false;
    if (this.players === 2) { this.maxHp = this.hp = 150; }
    for (const h of this.heroes) {
      this.cur = h;
      const side = this.players === 2 ? (h.idx === 0 ? -1.3 : 1.3) : 0;
      this.base.set(side, 0, 0); this.heading = 0; this.offset = 0; this.swingOn = false; this.swingOffT = 0; this.fury = false; this.invuln = 0;
      this.king.root.position.set(side, 0, 0); this.king.root.rotation.set(0, 0, 0);
      this.king.state.y = 0; this.king.state.vy = 0; this.king.state.air = false;
      this.superJumpT = 0; this.rideT = 0; this.stompCd = 0; this.kingSpeed = 0;
      if (this.dino) { this.king.root.remove(this.dino.root); } this.king.state.mount = 0;
    }
    this.cur = this.heroes[0];
    this.camPos = new THREE.Vector3(0, 3, 6); this.camLook = new THREE.Vector3(0, 1.3, -4);
    this.streak = 0; this.rewardIdx = 0; this.freeze = 0;
    this.firstSword = true; this.stats = { slashHits: 0, arrows: 0, knives: 0, roars: 0, dodges: 0, blocks: 0, jumps: 0 };
    this.world.setKingdom(KINGDOMS[0]);
  }

  start() { this.reset(); this.state = 'intro'; this.stateT = 0; this.startKingdom(); }

  get kingdom() { return KINGDOMS[this.kIdx % KINGDOMS.length]; }

  startKingdom() {
    const k = this.kingdom; this.world.setKingdom(k);
    const cyc = this.cycle ? ` (round ${this.cycle + 1})` : '';
    this.hooks.banner(k.intro, k.name + cyc); this.sfx.play('conch'); this.sfx.music('calm');
    this.state = 'intro'; this.stateT = 0;
  }

  startWave() {
    const k = this.kingdom; const w = k.waves[this.waveIdx];
    const q = []; for (const t in w) for (let i = 0; i < Math.round(w[t] * (this.players === 2 ? 1.5 : 1)); i++) q.push(t);
    if (this.opts.diff === 'hard') q.push('soldier', 'spear');
    for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
    this.queue = q; this.spawnT = 0.5; this.state = 'wave'; this.stateT = 0;
    this.hooks.banner(`Wave ${this.waveIdx + 1} of 3`, k.name, 1600); this.sfx.play('drumroll'); this.sfx.music('battle');
  }

  startBoss() {
    const k = this.kingdom;
    this.queue = ['soldier', 'soldier']; if (this.kIdx >= 2) this.queue.push('archer', 'spear');
    this.state = 'wave'; this.bossWave = true; this.stateT = 0; this.spawnT = 2.5;
    const b = this.spawn('boss', { name: k.boss.name, hp: Math.round(k.boss.hp * this.D.hp * (1 + this.cycle * 0.3)) });
    this.boss = b; b.summonT = 6; b.throwT = 4;
    this.hooks.banner(`${k.boss.name} rides out!`, 'Defeat the commander', 2600); this.sfx.play('conch'); this.sfx.music('boss');
  }

  forwardVec(out = V()) { return out.set(-Math.sin(this.heading), 0, -Math.cos(this.heading)); }
  rightVec(out = V()) { return out.set(Math.cos(this.heading), 0, -Math.sin(this.heading)); }

  spawn(type, boss) {
    const e = createEnemy(type, this.kingdom, boss);
    const hpMul = this.D.hp * (1 + this.cycle * 0.25);
    if (!boss) { e.hp = e.maxHp = e.T.hp * hpMul; }
    const flank = this.kIdx >= 1 && Math.random() < 0.3;
    const ang = (Math.random() - 0.5) * (flank ? 2.4 : 1.1);
    const dist = type === 'archer' ? 34 : type === 'rider' ? 44 : 36 + Math.random() * 6;
    const f = this.forwardVec(), r = this.rightVec();
    const kp = this.king.root.position;
    const x = kp.x + (f.x * Math.cos(ang) + r.x * Math.sin(ang)) * dist, z = kp.z + (f.z * Math.cos(ang) + r.z * Math.sin(ang)) * dist;
    e.root.position.set(clamp(x, -60, 60), 0, clamp(z, -140, 40));
    e.speed = e.T.speed * this.D.spd * (0.9 + Math.random() * 0.2);
    if (type === 'rider') { e.state = 'charge'; e.chargeDir = null; }
    e.pref = (this.spawnN = (this.spawnN || 0) + 1) % 2; // in the two-player mode, enemies split between the king and the queen
    this.scene.add(e.root); this.enemies.push(e);
    return e;
  }

  alive() { return this.enemies.filter((e) => !e.dead); }
  capFor() { const portrait = this.camera.aspect < 1; return (portrait ? 4 : 6) + this.D.cap + (this.players === 2 ? 2 : 0); }

  // ---------- main update ----------
  update(dt, bodyIn, t) {
    if (this.paused) return;
    dt = Math.min(dt, 0.05); this.time += dt; this.stateT += dt;
    const bodies = Array.isArray(bodyIn) ? bodyIn : [bodyIn];
    const evs = this.heroes.map((h, i) => { const b = bodies[i] || bodies[0]; h.body = b; return i < bodies.length && b.take ? b.take() : []; });
    const body = bodies[0];
    const seen = this.heroes.map((h) => !!h.body.present);
    const waiting = !seen.some(Boolean) && this.state !== 'over';
    if (waiting && this.state !== 'ready') { this.hooks.msg(this.players === 2 ? 'Step back into view so I can see you both' : 'Step back into view so I can see you'); }
    else if (this.players === 2 && this.state !== 'ready' && this.state !== 'over' && !seen[1]) this.hooks.msg('Queen, step into the right side of the picture');
    else if (this.players === 2 && this.state !== 'ready' && this.state !== 'over' && !seen[0]) this.hooks.msg('King, step into the left side of the picture');
    else this.hooks.msg('');
    this.freeze = Math.max(0, this.freeze - dt);
    const ets = waiting ? 0 : (this.hawkT > 0 ? 0.35 : 1) * (this.freeze > 0 ? 0.06 : 1);
    this.hawkT = Math.max(0, this.hawkT - dt);
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    for (const h of this.heroes) { h.invuln = Math.max(0, (h.invuln || 0) - dt); h.fury = !!(h.body.face && h.body.face.vis && h.body.face.fierce > 0.35); }

    // flow
    if (this.state === 'intro' && this.stateT > 3.6) { this.waveIdx = 0; this.startWave(); }
    else if (this.state === 'wave') this.runWave(dt * ets);
    else if (this.state === 'between' && this.stateT > 2.6) { if (this.waveIdx >= 3) this.startBoss(); else this.startWave(); }
    else if (this.state === 'victory' && this.stateT > 4.5) { this.kIdx++; if (this.kIdx % KINGDOMS.length === 0) { this.cycle++; } this.startKingdom(); }

    // each hero: movement, pose and the moves their player made
    this.heroes.forEach((h, i) => {
      this.cur = h; this.moveKing(dt, h.body, evs[i]);
      if (this.state !== 'over' && this.state !== 'ready') for (const e of evs[i]) this.onEvent(e, h.body);
    });
    if (this.players === 2) this.keepTogether(dt);
    // regen and knives
    if (this.time - this.lastHurt > 4 && this.hp > 0) this.hp = Math.min(this.maxHp, this.hp + this.D.regen * dt);
    this.knifeT += dt; if (this.knifeT > 2.2) { this.knifeT = 0; this.knives = Math.min(6, this.knives + 1); }
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;

    for (const h of this.heroes) { this.cur = h; this.swordCombat(dt, h.body); }
    this.cur = this.heroes[0];
    this.updateEnemies(dt * ets, t, dt);
    this.updateProjectiles(dt, ets);
    this.updateAllies(dt);
    this.updateFx(dt);
    this.updateCamera(dt);
    this.cur = this.heroes[0];
    this.world.update(dt, t, this.king.root.position);
    this.updateHints(dt);
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 0.1; this.emitHud(body); }
  }

  // two heroes: keep a little space between them, and don't let one wander far from the other
  keepTogether(dt) {
    const [a, b] = this.heroes; const d = V().subVectors(b.base, a.base).setY(0); const l = d.length() || 1e-3;
    if (l < 1.5) { const p = d.multiplyScalar((1.5 - l) / l * 0.5); a.base.sub(p); b.base.add(p); }
    else if (l > 12) { const p = d.multiplyScalar((l - 12) / l * 0.5 * Math.min(1, dt * 4)); a.base.add(p); b.base.sub(p); }
  }

  // which hero an enemy goes after: the nearest one whose player is in view
  targetOf(e) {
    if (this.players === 1) return this.heroes[0];
    if (e.tgt && (e.tgtT -= 1 / 30) > 0) return e.tgt;
    const p = e.root.position; let best = null, bd = 1e9;
    for (const h of this.heroes) { const q = h.king.root.position; let d = Math.hypot(q.x - p.x, q.z - p.z); if (!h.body || !h.body.present) d += 30; if (e.tgt === h) d -= 2; if (e.pref !== h.idx) d += 3; if (d < bd) { bd = d; best = h; } }
    e.tgt = best; e.tgtT = 1.5; return best;
  }

  runWave(dt) {
    this.spawnT -= dt;
    const alive = this.alive();
    const weight = alive.reduce((s, e) => s + (e.type === 'elephant' ? 2 : e.type === 'boss' ? 0 : 1), 0);
    if (this.queue.length && this.spawnT <= 0 && weight < this.capFor()) {
      const t = this.queue.shift(); this.spawn(t); this.spawnT = (this.bossWave ? 2.4 : 1.5) / this.D.spd;
    }
    if (!this.queue.length && alive.length === 0 && this.stateT > 1) {
      if (this.bossWave) { this.bossWave = false; this.boss = null; this.state = 'victory'; this.stateT = 0; this.kingdomsWon++;
        this.hp = Math.min(this.maxHp, this.hp + 25); this.hooks.banner('Victory!', `The ${this.kingdom.name} retreat`, 4000); this.sfx.play('victory'); this.sfx.music('calm');
        this.burst(this.king.root.position.clone().add(new THREE.Vector3(0, 2, 0)), 40, 'petal'); }
      else { this.waveIdx++; this.state = 'between'; this.stateT = 0; }
    }
  }

  moveKing(dt, body, ev) {
    const info = (body.present !== false && body.root) || { crouch: 0, lateral: 0, run: 0, turn: 0 };
    const over = this.state === 'over' || this.state === 'ready';
    const run = over ? 0 : (info.run || 0), turn = over ? 0 : (info.turn || 0);
    this.heading += turn * 1.5 * dt;
    const f = this.forwardVec(), r = this.rightVec();
    let spd = run * 4.6 * (this.rideT > 0 ? 1.6 : 1);
    this.base.addScaledVector(f, spd * dt);
    const lat = clamp(info.lateral || 0, -2, 2);
    if (Math.abs(lat) > 0.95) { const s = Math.sign(lat) * Math.min(1, Math.abs(lat) - 0.95) * 3; this.base.addScaledVector(r, s * dt); spd += Math.abs(s); }
    this.base.x = clamp(this.base.x, -28, 28); this.base.z = clamp(this.base.z, -80, 9);
    this.offset += (clamp(lat, -1.4, 1.4) * 0.75 - this.offset) * Math.min(1, dt * 12);
    const kr = this.king.root;
    kr.position.set(this.base.x + r.x * this.offset, 0, this.base.z + r.z * this.offset);
    kr.rotation.y = this.heading;
    const jump = ev.some((e) => e.type === 'jump');
    if (jump) { this.stats.jumps++; this.sfx.play('jump'); }
    this.superJumpT = Math.max(0, this.superJumpT - dt);
    const jumpPower = this.superJumpT > 0 ? 9.5 : this.rideT > 0 ? 6 : 4.3;
    this.king.pose(body.rig, { crouch: info.crouch, jump, speed: spd, jumpPower }, dt, this.time);
    if (this.king.state.landed) { this.king.state.landed = false; if (this.king.state.bigJump) this.groundStomp(); }
    if (this.rideT > 0) {
      this.rideT -= dt; this.dino.update(dt, spd, this.time, ev.some((e) => e.type === 'roar'));
      this.stompCd -= dt;
      if (this.stompCd <= 0) { const kp = this.king.root.position, f = this.forwardVec(); for (const e of this.enemies) { if (e.dead) continue; const d = e.root.position.clone().sub(kp).setY(0); const fwd = d.dot(f); if (d.length() < 3.0 && fwd > -0.5) { this.stompCd = 0.45; e.vel.addScaledVector(d.normalize(), 6).add(V().set(0, 3, 0)); this.damage(e, 3, 'dino'); this.sfx.play('hit'); this.flash(this.enemyCenter(e), 1.2); this.shake = Math.max(this.shake, 0.2); } } }
      if (this.rideT <= 0) { this.dismount(); this.hooks.banner('The dinosaur returns to the forest', '', 1600); }
    }
    this.king.weapons(body, this.fury, this.time);
    this.king.expression(body.face, dt);
    this.kingSpeed = spd;
  }

  isGuarding() { return this.king.shield.visible && this.king.guardK > 0.45; }

  kingCapsule() {
    const p = this.king.root.position, st = this.king.state;
    return { x: p.x, z: p.z, y0: st.y + 0.05, y1: st.y + 1.85 * (1 - 0.36 * st.crouch), r: 0.36 };
  }

  onEvent(e, body) {
    const kp = this.king.root.position;
    if (e.type === 'arrow') {
      const hand = (e.hand === 'R' ? this.king.R.hand : this.king.L.hand).getWorldPosition(V());
      const dir = new THREE.Vector3(e.aim.x, e.aim.y, e.aim.z).applyQuaternion(this.king.root.quaternion).normalize();
      const speed = 26 + 24 * e.power;
      const tgt = this.assist(hand, dir, this.D.assist + 0.1);
      const vel = tgt ? this.ballistic(hand, tgt, speed, 6) : dir.multiplyScalar(speed);
      this.addProjectile('arrow', hand, vel, { dmg: 1 + 3 * e.power, pierce: e.power > 0.75 ? 3 : 1, g: 6 });
      this.sfx.play('twang'); this.stats.arrows++;
    } else if (e.type === 'knife') {
      if (this.knives <= 0) { this.hooks.float('No knives', kp.clone().add(V().set(0, 2.2, 0)), 'warn'); return; }
      this.knives--;
      const hand = (e.hand === 'R' ? this.king.R.hand : this.king.L.hand).getWorldPosition(V());
      const dir = new THREE.Vector3(e.dir.x, e.dir.y, e.dir.z).applyQuaternion(this.king.root.quaternion).normalize();
      const tgt = this.assist(hand, dir, this.D.assist + 0.25);
      const vel = tgt ? tgt.sub(hand).normalize().multiplyScalar(24) : dir.multiplyScalar(24);
      this.addProjectile('knife', hand, vel, { dmg: 1.6, pierce: 1, g: 0 });
      this.sfx.play('knife'); this.stats.knives++;
    } else if (e.type === 'roar') {
      if (this.cd.roar > 0) return;
      const maha = this.rage >= 100; this.cd.roar = 7 * this.D.cd; this.stats.roars++;
      if (maha) this.rage = 0;
      this.roar(maha);
    } else if (e.type === 'smile') {
      if (this.cd.smile > 0) return; this.cd.smile = 14 * this.D.cd;
      const heal = this.opts.diff === 'easy' ? 25 : 18; this.hp = Math.min(this.maxHp, this.hp + heal);
      this.hooks.float(`+${heal} health`, kp.clone().add(V().set(0, 2.4, 0)), 'heal');
      this.burst(kp.clone().add(V().set(0, 3.5, 0)), 36, 'petal'); this.sfx.play('heal');
      this.volley(8); this.hooks.banner('The kingdom cheers!', 'Your smile heals you and rallies the archers', 1800);
    } else if (e.type === 'command') {
      if (this.cd.command > 0) return; this.cd.command = 16 * this.D.cd;
      this.volley(16); this.sfx.play('horn'); this.hooks.banner('Archers, loose!', '', 1400);
    } else if (e.type === 'conch') {
      if (this.cd.conch > 0) return; this.cd.conch = 28 * this.D.cd;
      this.allyElephant(); this.sfx.play('conch'); this.hooks.banner('The royal elephant charges!', '', 1800);
    } else if (e.type === 'surprise') {
      if (this.cd.hawk > 0) return; this.cd.hawk = 20 * this.D.cd; this.hawkT = 4;
      this.sfx.play('hawk'); this.hooks.banner('Hawk eyes', 'Time slows down', 1400);
    }
  }

  assist(from, dir, cone) {
    let best = null, bestA = cone;
    for (const e of this.enemies) {
      if (e.dead) continue; const c = this.enemyCenter(e); const to = c.clone().sub(from); const d = to.length(); if (d > 60) continue;
      const a = Math.acos(clamp(to.normalize().dot(dir), -1, 1)); if (a < bestA) { bestA = a; best = c; }
    }
    return best;
  }
  ballistic(from, to, speed, g) {
    const d = to.clone().sub(from); const T = Math.max(0.15, d.length() / speed);
    return d.multiplyScalar(1 / T).add(V().set(0, 0.5 * g * T, 0));
  }
  enemyCenter(e) { const p = e.root.position; const h = e.type === 'elephant' ? 2.4 : e.type === 'rider' ? 1.9 : e.type === 'boss' ? 1.5 : 1.15; return V().set(p.x, h, p.z); }
  enemyCapsule(e) { const p = e.root.position; const T = e.T; const s = e.type === 'boss' ? 1.32 : 1; return { x: p.x, z: p.z, y0: e.type === 'elephant' ? 0.8 : 0.2, y1: T.h + 0.15, r: T.r * s + 0.12 }; }

  addProjectile(kind, pos, vel, o = {}) {
    const proto = kind === 'knife' ? this.knifeProto : kind === 'earrow' || kind === 'spear' ? this.enemyArrowProto : this.arrowProto;
    const mesh = proto.clone(); mesh.position.copy(pos); if (kind === 'spear') mesh.scale.set(2, 2, 2.6);
    this.scene.add(mesh);
    const p = { kind, mesh, pos: pos.clone(), prev: pos.clone(), vel: vel.clone(), life: 4, hit: new Set(), g: o.g ?? 9.8, hero: this.cur, ...o };
    this.projectiles.push(p); return p;
  }

  volley(n) {
    const targets = this.alive(); if (!targets.length) return;
    const kp = this.king.root.position; const back = this.forwardVec().multiplyScalar(-10);
    for (let i = 0; i < n; i++) {
      const e = targets[i % targets.length]; const tgt = this.enemyCenter(e).add(V().set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6));
      const st = kp.clone().add(back).add(V().set((Math.random() - 0.5) * 14, 14 + Math.random() * 5, 0));
      const T = 1.1 + Math.random() * 0.4; const vel = tgt.clone().sub(st).multiplyScalar(1 / T).add(V().set(0, 0.5 * 9.8 * T, 0));
      setTimeout(() => this.addProjectile('volley', st, vel, { dmg: 1.2, pierce: 1, g: 9.8, ally: true }), i * 60);
    }
    this.sfx.play('volley');
  }

  allyElephant() {
    const k = { id: 'royal', color: 0xf08a24, trim: 0xd9a53a };
    const e = createEnemy('elephant', k); const f = this.forwardVec(), r = this.rightVec();
    const kp = this.king.root.position; const side = Math.random() < 0.5 ? -1 : 1;
    const start = kp.clone().addScaledVector(f, 9).addScaledVector(r, side * 26);
    e.root.position.copy(start); e.dir = r.clone().multiplyScalar(-side); e.root.rotation.y = Math.atan2(-e.dir.x, -e.dir.z);
    e.life = 6; e.hitSet = new Set(); this.scene.add(e.root); this.allies.push(e); this.sfx.play('trumpet');
  }

  roar(maha) {
    const kp = this.king.root.position; const R = maha ? 45 : 9;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 48), new THREE.MeshBasicMaterial({ color: maha ? 0xffd36b : 0xffa040, transparent: true, opacity: 0.9, depthWrite: false }));
    ring.rotation.x = Math.PI / 2; ring.position.set(kp.x, 1.1, kp.z); this.scene.add(ring); this.rings.push({ m: ring, t: 0, R, life: maha ? 1.1 : 0.6 });
    this.shake = maha ? 0.8 : 0.35; this.sfx.play(maha ? 'mahaRoar' : 'roar');
    if (maha) this.hooks.banner('MAHA ROAR!', 'Your fury shakes the battlefield', 2000);
    for (const e of this.enemies) {
      if (e.dead) continue; const p = e.root.position; const dx = p.x - kp.x, dz = p.z - kp.z; const d = Math.hypot(dx, dz); if (d > R) continue;
      const k = (1 - d / R);
      e.vel.set(dx / (d || 1) * (5 + 7 * k), 2 + 3 * k, dz / (d || 1) * (5 + 7 * k)); e.stun = 1.6; e.state = 'stun';
      this.damage(e, maha ? 5 : 1, 'roar');
    }
    this.burst(kp.clone().add(V().set(0, 0.3, 0)), maha ? 40 : 18, 'dust');
  }

  // ---------- sword ----------
  swordCombat(dt, body) {
    const T = this.tmp; const k = this.king;
    T.pHilt.copy(T.hilt); T.pTip.copy(T.tip);
    k.blade(T.hilt, T.tip);
    if (!this.primed) { this.primed = true; T.pHilt.copy(T.hilt); T.pTip.copy(T.tip); return; }
    if (!k.sword.visible) { this.swingOn = false; return; }
    const speed = T.tip.distanceTo(T.pTip) / Math.max(dt, 1e-3);
    this.swordSpeed = speed;
    const thr = 3.2 * this.D.slash;
    if (speed > thr) { if (!this.swingOn) { this.swingOn = true; this.swingId++; this.sfx.play('swish', { speed }); this.trailStart(); } this.swingOffT = 0; }
    else if (this.swingOn) { this.swingOffT += dt; if (this.swingOffT > 0.1) this.swingOn = false; }
    if (this.swingOn) this.trailAdd(T.hilt, T.tip);
    if (this.fury && k.sword.visible) this.flames(T.hilt, T.tip, this.swingOn ? 3 : 1);
    if (!this.swingOn || speed < thr * 0.8) return;
    const dmg = (1 + clamp((speed - thr) / 4, 0, 2)) * (this.fury ? 1.5 : 1);
    const mid0 = V().lerpVectors(T.pHilt, T.hilt, 0.5), mid1 = V().lerpVectors(T.pTip, T.tip, 0.5);
    for (const e of this.enemies) {
      if (e.dead || e.lastSwing === this.swingId) continue;
      const c = this.enemyCapsule(e);
      if (segHitsCapsule(T.hilt, T.tip, c.x, c.z, c.y0, c.y1, c.r) || segHitsCapsule(T.pHilt, T.pTip, c.x, c.z, c.y0, c.y1, c.r) || segHitsCapsule(mid0, mid1, c.x, c.z, c.y0, c.y1, c.r)) {
        e.lastSwing = this.swingId;
        let d = dmg; let blocked = false;
        if (e.type === 'shield' && e.state !== 'windup' && e.state !== 'stun' && Math.random() < 0.5) { d *= 0.35; blocked = true; }
        const push = e.root.position.clone().sub(this.king.root.position).setY(0).normalize();
        const kb = e.type === 'elephant' ? 0.5 : e.type === 'boss' ? 1.6 : 4;
        e.vel.addScaledVector(push, kb).add(V().set(0, e.type === 'elephant' ? 0 : 1.2, 0));
        if (e.state === 'windup') { e.state = 'stun'; e.stun = 0.9; this.hooks.float('Parry!', this.enemyCenter(e).add(V().set(0, 1, 0)), 'good'); this.score += 50; }
        this.sfx.play(blocked ? 'clang' : 'hit');
        this.sparks(T.tip.clone().lerp(T.hilt, 0.35), blocked ? 14 : 10); this.flash(T.tip.clone().lerp(T.hilt, 0.35), blocked ? 0.9 : 1.2); this.hitStop(0.045);
        this.damage(e, d, 'sword'); this.stats.slashHits++;
        if (blocked) this.hooks.float('Blocked', this.enemyCenter(e).add(V().set(0, 0.9, 0)), 'warn');
        this.shake = Math.max(this.shake, 0.12);
      }
    }
    // deflect arrows with the blade
    for (const p of this.projectiles) {
      if (p.kind !== 'earrow' && p.kind !== 'spear') continue;
      if (segSegDist2(T.hilt.x, T.hilt.y, T.hilt.z, T.tip.x, T.tip.y, T.tip.z, p.prev.x, p.prev.y, p.prev.z, p.pos.x, p.pos.y, p.pos.z) < 0.09) {
        p.kind = 'dead'; p.life = 0; this.score += 50; this.sfx.play('clang'); this.sparks(p.pos.clone(), 10); this.hooks.float('Deflected!', p.pos.clone().add(V().set(0, 0.6, 0)), 'good');
      }
    }
  }

  trailStart() { if (!this.trail) { const g = new THREE.BufferGeometry(); const n = 16; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3)); const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); this.trail.frustumCulled = false; this.scene.add(this.trail); this.trailPts = []; } this.trailPts = []; }
  trailAdd(h, t) { this.trailPts.unshift([h.clone().lerp(t, 0.35), t.clone()]); if (this.trailPts.length > 16) this.trailPts.pop(); this.trailAge = 0; }

  damage(e, d, src) {
    if (e.dead) return;
    e.hp -= d; e.hitT = 0.18; setFlash(e, 0.8);
    this.combo++; this.comboT = 2.5; this.rage = Math.min(100, this.rage + 7 * (this.fury ? 1.5 : 1));
    if (this.combo > 0 && this.combo % 5 === 0) { this.hooks.float(`${this.combo} combo!`, this.enemyCenter(e).add(V().set(0, 1.4, 0)), 'combo'); this.sfx.play('combo'); }
    if (e.hp <= 0) this.ko(e, src);
  }

  mult() { return 1 + Math.min(3, Math.floor(this.combo / 5) * 0.5); }

  ko(e, src) {
    e.dead = true; e.removeT = 0; this.kos++;
    const pts = Math.round(e.T.score * this.mult()); this.score += pts; this.rage = Math.min(100, this.rage + 10);
    this.hooks.float(`+${pts}`, this.enemyCenter(e).add(V().set(0, 1.1, 0)), e.boss ? 'big' : 'pts');
    const c = this.enemyCenter(e);
    this.flash(c, e.type === 'elephant' ? 3 : 1.6); this.stars(c.clone().add(V().set(0, 0.6, 0)), 6);
    if (src === 'sword' && e.type !== 'elephant') this.blood(c, e);
    if (e.type !== 'elephant') this.sfx.play('deathCry', { pitch: e.type === 'boss' ? 0.7 : 0.85 + Math.random() * 0.5, kind: Math.random() * 3 | 0 });
    if (e.type === 'elephant' || e.type === 'rider') { e.state = 'flee'; e.fleeT = 0; this.sfx.play(e.type === 'elephant' ? 'trumpet' : 'ko'); if (e.rider && e.type === 'rider') e.rider.root.visible = false; if (e.type === 'rider') this.puff(c, 14); }
    else { e.state = 'down'; const push = e.root.position.clone().sub(this.king.root.position).setY(0).normalize(); e.vel.addScaledVector(push, 3.5).add(V().set(0, 3.8, 0)); e.spin = (Math.random() - 0.5) * 8; this.sfx.play('ko'); this.dropWeapon(e, push); }
    if (e.boss) { this.hooks.banner(`${e.boss.name} is defeated!`, 'The enemy army falls back', 2200); this.shake = 0.6; this.boss = null; }
    this.hitStop(e.boss ? 0.2 : 0.07);
    // kill streak rewards: every 5 knockouts
    this.streak++; if (this.streak >= 5) { this.streak = 0; this.reward(); }
  }

  reward() {
    const kind = this.rewardIdx++ % 2 === 0 ? 'jump' : 'dino';
    if (kind === 'jump') { this.superJumpT = 20; this.hooks.banner(this.players === 2 ? `${this.cur.idx ? 'Queen' : 'King'}: Garuda Leap!` : 'Power unlocked: Garuda Leap!', 'Jump to leap high, land to shake the ground (20 s)', 2600); this.sfx.play('power'); }
    else this.mountDino();
  }

  mountDino() {
    if (!this.dino) this.dino = new Dino();
    if (!this.dino.root.parent) this.king.root.add(this.dino.root);
    this.rideT = 25; this.king.state.mount = 1; this.dino.root.visible = true;
    this.hooks.banner(this.players === 2 ? `A royal dinosaur for the ${this.cur.idx ? 'queen' : 'king'}!` : 'A royal dinosaur joins you!', 'Ride it for 25 s: run, jump and roar with it', 2600);
    this.sfx.play('dinoRoar'); this.puff(this.king.root.position.clone().setY(0.3), 20); this.shake = 0.4;
  }
  dismount() { if (this.dino && this.dino.root.parent) { this.puff(this.king.root.position.clone().setY(0.4), 20); this.king.root.remove(this.dino.root); } this.king.state.mount = 0; this.rideT = 0; }

  groundStomp() {
    const kp = this.king.root.position; this.shake = 0.5; this.sfx.play('stomp');
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.9, depthWrite: false }));
    ring.rotation.x = Math.PI / 2; ring.position.set(kp.x, 0.15, kp.z); this.scene.add(ring); this.rings.push({ m: ring, t: 0, R: 6, life: 0.5 });
    this.puff(kp.clone().setY(0.2), 22);
    for (const e of this.enemies) { if (e.dead) continue; const d = e.root.position.clone().sub(kp).setY(0); const l = d.length(); if (l < 5.5) { e.vel.addScaledVector(d.normalize(), 7 * (1 - l / 6)).add(V().set(0, 4, 0)); e.stun = 1.2; e.state = 'stun'; this.damage(e, 2, 'stomp'); } }
  }

  hitStop(t) { this.freeze = Math.max(this.freeze, t); }

  dropWeapon(e, push) {
    const w = e.weapon; if (!w || !w.parent) return;
    const pos = w.getWorldPosition(V()); const q = w.getWorldQuaternion(new THREE.Quaternion());
    w.parent.remove(w); w.position.copy(pos); w.quaternion.copy(q); this.scene.add(w);
    this.debris = this.debris || []; this.debris.push({ o: w, vel: push.clone().multiplyScalar(2).add(V().set((Math.random() - 0.5) * 2, 4, (Math.random() - 0.5) * 2)), spin: V().set(Math.random() * 10, Math.random() * 6, Math.random() * 10), life: 3 });
  }

  hurtKing(dmg, from, label) {
    if (this.invuln > 0 || this.state === 'over') return;
    dmg *= this.D.dmg * (this.rideT > 0 ? 0.5 : 1); this.hp -= dmg; this.invuln = 0.55; this.lastHurt = this.time; this.combo = 0;
    this.shake = Math.max(this.shake, 0.35); this.sfx.play('hurt'); if (Math.random() < 0.5) this.sfx.play('kingHurt'); this.hooks.hurt(dmg);
    if (this.hp <= 0) { this.hp = 0; this.gameOver(); }
  }

  gameOver() {
    this.state = 'over'; this.sfx.music('off'); this.sfx.play('defeat');
    this.hooks.over({ score: this.score, kos: this.kos, kingdoms: this.kingdomsWon, reached: this.kingdom.name, wave: this.waveIdx + 1, stats: this.stats });
  }

  // ---------- enemies ----------
  updateEnemies(dt, t, realDt) {
    for (const e of this.enemies) {
      this.cur = this.targetOf(e);
      const kc = this.kingCapsule(); const kp = this.king.root.position;
      e.t += dt; e.hitT -= realDt; if (e.hitT <= 0 && e._flash) setFlash(e, 0);
      const p = e.root.position;
      const dx = kp.x - p.x, dz = kp.z - p.z; const dist = Math.hypot(dx, dz);
      e.moving = false;
      // physics from knockback
      if (e.vel.lengthSq() > 0.0001 || p.y > 0) {
        p.addScaledVector(e.vel, dt); e.vel.y -= 12 * dt; if (p.y <= 0) { p.y = 0; e.vel.y = 0; e.vel.x *= 0.82; e.vel.z *= 0.82; }
        if (Math.abs(e.vel.x) + Math.abs(e.vel.z) < 0.05 && p.y === 0) e.vel.set(0, 0, 0);
      }
      if (e.state === 'down') {
        e.removeT += dt; e.root.rotation.x = Math.max(-Math.PI / 2, e.root.rotation.x - dt * 6); e.root.rotation.y += e.spin * dt * 0.3;
        if (e.removeT > 1.0 && !e.puffed) { e.puffed = true; this.puff(this.enemyCenter(e).setY(0.5), 16); }
        if (e.removeT > 1.2) { const s = Math.max(0.01, 1 - (e.removeT - 1.2) * 4); e.root.scale.setScalar(s); if (s <= 0.02) e.remove = true; }
        animateEnemy(e, dt, t); continue;
      }
      if (e.state === 'flee') {
        e.fleeT += dt; const away = V().set(-dx, 0, -dz).normalize(); p.addScaledVector(away, 6 * dt); e.root.rotation.y = Math.atan2(-away.x, -away.z); e.moving = true;
        if (Math.random() < dt * 8) this.puff(p.clone().setY(0.3), 2);
        if (e.fleeT > 4) e.remove = true; animateEnemy(e, dt, t); continue;
      }
      if (e.stun > 0) { e.stun -= dt; if (e.stun <= 0 && e.state === 'stun') e.state = 'walk'; animateEnemy(e, dt, t); continue; }
      // separation from others
      let sx = 0, sz = 0;
      for (const o of this.enemies) { if (o === e || o.dead) continue; const ox = p.x - o.root.position.x, oz = p.z - o.root.position.z; const d2 = ox * ox + oz * oz; const rr = (e.T.r + o.T.r) * 1.6; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); sx += ox / d * (rr - d); sz += oz / d * (rr - d); } }
      p.x += sx * dt * 3; p.z += sz * dt * 3;
      const face = () => { e.root.rotation.y = Math.atan2(-dx, -dz); };
      if (e.type === 'rider') { this.riderAI(e, dt, dist, dx, dz, kc); animateEnemy(e, dt, t); continue; }
      if (e.type === 'archer') {
        face();
        if (e.state === 'walk') { if (dist > 18) { p.x += dx / dist * e.speed * dt; p.z += dz / dist * e.speed * dt; e.moving = true; } else { e.cd -= dt; if (e.cd <= 0) { e.state = 'aim'; e.atkT = 0; } } }
        else if (e.state === 'aim') { e.atkT += dt; if (e.atkT > 1.0) { this.enemyShoot(e, 'earrow'); e.state = 'walk'; e.cd = 2.4 + Math.random() * 1.6; } }
        animateEnemy(e, dt, t); continue;
      }
      face();
      const reach = e.T.reach;
      if (e.type === 'boss') {
        e.summonT -= dt; e.throwT -= dt;
        if (e.summonT <= 0) { e.summonT = 9; if (this.alive().length < this.capFor() + 1) { this.spawn('soldier'); this.spawn(Math.random() < 0.5 ? 'spear' : 'soldier'); this.hooks.float('Guards!', this.enemyCenter(e).add(V().set(0, 1.6, 0)), 'warn'); } }
        if (e.throwT <= 0 && dist > 5 && e.state === 'walk') { e.throwT = 5; this.enemyShoot(e, 'spear'); }
      }
      if (e.state === 'walk') {
        // approach a spot in front of the king, so fights happen where the player can see them
        if (e.slot == null) e.slot = (Math.random() - 0.5) * 2;
        const fw = this.forwardVec(_f), rt = this.rightVec(_r); const stand = Math.max(1.0, reach * 0.72);
        const lat = e.slot * Math.min(0.8, stand * 0.45);
        const tx = kp.x + fw.x * stand + rt.x * lat, tz = kp.z + fw.z * stand + rt.z * lat;
        let gx = tx - p.x, gz = tz - p.z; let gd = Math.hypot(gx, gz);
        if (gd < 0.3 && dist > reach) { gx = dx; gz = dz; gd = dist; }
        const inRange = dist <= reach + 0.2;
        if (gd > 0.3 && e.state === 'walk') { const sp = e.speed * (e.type === 'boss' && dist > 12 ? 2 : 1) * (dist < 4 ? 0.8 : 1); p.x += gx / gd * sp * dt; p.z += gz / gd * sp * dt; e.moving = true; }
        if (!inRange) { /* still closing in */ }
        else { e.cd -= dt; if (e.cd <= 0) { e.state = 'windup'; e.atkT = 0; e.band = e.T.low ? 'low' : (e.T.high && Math.random() < 0.55) ? 'high' : 'mid'; if (e.band !== 'mid') this.hooks.float(e.band === 'high' ? 'DUCK!' : 'JUMP!', this.enemyCenter(e).add(V().set(0, e.type === 'elephant' ? 2.8 : 1.2, 0)), 'alert'); this.sfx.play('shout'); } }
      } else if (e.state === 'windup') {
        e.atkT += dt; if (e.atkT > e.T.windup) { e.state = 'strike'; e.atkT = 0; e.struck = false; }
      } else if (e.state === 'strike') {
        e.atkT += dt;
        if (!e.struck && e.atkT > 0.08) { e.struck = true; this.meleeHit(e, dist, kc); }
        if (e.atkT > 0.2) { e.state = 'recover'; e.atkT = 0; }
      } else if (e.state === 'recover') { e.atkT += dt; if (e.atkT > 0.5) { e.state = 'walk'; e.cd = 0.9 + Math.random() * 1.3; } }
      animateEnemy(e, dt, t);
    }
    this.cur = this.heroes[0];
    for (const e of this.enemies) if (e.remove) this.scene.remove(e.root);
    this.enemies = this.enemies.filter((e) => !e.remove);
  }

  bandHits(band, kc) {
    const y = band === 'high' ? [1.3, 1.75] : band === 'low' ? [0, 0.55] : [0.6, 1.35];
    return kc.y1 > y[0] && kc.y0 < y[1];
  }

  meleeHit(e, dist, kc) {
    if (dist > e.T.reach + kc.r + 0.15) { this.dodged(e, 'Dodged!'); return; }
    if (!this.bandHits(e.band || 'mid', kc)) { this.dodged(e, e.band === 'high' ? 'Ducked!' : 'Jumped!'); return; }
    if (this.isGuarding() && e.band !== 'low') { this.sfx.play('clang'); this.stats.blocks++; this.hooks.float('Blocked!', this.kingHead(), 'good'); e.state = 'stun'; e.stun = 0.8; this.sparks(this.kingHead().add(this.forwardVec().multiplyScalar(0.5)), 14); this.score += 40; return; }
    this.hurtKing(e.T.dmg, e, 'melee');
    if (e.type === 'elephant') { const push = this.forwardVec().multiplyScalar(-1); this.base.addScaledVector(push, 1.2); }
  }
  dodged(e, text) { this.stats.dodges++; this.score += 25; this.hooks.float(text, this.kingHead(), 'good'); this.sfx.play('whoosh'); }
  kingHead() { const p = this.king.root.position; return V().set(p.x, this.kingCapsule().y1 + 0.5, p.z); }

  riderAI(e, dt, dist, dx, dz, kc) {
    const p = e.root.position;
    if (!e.chargeDir) { e.chargeDir = V().set(dx, 0, dz).normalize(); e.passed = false; e.band = Math.random() < 0.5 ? 'high' : 'mid'; e.warned = false; }
    if (e.state === 'turn') { e.turnT -= dt; if (e.turnT <= 0) { e.chargeDir = null; e.state = 'charge'; } e.moving = true; p.addScaledVector(e.chargeDir || V(), 2 * dt); return; }
    p.addScaledVector(e.chargeDir, e.speed * dt); e.moving = true; e.root.rotation.y = Math.atan2(-e.chargeDir.x, -e.chargeDir.z);
    const along = -(dx * e.chargeDir.x + dz * e.chargeDir.z); // >0 once past the king
    if (!e.warned && along > -9 && along < -6) { e.warned = true; if (e.band === 'high') this.hooks.float('DUCK!', this.enemyCenter(e).add(V().set(0, 1.4, 0)), 'alert'); this.sfx.play('gallop'); }
    if (!e.passed && along > -0.2) {
      e.passed = true; const side = Math.abs(dx * e.chargeDir.z - dz * e.chargeDir.x);
      if (side < e.T.reach + kc.r) { if (!this.bandHits(e.band, kc)) this.dodged(e, 'Ducked!'); else if (this.isGuarding()) { this.sfx.play('clang'); this.hooks.float('Blocked!', this.kingHead(), 'good'); this.stats.blocks++; } else this.hurtKing(e.T.dmg, e); }
      else this.dodged(e, 'Dodged!');
    }
    if (e.passed && along > 12) { e.state = 'turn'; e.turnT = 1.2; e.chargeDir.multiplyScalar(-1); }
  }

  enemyShoot(e, kind) {
    const kc = this.kingCapsule(); const from = this.enemyCenter(e).add(V().set(0, 0.35, 0));
    const to = V().set(kc.x, (kc.y0 + kc.y1) * 0.55, kc.z);
    const speed = (kind === 'spear' ? 17 : 19) / this.D.arrow;
    const vel = this.ballistic(from, to, speed, 9.8);
    this.addProjectile(kind, from, vel, { dmg: kind === 'spear' ? 12 : e.T.dmg, g: 9.8, enemy: true, hero: this.cur });
    this.sfx.play(kind === 'spear' ? 'whoosh' : 'twangLow');
  }

  // ---------- projectiles ----------
  updateProjectiles(dt, ets) {
    for (const p of this.projectiles) {
      let kc = null;
      const sdt = p.enemy ? dt * ets : dt;
      p.life -= sdt; p.prev.copy(p.pos);
      p.vel.y -= p.g * sdt; p.pos.addScaledVector(p.vel, sdt);
      p.mesh.position.copy(p.pos);
      if (p.kind === 'knife') { p.mesh.lookAt(p.pos.clone().add(p.vel)); p.mesh.rotateX(this.time * 30); }
      else p.mesh.lookAt(p.pos.clone().add(p.vel));
      if (p.pos.y < 0) { p.life = 0; this.puff(p.pos.clone().setY(0.1), 2); continue; }
      if (!p.enemy && (p.kind === 'arrow' || p.kind === 'knife') && this.particles.length < 280) { const s = this.sprite(this.glowTex, p.kind === 'arrow' ? 0xfff0c0 : 0xd0e8ff, 0.12, THREE.AdditiveBlending); s.position.copy(p.pos); this.addP({ s, vel: V(), life: 0.25, max: 0.25, grow: -1.5, drag: 1 }); }
      if (p.enemy) {
        let hitHero = null;
        for (const h of this.heroes) { this.cur = h; const c = this.kingCapsule(); if (segHitsCapsule(p.prev, p.pos, c.x, c.z, c.y0, c.y1, c.r)) { hitHero = h; kc = c; break; } }
        if (!hitHero) { this.cur = p.hero || this.heroes[0]; kc = this.kingCapsule(); }
        if (hitHero) {
          p.life = 0;
          const fromFront = p.vel.clone().normalize().dot(this.forwardVec()) < -0.2;
          if (this.isGuarding() && fromFront) { this.sfx.play('clang'); this.hooks.float('Blocked!', this.kingHead(), 'good'); this.stats.blocks++; this.sparks(p.pos.clone(), 10); }
          else this.hurtKing(p.dmg, null, 'arrow');
        } else if (!p.nearMiss && segSegDist2(p.prev.x, p.prev.y, p.prev.z, p.pos.x, p.pos.y, p.pos.z, kc.x, kc.y0, kc.z, kc.x, kc.y1, kc.z) < 1.0) {
          p.nearMiss = true; p.nearT = 0.25;
        }
        if (p.nearMiss && p.life > 0) { p.nearT -= sdt; if (p.nearT <= 0 && !p.dodgeShown) { p.dodgeShown = true; this.stats.dodges++; this.score += 25; this.hooks.float('Dodged!', this.kingHead(), 'good'); } }
      } else {
        this.cur = p.hero || this.heroes[0];
        for (const e of this.enemies) {
          if (e.dead || p.hit.has(e)) continue; const c = this.enemyCapsule(e);
          if (segHitsCapsule(p.prev, p.pos, c.x, c.z, c.y0, c.y1, c.r)) {
            p.hit.add(e); let d = p.dmg;
            if (e.type === 'shield' && p.vel.clone().setY(0).normalize().dot(this.dirOf(e)) < -0.3 && !p.ally) { d *= 0.3; this.sfx.play('clang'); this.hooks.float('Shield!', this.enemyCenter(e).add(V().set(0, 0.9, 0)), 'warn'); }
            else this.sfx.play('hit');
            e.vel.addScaledVector(p.vel.clone().setY(0).normalize(), e.type === 'elephant' ? 0.3 : 2);
            this.damage(e, d, p.kind); this.sparks(p.pos.clone(), 6);
            if (p.hit.size >= p.pierce) { p.life = 0; break; }
          }
        }
      }
    }
    this.cur = this.heroes[0];
    for (const p of this.projectiles) if (p.life <= 0) this.scene.remove(p.mesh);
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }
  dirOf(e) { const r = e.root.rotation.y; return V().set(-Math.sin(r), 0, -Math.cos(r)); }

  updateAllies(dt) {
    for (const a of this.allies) {
      a.life -= dt; a.moving = true; a.root.position.addScaledVector(a.dir, 11 * dt); animateEnemy(a, dt, this.time);
      if (Math.random() < dt * 14) this.puff(a.root.position.clone().setY(0.3), 2);
      for (const e of this.enemies) { if (e.dead || a.hitSet.has(e)) continue; const d = e.root.position.distanceTo(a.root.position); if (d < 2.6) { a.hitSet.add(e); e.vel.addScaledVector(a.dir, 6).add(V().set(0, 4, 0)); this.damage(e, 6, 'ally'); this.sfx.play('hit'); } }
    }
    for (const a of this.allies) if (a.life <= 0) this.scene.remove(a.root);
    this.allies = this.allies.filter((a) => a.life > 0);
  }

  // ---------- effects ----------
  sprite(tex, color, size, blending) {
    const m = new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: blending || THREE.NormalBlending });
    const s = new THREE.Sprite(m); s.scale.setScalar(size); this.scene.add(s); return s;
  }
  addP(o) { if (this.particles.length > 320) { const old = this.particles.shift(); this.scene.remove(old.s); old.s.material.dispose(); } this.particles.push(o); }
  puff(pos, n) {
    for (let i = 0; i < n; i++) { const s = this.sprite(i % 3 ? this.dustTex : this.smokeTex, i % 3 ? 0xe0cba4 : 0xb8a890, 0.6 + Math.random() * 0.7); s.material.rotation = Math.random() * 6; s.position.copy(pos).add(V().set((Math.random() - 0.5) * 0.9, Math.random() * 0.5, (Math.random() - 0.5) * 0.9)); this.addP({ s, vel: V().set((Math.random() - 0.5) * 2.8, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2.8), life: 1.3, max: 1.3, grow: 1.5, drag: 0.9, spin: (Math.random() - 0.5) * 2 }); }
  }
  sparks(pos, n) {
    for (let i = 0; i < n; i++) { const s = this.sprite(this.sparkTex, i % 2 ? 0xffe3a0 : 0xffb347, 0.12 + Math.random() * 0.1, THREE.AdditiveBlending); s.position.copy(pos); this.addP({ s, vel: V().set((Math.random() - 0.5) * 9, Math.random() * 6, (Math.random() - 0.5) * 9), life: 0.4, max: 0.4, grow: -0.5, drag: 0.93, g: 9 }); }
  }
  flash(pos, size = 1.4) {
    const s = this.sprite(this.flashTex, 0xfff4d0, size * 0.3, THREE.AdditiveBlending); s.position.copy(pos); s.material.rotation = Math.random() * 6; this.addP({ s, vel: V(), life: 0.22, max: 0.22, grow: 9, drag: 1 });
  }
  stars(pos, n) {
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const s = this.sprite(this.starTex, 0xffffff, 0.18); s.position.copy(pos); this.addP({ s, vel: V().set(Math.cos(a) * 1.6, 1.5 + Math.random(), Math.sin(a) * 1.6), life: 0.9, max: 0.9, grow: -0.3, drag: 0.95, g: 2, spin: 6 }); }
  }
  blood(pos, e) { // a small splash, only on sword knockouts
    const dir = e.root.position.clone().sub(this.king.root.position).setY(0).normalize();
    for (let i = 0; i < 7; i++) { const s = this.sprite(this.bloodTex, 0xffffff, 0.07 + Math.random() * 0.07); s.position.copy(pos).add(V().set(0, 0.2, 0)); this.addP({ s, vel: dir.clone().multiplyScalar(1.5 + Math.random() * 2).add(V().set((Math.random() - 0.5) * 1.5, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 1.5)), life: 0.7, max: 0.9, grow: -0.2, drag: 0.98, g: 10, ground: true }); }
  }
  splat(pos) {
    const m = new THREE.Mesh(this.splatGeo || (this.splatGeo = new THREE.CircleGeometry(0.16, 12)), new THREE.MeshBasicMaterial({ color: 0x5e0a0c, transparent: true, opacity: 0.75, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.02, pos.z); m.scale.setScalar(0.5 + Math.random() * 0.7); this.scene.add(m); this.splats = this.splats || []; this.splats.push({ m, t: 4 });
    if (this.splats.length > 16) { const o = this.splats.shift(); this.scene.remove(o.m); o.m.material.dispose(); }
  }
  flames(a, b, n) {
    for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, 0.25 + Math.random() * 0.75); const s = this.sprite(this.flameTex, i % 2 ? 0xffb040 : 0xff6a20, 0.12 + Math.random() * 0.14, THREE.AdditiveBlending); s.position.copy(p); this.addP({ s, vel: V().set((Math.random() - 0.5) * 0.4, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 0.4), life: 0.35, max: 0.35, grow: -0.8, drag: 0.98 }); }
  }
  burst(pos, n, kind) {
    if (kind === 'dust') return this.puff(pos, n);
    const cols = [0xffffff, 0xffe0a0, 0xffc0d0];
    for (let i = 0; i < n; i++) { const s = this.sprite(this.petalTex, cols[i % cols.length], 0.13 + Math.random() * 0.08); s.material.rotation = Math.random() * 6; s.position.copy(pos).add(V().set((Math.random() - 0.5) * 6, Math.random() * 2, (Math.random() - 0.5) * 6)); this.addP({ s, vel: V().set((Math.random() - 0.5) * 1.5, -0.6 - Math.random() * 0.8, (Math.random() - 0.5) * 1.5), life: 2.8, max: 2.8, grow: 0, drag: 0.99, sway: Math.random() * 6, spin: (Math.random() - 0.5) * 4 }); }
  }
  updateFx(dt) {
    for (const p of this.particles) {
      p.life -= dt; p.vel.multiplyScalar(Math.pow(p.drag, dt * 60)); if (p.g) p.vel.y -= p.g * dt;
      if (p.sway != null) { p.s.position.x += Math.sin(this.time * 3 + p.sway) * dt * 0.6; }
      p.s.position.addScaledVector(p.vel, dt); p.s.scale.multiplyScalar(Math.max(0.2, 1 + p.grow * dt)); p.s.material.opacity = Math.max(0, Math.min(1, p.life / p.max));
      if (p.spin) p.s.material.rotation += p.spin * dt;
      if (p.ground && p.s.position.y < 0.03) { p.life = 0; if (Math.random() < 0.5) this.splat(p.s.position); }
    }
    for (const p of this.particles) if (p.life <= 0) { this.scene.remove(p.s); p.s.material.dispose(); }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.splats) for (const sp of this.splats) { sp.t -= dt; sp.m.material.opacity = Math.min(0.75, sp.t / 2); }
    if (this.debris) { for (const d of this.debris) { d.life -= dt; d.vel.y -= 12 * dt; d.o.position.addScaledVector(d.vel, dt); if (d.o.position.y < 0.05) { d.o.position.y = 0.05; d.vel.set(0, 0, 0); d.spin.multiplyScalar(0.5); } d.o.rotation.x += d.spin.x * dt; d.o.rotation.z += d.spin.z * dt; if (d.life < 0.5) d.o.scale.setScalar(Math.max(0.01, d.life * 2)); } for (const d of this.debris) if (d.life <= 0) this.scene.remove(d.o); this.debris = this.debris.filter((d) => d.life > 0); }
    for (const r of this.rings) { r.t += dt; const k = r.t / r.life; r.m.scale.setScalar(1 + k * r.R); r.m.material.opacity = 0.9 * (1 - k); }
    for (const r of this.rings) if (r.t >= r.life) this.scene.remove(r.m);
    this.rings = this.rings.filter((r) => r.t < r.life);
    for (const h of this.heroes) { this.cur = h; this.updateTrail(dt); }
    this.cur = this.heroes[0];
  }

  updateTrail(dt) {
    if (this.trail) {
      this.trailAge = (this.trailAge || 0) + dt; if (!this.swingOn && this.trailPts.length) this.trailPts.pop();
      const a = this.trail.geometry.attributes.position; const pts = this.trailPts;
      for (let i = 0; i < 16; i++) { const q = pts[Math.min(i, pts.length - 1)]; if (!q) { a.setXYZ(i * 2, 0, -100, 0); a.setXYZ(i * 2 + 1, 0, -100, 0); continue; } a.setXYZ(i * 2, q[0].x, q[0].y, q[0].z); a.setXYZ(i * 2 + 1, q[1].x, q[1].y, q[1].z); }
      a.needsUpdate = true; this.trail.visible = pts.length > 1; this.trail.material.color.set(this.fury ? 0xff7a2a : 0xfff2c0);
    }
  }

  updateCamera(dt) {
    this.cur = this.heroes[0];
    let kp = this.king.root.position; let f = this.forwardVec(), r = this.rightVec();
    const portrait = this.camera.aspect < 1;
    let ride = this.king.state.mountK || 0, jy = this.king.state.y, spread = 0;
    if (this.players === 2) { // frame both heroes: look at the middle, pull back as they move apart
      const [a, b] = this.heroes; const pa = a.king.root.position, pb = b.king.root.position;
      kp = V().addVectors(pa, pb).multiplyScalar(0.5);
      const hx = -Math.sin(a.heading) - Math.sin(b.heading), hz = -Math.cos(a.heading) - Math.cos(b.heading); const hl = Math.hypot(hx, hz) || 1;
      f = V().set(hx / hl, 0, hz / hl); r = V().set(-f.z, 0, f.x);
      ride = Math.max(a.king.state.mountK || 0, b.king.state.mountK || 0); jy = Math.max(a.king.state.y, b.king.state.y);
      const lat = Math.abs(V().subVectors(pb, pa).dot(r)), dep = Math.abs(V().subVectors(pb, pa).dot(f));
      spread = Math.max(0, lat - 1.5) * (portrait ? 1.5 : 0.75) + dep * 0.5 + (portrait ? 1.8 : 0.6);
    }
    const back = 4.6 + ride * 2.6 + spread, up = (portrait ? 2.55 : 2.4) + ride * 1.8 + spread * 0.3;
    const want = V().copy(kp).addScaledVector(f, -back).addScaledVector(r, this.players === 2 ? 0 : portrait ? 0.35 : 0.8); want.y = up + jy * 0.4;
    const look = V().copy(kp).addScaledVector(f, 6); look.y = 1.2 + ride * 1.2;
    const k = Math.min(1, dt * 5);
    this.camPos.lerp(want, k); this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.6); const s = this.shake * 0.25; this.camera.position.add(V().set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s)); }
    this.camera.lookAt(this.camLook);
    const fovT = portrait ? 66 : 52; if (Math.abs(this.camera.fov - fovT) > 0.1) { this.camera.fov = fovT; this.camera.updateProjectionMatrix(); }
  }

  updateHints(dt) {
    if (this.state !== 'wave') return;
    this.hintT -= dt; if (this.hintT > 0) return;
    for (const h of HINTS) { if (this.hintsShown[h.id]) continue; if (h.when(this)) { this.hintsShown[h.id] = true; this.hooks.hint(h.text); this.hintT = 11; return; } }
    this.hintT = 3;
  }

  emitHud(body) {
    if (this.players === 2) { const d = this.heroes.find((h) => h.body && h.body.bow && h.body.bow.state !== 'idle'); if (d) body = Object.assign(Object.create(body), { bow: d.body.bow }); }
    const cdMax = { roar: 7, smile: 14, conch: 28, hawk: 20, command: 16 };
    const cds = {}; for (const k in this.cd) cds[k] = this.cd[k] / (cdMax[k] * this.D.cd);
    this.hooks.hud({
      hp: this.hp, maxHp: this.maxHp, rage: this.rage, score: this.score, combo: this.combo, mult: this.mult(), knives: this.knives,
      kingdom: this.kingdom.name, wave: this.state === 'wave' && !this.bossWave ? `Wave ${this.waveIdx + 1}/3` : this.bossWave ? 'Commander' : '',
      cds, mood: body.face ? (body.face.vis ? body.face.mood : 'noface') : 'calm', face: body.face, fury: this.fury, hawk: this.hawkT > 0,
      boss: this.boss && !this.boss.dead ? { name: this.boss.boss.name, hp: this.boss.hp / this.boss.maxHp } : null,
      bow: body.bow ? body.bow.state !== 'idle' ? body.bow.power : -1 : -1, bowState: body.bow ? body.bow.state : 'idle', bowSteady: body.bow ? body.bow.steady || 0 : 0,
      power: this.powerInfo(), streak: this.streak, guard: this.isGuarding(), players: this.players,
      face2: this.players === 2 && this.heroes[1].body ? this.heroes[1].body.face : null,
    });
  }

  powerInfo() {
    for (const h of this.heroes) { const who = this.players === 2 ? (h.idx ? 'Queen: ' : 'King: ') : ''; if (h.rideT > 0) return { name: who + 'Dinosaur', t: h.rideT }; if (h.superJumpT > 0) return { name: who + 'Garuda Leap', t: h.superJumpT }; }
    return null;
  }
}

for (const k of HERO_KEYS) Object.defineProperty(Game.prototype, k, { get() { return this.cur[k]; }, set(v) { this.cur[k] = v; }, configurable: true });
