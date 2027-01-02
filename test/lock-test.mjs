// Two people in the picture: the game must keep following the one who started.
import { BodyState } from '../js/pose.js';
import { SimPlayer } from '../js/sim.js';
const dt = 1 / 30; const b = new BodyState(); const me = new SimPlayer(); const other = new SimPlayer(); let t = 0;
const shift = (f, dx, dy = 0) => ({ img: f.pose.img.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })), world: f.pose.world });
let ok = 0, total = 0, lost = 0;
for (let i = 0; i < 300; i++) {
  t += dt; me.step(dt); other.step(dt);
  const a = me.frame(); const poses = [shift(a, 0)];
  if (i > 60) { const o = other.frame(); poses.unshift(shift(o, i < 150 ? 0.33 : 0.18, -0.03)); } // someone walks in beside you
  if (i > 200 && i < 215) poses.splice(1, 1); // you step out for half a second
  b.update({ poses, hands: undefined, face: undefined }, t, dt);
  if (i > 60) { total++; const mine = b.img && Math.abs(b.img[11].x - a.pose.img[11].x) < 0.02; if (mine) ok++; else if (i < 200 || i >= 215) { lost++; if (lost < 4) console.log('wrong at', i); } }
}
console.log(`followed the starting player in ${ok}/${total} frames; frames on the wrong person: ${lost}`);
