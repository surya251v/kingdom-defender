import * as THREE from '../lib/three.module.js';
import { Game } from '../js/game.js';
import { BodyState } from '../js/pose.js';
import { SimPlayer } from '../js/sim.js';
const diff = process.argv[2] || 'normal', secs = +(process.argv[3] || 300), aspect = +(process.argv[4] || 1.8);
globalThis.setTimeout = (fn) => { queue.push(fn); return 0; }; const queue = [];
const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(55, aspect, 0.1, 600);
const log = { banners: [], floats: {}, hints: [], over: null, hurt: 0 };
const game = new Game(scene, cam, { diff, hooks: {
  banner: (a, b) => log.banners.push(`${a} | ${b}`), float: (t) => { log.floats[t.replace(/[0-9+]+/g, '#')] = (log.floats[t.replace(/[0-9+]+/g, '#')] || 0) + 1; },
  hint: (t) => log.hints.push(t), over: (s) => { log.over = s; }, hurt: (d) => { log.hurt += d; } } });
const body = new BodyState({ swordHand: 'R' }); const sim = new SimPlayer();
if (process.argv[5] === 'melee') { sim.cool.bow = 1e9; sim.cool.knife = 1e9; sim.cool.cmd = 1e9; sim.cool.conch = 1e9; }
if (process.argv[5] === 'idle') { sim.think = () => {}; }
const dt = 1 / 30; let t = 0; const evCount = {};
const origTake = body.take.bind(body); body.take = () => { const e = origTake(); for (const x of e) evCount[x.type] = (evCount[x.type] || 0) + 1; return e; };
game.start();
let nanCheck = 0;
for (let i = 0; i < secs * 30; i++) {
  t += dt;
  sim.think(game, dt); sim.step(dt);
  const f = sim.frame(); if (i % 2) delete f.face;
  body.update(f, t, dt);
  game.update(dt, body, t);
  while (queue.length) queue.shift()();
  const p = game.king.root.position; if (!isFinite(p.x + p.y + p.z) || !isFinite(game.tmp.tip.x)) { nanCheck++; if (nanCheck < 3) console.log('NaN at', i); }
  if (game.state === 'over') break;
}
console.log('diff', diff, 'time', t.toFixed(0), 'state', game.state, 'kingdom', game.kIdx, 'wave', game.waveIdx, 'hp', game.hp.toFixed(0), 'score', game.score, 'kos', game.kos);
console.log('events', JSON.stringify(evCount));
console.log('stats', JSON.stringify(game.stats));
console.log('floats', JSON.stringify(log.floats));
console.log('banners', log.banners.slice(0, 40).join('\n  '));
console.log('hints', log.hints.join(' / '));
console.log('over', JSON.stringify(log.over), 'hurt', log.hurt.toFixed(0), 'nan', nanCheck, 'enemies', game.enemies.length, 'proj', game.projectiles.length, 'particles', game.particles.length);
const kp = game.king.root.position;
console.log('king', kp.x.toFixed(1), kp.z.toFixed(1), 'sim mode', sim.mode, 'queue', game.queue.length);
for (const e of game.enemies) console.log(' ', e.type, e.state, 'hp', e.hp.toFixed(1), 'pos', e.root.position.x.toFixed(1), e.root.position.z.toFixed(1), 'dist', Math.hypot(e.root.position.x-kp.x, e.root.position.z-kp.z).toFixed(1));
