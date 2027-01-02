// Plays many runs with a pretend player that reacts late, like a camera player, and checks the rules.
import { Game, Bot } from '../js/game.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function play(diff, delay, skill, secs, seed, camera = false, runFn = null) {
  const g = new Game({ difficulty: diff, seed, camera }); const b = new Bot(g, delay, skill); g.start();
  const dt = 1 / 60; let t = 0; const kinds = {};
  while (g.state === 'run' && t < secs) { if (runFn) g.setRun(runFn(t)); b.update(dt); g.step(dt); t += dt; for (const e of g.takeEvents()) if (e.type === 'hit') kinds[e.kind] = (kinds[e.kind] || 0) + 1; }
  return { g, t, kinds };
}
for (const diff of ['easy', 'normal', 'hard']) {
  const res = []; for (let s = 1; s <= 8; s++) res.push(play(diff, 0.3, 1, 240, s * 97));
  const surv = res.filter((r) => r.g.state === 'run').length; const hits = res.map((r) => JSON.stringify(r.kinds)).join(' ');
  const dist = res.map((r) => Math.round(r.g.p.dist)).join(','), coins = res.map((r) => r.g.coins).join(',');
  console.log(`${diff}: survived 4 min ${surv}/8, dist ${dist}, coins ${coins}, hits ${hits}, top speed ${res[0].g.speed.toFixed(1)}`);
  ok(surv >= 7, `${diff}: a player reacting 0.3 s late survives 4 minutes`);
}
// a careless player gets caught
{ const r = play('normal', 0.3, 0, 120, 5); ok(r.g.state === 'over' && r.t < 40, `doing nothing ends the run (${r.g.overReason} after ${r.t.toFixed(1)} s)`); }
// camera player who stops running: tiger catches up
{ const r = play('normal', 0.3, 1, 120, 9, true, (t) => (t < 20 ? 1 : 0)); ok(r.g.state === 'over' && r.g.overReason === 'caught', `stopping running lets the tiger catch you (${r.t.toFixed(1)} s)`); }
{ const r = play('normal', 0.3, 1, 90, 9, true, () => 1); ok(r.g.state === 'run' && r.g.work.activeTime > 85 && r.g.work.jumps === 0, `camera running counts active time ${r.g.work.activeTime.toFixed(0)} s, jumps ${r.g.work.jumps}, ducks ${r.g.work.ducks}, kcal ${r.g.kcal().toFixed(1)}`); }
// obstacle spacing leaves time to react
{ const g = new Game({ difficulty: 'normal', seed: 3 }); g.start(); let minT = 9; let last = null; for (let i = 0; i < 60 * 180 && g.state === 'run'; i++) { g.p.safe = 9; g.chase = 1; g.step(1 / 60); }
  const o = g.obstacles.slice().sort((a, b) => a.z - b.z); for (let i = 1; i < o.length; i++) { const d = o[i].z - (o[i - 1].z + o[i - 1].len); if (d > 1) minT = Math.min(minT, d / g.speedAt(o[i].z)); }
  ok(minT > 1.1, `obstacles are at least ${minT.toFixed(2)} s apart at speed`); }
process.exit(fails ? 1 : 0);
