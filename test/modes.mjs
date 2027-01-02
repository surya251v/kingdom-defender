import * as THREE from 'three';
import { Game } from '/home/user/kingdom-defender/js/game.js';
import { BodyState } from '/home/user/kingdom-defender/js/pose.js';
import { SimPlayer } from '/home/user/kingdom-defender/js/sim.js';
globalThis.setTimeout = (f) => 0;
const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(55, 1.8, 0.1, 600);
const game = new Game(scene, cam, {}); const body = new BodyState(); const sim = new SimPlayer();

game.start(); let t = 0; const dt = 1/30; const modes = {}; let last = '';
const angs = [];
for (let i = 0; i < 30*200; i++) { t += dt; sim.think(game, dt); sim.step(dt); if (sim.mode !== last) { modes[sim.mode] = (modes[sim.mode]||0)+1; last = sim.mode; } body.update(sim.frame(), t, dt); game.update(dt, body, t);
  if (i % 90 === 0) { const kp = game.king.root.position; const n = game.alive().map(e => { const dx=e.root.position.x-kp.x, dz=e.root.position.z-kp.z; const f=game.forwardVec(), r=game.rightVec(); return `${e.type}:${e.state}:d${Math.hypot(dx,dz).toFixed(1)}:a${Math.atan2(dx*r.x+dz*r.z, dx*f.x+dz*f.z).toFixed(1)}`; }); angs.push(`${t.toFixed(0)} h${game.heading.toFixed(2)} turn${body.root.turn.toFixed(2)} ${n.join(' ')}`); } }
console.log(JSON.stringify(modes)); console.log(angs.slice(10, 40).join('\n'));
