import { BodyState } from '../js/pose.js';
import { SimPlayer } from '../js/sim.js';
const dt = 1 / 30;
function run(mode, secs, plan = {}, pre = 1.2) {
  const b = new BodyState(); const s = new SimPlayer(); let t = 0; const ev = []; let mg = false, maxRun = 0, maxCrouch = 0, maxLat = 0, turn = 0;
  const tick = () => { t += dt; s.step(dt); b.update(s.frame(), t, dt); for (const e of b.take()) ev.push(e.type); maxRun = Math.max(maxRun, b.root.run); mg = mg || b.guard; maxCrouch = Math.max(maxCrouch, b.root.crouch); maxLat = Math.max(maxLat, Math.abs(b.root.lateral)); turn = Math.max(turn, Math.abs(b.root.turn)); };
  for (let i = 0; i < pre * 30; i++) tick();
  s.set(mode, secs, plan); if (mode === 'turn') s.body.yaw = 0.8;
  for (let i = 0; i < secs * 30 + 15; i++) { if (mode === 'run') s.mode = 'run'; tick(); }
  console.log(mode.padEnd(9), 'events:', [...new Set(ev)].join(','), '| run', maxRun.toFixed(2), 'crouch', maxCrouch.toFixed(2), 'lat', maxLat.toFixed(2), 'turn', turn.toFixed(2), 'guard', mg);
}
for (const m of ['idle', 'slash', 'bow', 'knife', 'duck', 'jump', 'dodge', 'guard', 'roar', 'smile', 'conch', 'surprise', 'command', 'run', 'turn']) run(m, m === 'bow' ? 1.7 : m === 'run' ? 2.5 : m === 'command' ? 1.2 : 0.8, m === 'slash' ? { side: 1 } : m === 'dodge' ? { dir: 1 } : m === 'bow' ? { aim: { x: 0, y: 0.05, z: -1 } } : {});
