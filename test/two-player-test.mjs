// King and queen: two pretend players in one camera picture, split by side, each driving their own hero.
import * as THREE from 'three';
import { Game } from '../js/game.js';
import { BodyState, splitForTwo } from '../js/pose.js';
import { SimPlayer } from '../js/sim.js';
const secs = +(process.argv[2] || 240), aspect = +(process.argv[3] || 0.46), only = process.argv[4]; // only=king|queen: the other player is away
globalThis.setTimeout = (fn) => { queue.push(fn); return 0; }; const queue = [];
const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(55, aspect, 0.1, 600);
const msgs = {}; let over = null;
const game = new Game(scene, cam, { diff: 'normal', players: 2, hooks: { msg: (m) => { if (m) msgs[m] = (msgs[m] || 0) + 1; }, over: (s) => { over = s; } } });
const sims = [new SimPlayer({ shiftX: 0.2 }), new SimPlayer({ shiftX: -0.2 })];
const bodies = [new BodyState(), new BodyState()];
const ev = [{}, {}]; bodies.forEach((b, i) => { const o = b.take.bind(b); b.take = () => { const e = o(); for (const x of e) ev[i][x.type] = (ev[i][x.type] || 0) + 1; return e; }; });
game.start();
const dt = 1 / 30; let t = 0; let wrong = 0, frames = 0; const moved = [0, 0]; const last = game.heroes.map((h) => h.king.root.position.clone());
const hits = [0, 0]; const origHurt = game.hurtKing.bind(game); game.hurtKing = (...a) => { hits[game.cur.idx]++; return origHurt(...a); };
for (let i = 0; i < secs * 30; i++) {
  t += dt;
  const fr = sims.map((s, k) => { game.cur = game.heroes[k]; s.think(game, dt); s.step(dt); return s.frame(); });
  game.cur = game.heroes[0];
  const use = fr.filter((_, k) => !only || (only === 'king' ? k === 0 : k === 1));
  // shaped like the real tracker: body on even frames, hands on odd frames, faces every 4th
  const f = {};
  if (i % 2 === 0) f.poses = use.map((x) => x.pose).reverse();
  else f.hands = use.flatMap((x) => x.hands);
  if (i % 4 === 3) f.face = { list: use.map((x) => ({ blend: x.face.blend, lm: x.face.lm })) };
  const parts = splitForTwo(f, bodies);
  if (f.poses && !only) { frames++; if (parts[0].poses[0] !== fr[0].pose || parts[1].poses[0] !== fr[1].pose) wrong++; }
  bodies.forEach((b, k) => b.update(parts[k], t, dt));
  game.update(dt, bodies, t);
  while (queue.length) queue.shift()();
  game.heroes.forEach((h, k) => { moved[k] += h.king.root.position.distanceTo(last[k]); last[k].copy(h.king.root.position); });
  if (game.state === 'over') break;
}
const [a, b] = game.heroes.map((h) => h.king.root.position);
console.log('time', t.toFixed(0), 'state', game.state, 'kingdom', game.kIdx, 'wave', game.waveIdx, 'hp', game.hp.toFixed(0), 'score', game.score, 'kos', game.kos);
console.log('wrong side', wrong, 'of', frames, 'present', bodies.map((x) => x.present), 'calib', bodies.map((x) => !!x.calib));
console.log('moved king', moved[0].toFixed(1), 'queen', moved[1].toFixed(1), 'apart', a.distanceTo(b).toFixed(1), 'hits on king', hits[0], 'queen', hits[1]);
console.log('events king', JSON.stringify(ev[0])); console.log('events queen', JSON.stringify(ev[1]));
console.log('msgs', JSON.stringify(msgs), 'over', !!over, 'nan', !isFinite(a.x + b.x + game.camera.position.x));
