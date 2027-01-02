// Feeds pretend-player frames shaped exactly like the camera tracker's output (poses list, hands and
// face on alternating frames) through the real body reading and game, and checks the king keeps following.
import * as THREE from 'three';
import { Game } from '../js/game.js';
import { BodyState } from '../js/pose.js';
import { SimPlayer } from '../js/sim.js';
globalThis.setTimeout = (fn) => { fn(); return 0; };
const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(55, 0.5, 0.1, 600);
const game = new Game(scene, cam, {}); const body = new BodyState(); const sim = new SimPlayer();
let t = 0, n = 0, present = 0, frames = 0, msgs = 0; const dt = 1 / 30; const ev = {};
const take = body.take.bind(body); body.take = () => { const e = take(); for (const x of e) ev[x.type] = (ev[x.type] || 0) + 1; return e; };
game.hooks.msg = (m) => { if (m) msgs++; };
game.start(); const start = game.king.root.position.clone(); let minH = 0, maxH = 0;
for (let i = 0; i < 30 * 240; i++) {
  t += dt; sim.think(game, dt); sim.step(dt); const f = sim.frame();
  const k = n++; const out = {};
  if (k % 2 === 0) out.poses = [f.pose]; else out.hands = f.hands; // the tracker alternates body and hands
  if (k % 4 === 3) out.face = { list: [{ blend: f.face.blend, lm: null }] };
  body.update(out, t, dt); game.update(dt, body, t);
  frames++; if (body.present) present++;
  minH = Math.min(minH, game.heading); maxH = Math.max(maxH, game.heading);
  if (game.state === 'over') break;
}
const moved = game.king.root.position.distanceTo(start);
console.log(`present ${(100 * present / frames).toFixed(1)}% of frames, "step into view" shown ${msgs} times, king moved ${moved.toFixed(1)} m, turned ${(minH).toFixed(2)}..${maxH.toFixed(2)} rad`);
console.log('state', game.state, 'kingdom', game.kIdx, 'kos', game.kos, 'events', JSON.stringify(ev));
