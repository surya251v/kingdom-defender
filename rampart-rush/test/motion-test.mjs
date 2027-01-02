// Feeds made-up body poses (like the camera gives) into the motion reader and checks the moves it reports.
import { Motion } from '../js/motion.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// a standing person in a landscape picture, shoulders 0.16 of picture height apart (about 2.5 m from the phone)
function pose({ dy = 0, dx = 0, tilt = 0, kneeL = 0, kneeR = 0, handsUp = false, armL = 0, armR = 0, legs = true, noise = 0, sw = 0.16, top = 0.35, hips = true, ears = true } = {}, aspect = 16 / 9) {
  const cx = 0.5, shy = top + dy; const k = sw / 0.16; const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  const n = () => (Math.random() - 0.5) * noise;
  const X = (mx) => 1 - mx / aspect; // the reader mirrors x and multiplies by aspect
  const hipY = shy + 0.32 * k + (dy > 0 ? dy * 0.5 : 0); const mc = cx * aspect + dx;
  const hx = mc, sx = mc + Math.sin(tilt) * 0.32 * k;
  // a point below the bottom of the picture is reported the way MediaPipe does: outside 0..1 and barely visible
  const set = (i, mx, y, v = 0.9) => { lm[i] = { x: X(mx + n()), y: y + n(), visibility: y > 1 || y < 0 ? 0.2 : v }; };
  set(0, sx, shy - 0.12 * k); set(11, sx - sw / 2, shy); set(12, sx + sw / 2, shy);
  if (ears) { set(7, sx - 0.031 * k, shy - 0.13 * k); set(8, sx + 0.031 * k, shy - 0.13 * k); }
  set(23, hx - 0.06 * k, hipY, hips ? 0.9 : 0.1); set(24, hx + 0.06 * k, hipY, hips ? 0.9 : 0.1);
  set(25, hx - 0.06 * k, hipY + 0.2 * k - kneeL * k, legs && hips ? 0.9 : 0.1); set(26, hx + 0.06 * k, hipY + 0.2 * k - kneeR * k, legs && hips ? 0.9 : 0.1);
  set(27, hx - 0.06 * k, hipY + 0.4 * k - kneeL * 0.6 * k, legs && hips ? 0.9 : 0.1); set(28, hx + 0.06 * k, hipY + 0.4 * k - kneeR * 0.6 * k, legs && hips ? 0.9 : 0.1);
  set(15, sx - sw / 2 - 0.02 * k, handsUp ? shy - 0.25 * k : shy + 0.2 * k - armL * k); set(16, sx + sw / 2 + 0.02 * k, handsUp ? shy - 0.25 * k : shy + 0.2 * k - armR * k);
  return lm;
}
const FPS = 24;
function run(seq, m = new Motion()) { let t = m.t || 0; const ev = []; for (const f of seq) { for (let i = 0; i < Math.round(f.s * FPS); i++) { t += 1 / FPS; const o = typeof f.p === 'function' ? f.p(t) : f.p; m.update(o ? pose(o) : null, t, 16 / 9); ev.push(...m.take()); } } return { m, ev }; }
const still = { s: 1.5, p: { noise: 0.004 } };
const count = (ev, k) => ev.filter((e) => e === k).length;
{ const { ev } = run([still, { s: 3, p: { noise: 0.004 } }]); ok(ev[0] === 'calibrated' && ev.length === 1, `standing still: only "calibrated" (${ev.join(',')})`); }
const runLegs = (t) => ({ kneeL: Math.max(0, Math.sin(t * 2 * Math.PI * 1.4)) * 0.12, kneeR: Math.max(0, -Math.sin(t * 2 * Math.PI * 1.4)) * 0.12, dy: -Math.abs(Math.sin(t * 2 * Math.PI * 1.4)) * 0.012, noise: 0.004 });
{ const { m, ev } = run([still, { s: 4, p: runLegs }]); const other = ev.filter((e) => e !== 'calibrated');
  ok(m.run > 0.6 && other.length === 0, `running on the spot: run ${m.run.toFixed(2)}, steps ${m.steps}, no other moves (${other.join(',')})`); ok(m.steps >= 8, `steps counted while running (${m.steps})`); }
{ const { m, ev } = run([still, { s: 4, p: (t) => ({ armL: Math.max(0, Math.sin(t * 9)) * 0.12, armR: Math.max(0, -Math.sin(t * 9)) * 0.12, legs: false, noise: 0.003 }) }]);
  ok(m.run > 0.5 && ev.filter((e) => e !== 'calibrated').length === 0, `legs out of picture, arms pumping: run ${m.run.toFixed(2)}`); }
{ const { m } = run([still, { s: 4, p: runLegs }, { s: 3, p: { noise: 0.004 } }]); ok(m.run < 0.15, `stopping running drops the run speed (${m.run.toFixed(2)})`); }
const jumpSeq = [{ s: 0.15, p: { dy: 0.03 } }, { s: 0.35, p: { dy: -0.08 } }, { s: 0.2, p: { dy: 0.02 } }, { s: 1, p: {} }];
{ const { ev } = run([still, ...jumpSeq]); ok(count(ev, 'jump') === 1 && count(ev, 'duck') === 0, `a jump: ${ev.join(',')}`); }
{ const { ev } = run([still, ...jumpSeq, ...jumpSeq, ...jumpSeq]); ok(count(ev, 'jump') === 3, `three jumps in a row: ${count(ev, 'jump')}`); }
{ const { ev, m } = run([still, { s: 0.3, p: { dy: 0.05 } }, { s: 1.2, p: { dy: 0.11 } }]); ok(count(ev, 'duck') === 1 && m.ducking, `a squat: duck once and still held (${ev.join(',')})`);
  run([{ s: 0.6, p: {} }], m); ok(!m.ducking, 'standing up ends the duck'); }
{ const { ev } = run([still, { s: 0.8, p: { tilt: -0.3 } }, { s: 0.8, p: {} }]); ok(count(ev, 'left') === 1 && count(ev, 'right') === 0, `lean left: ${ev.join(',')}`); }
{ const { ev } = run([still, { s: 0.8, p: { tilt: 0.3 } }, { s: 0.8, p: {} }, { s: 0.8, p: { tilt: 0.3 } }, { s: 0.5, p: {} }]); ok(count(ev, 'right') === 2 && count(ev, 'left') === 0, `lean right twice: ${ev.join(',')}`); }
{ const { ev } = run([still, { s: 1.5, p: { dx: -0.2 } }]); ok(count(ev, 'left') === 1, `step to the left: ${ev.join(',')}`); }
{ const { ev } = run([still, { s: 0.6, p: { handsUp: true } }, { s: 0.6, p: {} }]); ok(count(ev, 'jump') === 1, `both hands up = jump: ${ev.join(',')}`); }
{ const { ev } = run([still, { s: 3, p: runLegs }, ...jumpSeq, { s: 2, p: runLegs }]); const e = ev.filter((x) => x !== 'calibrated'); ok(count(e, 'jump') === 1 && e.length === 1, `running then jumping: ${e.join(',')}`); }
{ const m = new Motion(); run([still], m); const { ev } = run([{ s: 1, p: null }, { s: 1, p: {} }], m); ok(!ev.length, 'losing and finding the player sends no moves'); }
{ const { m, ev } = run([{ s: 7, p: runLegs }]); ok(ev.includes('calibrated') && m.cal, `finds a player who keeps running on the spot (after a few seconds)`); }
// ---- close to the phone: only the head and shoulders in the picture (like a player standing too near)
const near = { sw: 0.42, top: 0.78, hips: false, noise: 0.004 };
const N = (o) => ({ ...near, ...o });
const nearStill = { s: 4.5, p: N({}) };
{ const { m, ev } = run([nearStill]); ok(ev.includes('calibrated') && m.view.frame === 'upper', `head and shoulders only: still finds the player (${m.view.frame})`); }
{ const { ev } = run([nearStill, { s: 0.15, p: N({ dy: 0.04 }) }, { s: 0.35, p: N({ dy: -0.16 }) }, { s: 1, p: N({}) }]); ok(count(ev, 'jump') === 1 && count(ev, 'duck') === 0, `head and shoulders only: a jump (${ev.join(',')})`); }
{ const { ev, m } = run([nearStill, { s: 0.3, p: N({ dy: 0.1 }) }, { s: 1, p: N({ dy: 0.2 }) }]); ok(count(ev, 'duck') === 1 && m.ducking, `head and shoulders only: a bend or squat (${ev.join(',')})`); }
{ const { ev, m } = run([nearStill, { s: 0.2, p: N({ dy: 0.12 }) }, { s: 1, p: null }]); ok(count(ev, 'duck') === 1 && m.ducking, `ducking right out of the bottom of the picture counts (${ev.join(',')})`); }
{ const { m, ev } = run([nearStill, { s: 4, p: (t) => N({ dy: -Math.abs(Math.sin(t * 2 * Math.PI * 1.4)) * 0.05 }) }]); ok(m.run > 0.5 && m.steps >= 6 && !ev.some((e) => e === 'jump' || e === 'duck'), `head and shoulders only: running bob counts steps (${m.steps}, run ${m.run.toFixed(2)}) and no false moves (${ev.join(',')})`); }
{ const { ev } = run([nearStill, { s: 0.8, p: N({ dx: -0.3 }) }, { s: 0.8, p: N({}) }]); ok(count(ev, 'left') === 1, `head and shoulders only: step left (${ev.join(',')})`); }
// only the face (shoulders below the picture)
const face = { sw: 0.5, top: 1.1, hips: false, noise: 0.003 };
{ const F = (o) => ({ ...face, ...o }); const { ev, m } = run([{ s: 4.5, p: F({}) }, { s: 0.15, p: F({ dy: 0.03 }) }, { s: 0.35, p: F({ dy: -0.2 }) }, { s: 1, p: F({}) }]);
  ok(ev.includes('calibrated') && count(ev, 'jump') === 1, `only the face in the picture: calibrates and sees a jump (${m.view.frame}; ${ev.join(',')})`); }
process.exit(fails ? 1 : 0);
