import * as THREE from 'three';
import { Game } from '/home/user/kingdom-defender/js/game.js';
import { BodyState } from '/home/user/kingdom-defender/js/pose.js';
import { SimPlayer } from '/home/user/kingdom-defender/js/sim.js';
globalThis.setTimeout = (f) => 0;
const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(55, 1.8, 0.1, 600);
const game = new Game(scene, cam, {}); const body = new BodyState(); const sim = new SimPlayer();
game.start(); let t = 0; const dt = 1/30;
for (let i = 0; i < 30*40; i++) { t += dt; sim.think(game, dt); sim.step(dt); body.update(sim.frame(), t, dt); game.update(dt, body, t);
  if (i > 30*25 && i % 10 === 0) { const kp = game.king.root.position; const e = game.alive()[0]; if (!e) continue; const T = game.tmp; console.log(t.toFixed(1), sim.mode, 'e', e.state, e.root.position.x.toFixed(2), e.root.position.z.toFixed(2), 'king', kp.x.toFixed(2), kp.z.toFixed(2), 'tip', T.tip.x.toFixed(2), T.tip.y.toFixed(2), T.tip.z.toFixed(2), 'spd', (game.swordSpeed||0).toFixed(1), 'vis', game.king.sword.visible, 'bow', body.bow.state); } }
