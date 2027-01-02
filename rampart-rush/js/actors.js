// The runner (a young palace messenger in a saffron turban) and the tiger that chases them.
import * as THREE from 'three';
import * as T from './textures.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const cap = (r, l, m, seg = 10) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, seg), m);
const sph = (r, m, w = 16, h = 12) => new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m);
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function hang(parent, mesh, y) { mesh.position.y = y; parent.add(mesh); return mesh; }
const lerp = (a, b, k) => a + (b - a) * k;

export class Runner {
  constructor() {
    const skin = mat(0x9a613e, { roughness: 0.55 }), kurta = mat(0xf5ecd9, { roughness: 0.75 }), vest = new THREE.MeshStandardMaterial({ map: T.cloth('#1f7f8a', '#e2b64a', 'vest'), roughness: 0.65 });
    const pants = mat(0x2b3a6e, { roughness: 0.8 }), sash = mat(0xc4262e, { roughness: 0.6 }), turban = new THREE.MeshStandardMaterial({ map: T.cloth('#ff9d1e', '#e8581a', 'turban'), roughness: 0.7 });
    const gold = mat(0xe4b14a, { metalness: 1, roughness: 0.25 }), shoe = mat(0x5a2c16, { roughness: 0.5 }), dark = mat(0x1b120c, { roughness: 0.4 });
    this.mats = [skin, kurta, vest, pants, sash, turban, gold, shoe, dark];
    const root = this.root = new THREE.Group(); const body = this.body = pivot(root, 0, 0, 0);
    const hips = this.hips = pivot(body, 0, 0.98, 0);
    hang(hips, cap(0.17, 0.12, pants), 0.02).scale.set(1.15, 1, 0.9);
    const torso = this.torso = pivot(hips, 0, 0.08, 0);
    const chest = cap(0.19, 0.3, kurta); chest.position.y = 0.3; chest.scale.set(1.12, 1, 0.82); torso.add(chest);
    const v = cap(0.2, 0.2, vest); v.position.y = 0.36; v.scale.set(1.14, 1, 0.86); torso.add(v);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 20), sash); belt.rotation.x = Math.PI / 2; belt.position.y = 0.08; belt.scale.set(1.12, 0.86, 1); torso.add(belt);
    const neckP = this.neck = pivot(torso, 0, 0.6, 0);
    hang(neckP, cap(0.06, 0.06, skin), 0.02);
    const head = this.head = pivot(neckP, 0, 0.16, 0);
    const face = sph(0.13, skin); face.scale.set(0.95, 1.08, 1); head.add(face);
    for (const s of [-1, 1]) { const e = sph(0.018, dark, 8, 6); e.position.set(s * 0.045, 0.02, -0.118); head.add(e); }
    const mou = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.01), dark); mou.position.set(0, -0.055, -0.12); head.add(mou);
    const tb = sph(0.15, turban); tb.position.set(0, 0.08, 0.01); tb.scale.set(1.05, 0.82, 1.08); head.add(tb);
    const tb2 = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.04, 8, 20), turban); tb2.rotation.x = Math.PI / 2; tb2.position.y = 0.05; head.add(tb2);
    const jewel = sph(0.028, gold, 8, 6); jewel.position.set(0, 0.08, -0.15); head.add(jewel);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.16, 6), mat(0xfff3d6)); plume.position.set(0, 0.2, -0.12); plume.rotation.x = -0.35; head.add(plume);
    // a scarf that streams out behind
    const scarfGeo = new THREE.PlaneGeometry(0.16, 0.7, 1, 6); scarfGeo.translate(0, -0.35, 0);
    this.scarf = new THREE.Mesh(scarfGeo, new THREE.MeshStandardMaterial({ map: T.cloth('#ff9d1e', '#e8581a', 'turban'), side: THREE.DoubleSide, roughness: 0.7 }));
    this.scarf.position.set(0, 0.05, 0.13); this.scarf.rotation.x = 1.2; head.add(this.scarf); this.scarfBase = scarfGeo.attributes.position.array.slice();
    this.limbs = {};
    for (const s of [-1, 1]) {
      const k = s < 0 ? 'L' : 'R';
      const sh = pivot(torso, s * 0.25, 0.52, 0); const up = cap(0.062, 0.2, kurta); up.position.y = -0.14; sh.add(up);
      const el = pivot(sh, 0, -0.28, 0); const lo = cap(0.052, 0.18, skin); lo.position.y = -0.12; el.add(lo);
      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), gold); bangle.rotation.x = Math.PI / 2; bangle.position.y = -0.2; el.add(bangle);
      const hand = sph(0.055, skin, 10, 8); hand.position.y = -0.27; el.add(hand);
      const hip = pivot(hips, s * 0.1, -0.02, 0); const th = cap(0.085, 0.3, pants); th.position.y = -0.22; hip.add(th);
      const kn = pivot(hip, 0, -0.44, 0); const sn = cap(0.07, 0.3, pants); sn.position.y = -0.2; kn.add(sn);
      const ft = pivot(kn, 0, -0.44, 0); const f = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), shoe); f.position.set(0, -0.02, -0.05); ft.add(f);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 8), shoe); tip.rotation.x = -Math.PI / 2 - 0.5; tip.position.set(0, 0.02, -0.19); ft.add(tip);
      this.limbs[k] = { sh, el, hip, kn, ft };
    }
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    this.phase = 0; this.slideK = 0; this.airK = 0; this.stumbleK = 0; this.cheer = 0;
  }

  // p: game player state; v: forward speed (m/s)
  update(p, v, dt, t, state) {
    const L = this.limbs; this.root.position.set(p.x, Math.max(p.y, -3), -p.dist);
    const running = state === 'run';
    if (running) this.phase += dt * (5.2 + v * 0.34);
    const ph = this.phase;
    this.slideK = lerp(this.slideK, p.slide > 0 && !p.air ? 1 : 0, Math.min(1, dt * 14));
    this.airK = lerp(this.airK, p.air ? 1 : 0, Math.min(1, dt * 12));
    this.stumbleK = lerp(this.stumbleK, p.stumble > 0 ? 1 : 0, Math.min(1, dt * 10));
    const run = running ? 1 - Math.max(this.slideK, this.airK) : 0;
    const s1 = Math.sin(ph), c1 = Math.cos(ph);
    // legs
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const l = L[k]; const a = s1 * sg;
      const runHip = a * 0.95, runKnee = -(0.2 + 1.35 * Math.max(0, c1 * sg)); // knee folds as the leg swings forward
      const idleHip = 0, idleKnee = -0.05;
      const airHip = sg > 0 ? 1.2 : 0.5, airKnee = sg > 0 ? -1.7 : -1.2;
      const slHip = 1.45, slKnee = sg > 0 ? -0.2 : -0.9;
      let hip = running ? runHip : idleHip, knee = running ? runKnee : idleKnee;
      hip = lerp(hip, airHip, this.airK); knee = lerp(knee, airKnee, this.airK);
      hip = lerp(hip, slHip, this.slideK); knee = lerp(knee, slKnee, this.slideK);
      l.hip.rotation.x = hip; l.kn.rotation.x = knee; l.ft.rotation.x = running ? Math.max(0, -a) * 0.5 : 0;
      // arms swing against the legs
      let arm = running ? -a * 1.0 : 0.05, elb = running ? 1.35 + a * 0.25 : 0.3; let side = sg * 0.08;
      arm = lerp(arm, 2.5, this.airK * 0.8); elb = lerp(elb, 0.4, this.airK);
      arm = lerp(arm, -0.6, this.slideK); elb = lerp(elb, 0.5, this.slideK); side = lerp(side, sg * 0.7, this.slideK);
      if (this.stumbleK > 0.05) { arm = lerp(arm, 2 + Math.sin(t * 20 + sg) * 0.8, this.stumbleK); side = lerp(side, sg * 1.2, this.stumbleK); }
      if (!running && this.cheer > 0) { arm = 2.8 + Math.sin(t * 10) * 0.2; }
      l.sh.rotation.x = arm; l.sh.rotation.z = -side; l.el.rotation.x = elb;
    }
    // body
    const bob = running ? Math.abs(c1) * 0.07 * run : 0;
    this.hips.position.y = lerp(0.98 + bob - 0.03, 0.42, this.slideK) - this.airK * 0.12;
    this.torso.rotation.x = lerp(running ? -0.2 * run - 0.05 : 0, 1.05, this.slideK) - this.stumbleK * 0.4 - this.airK * 0.15;
    this.torso.rotation.y = running ? s1 * 0.12 * run : 0;
    this.head.rotation.x = -this.torso.rotation.x * 0.6 + (this.slideK * -0.3);
    this.body.rotation.z = -p.lean * 0.28; this.body.rotation.y = p.lean * 0.15;
    // scarf ripples in the wind
    const pos = this.scarf.geometry.attributes.position; const b = this.scarfBase;
    for (let i = 0; i < pos.count; i++) { const y = b[i * 3 + 1]; pos.array[i * 3 + 2] = b[i * 3 + 2] + Math.sin(t * 14 + y * 9) * 0.05 * (-y); pos.array[i * 3] = b[i * 3] + Math.sin(t * 9 + y * 6) * 0.03 * (-y); }
    pos.needsUpdate = true; this.scarf.rotation.x = lerp(0.35, 1.35, Math.min(1, v / 16));
  }
}

export class Tiger {
  constructor() {
    const fur = new THREE.MeshStandardMaterial({ map: T.tigerFur(), roughness: 0.75 });
    const white = mat(0xf7ecd8, { roughness: 0.8 }), dark = mat(0x140a05), eye = new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffa800, emissiveIntensity: 1.2 }), nose = mat(0x3a1a12), tooth = mat(0xffffff, { roughness: 0.3 });
    const root = this.root = new THREE.Group(); root.scale.setScalar(1.25);
    const body = this.bodyG = pivot(root, 0, 0.95, 0);
    const torso = cap(0.36, 1.1, fur, 14); torso.rotation.x = Math.PI / 2; torso.scale.set(1, 1, 0.92); body.add(torso);
    const head = this.head = pivot(body, 0, 0.18, -0.85);
    const skull = sph(0.3, fur); skull.scale.set(1.05, 0.92, 1); head.add(skull);
    const muz = sph(0.17, white, 12, 10); muz.position.set(0, -0.08, -0.24); muz.scale.set(1.2, 0.8, 1); head.add(muz);
    const ns = sph(0.055, nose, 8, 6); ns.position.set(0, -0.02, -0.38); head.add(ns);
    for (const s of [-1, 1]) {
      const e = sph(0.045, eye, 10, 8); e.position.set(s * 0.12, 0.07, -0.25); head.add(e);
      const pupil = sph(0.02, dark, 6, 4); pupil.position.set(s * 0.12, 0.07, -0.29); head.add(pupil);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 8), fur); ear.position.set(s * 0.2, 0.27, 0.02); ear.rotation.z = -s * 0.35; head.add(ear);
      const cheek = sph(0.12, white, 10, 8); cheek.position.set(s * 0.19, -0.1, -0.12); head.add(cheek);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.08, 6), tooth); fang.position.set(s * 0.06, -0.2, -0.3); fang.rotation.x = Math.PI; head.add(fang);
    }
    this.jaw = sph(0.12, white, 10, 8); this.jaw.position.set(0, -0.19, -0.2); this.jaw.scale.set(1, 0.5, 1.1); head.add(this.jaw);
    this.legs = [];
    for (const [x, z] of [[-0.2, -0.55], [0.2, -0.55], [-0.2, 0.55], [0.2, 0.55]]) {
      const hp = pivot(body, x, -0.1, z); const up = cap(0.11, 0.42, fur); up.position.y = -0.3; hp.add(up);
      const kn = pivot(hp, 0, -0.56, 0); const lo = cap(0.08, 0.3, fur); lo.position.y = -0.2; kn.add(lo);
      const paw = sph(0.1, white, 10, 8); paw.position.set(0, -0.4, -0.04); paw.scale.set(1, 0.6, 1.2); kn.add(paw);
      this.legs.push({ hp, kn, front: z < 0 });
    }
    const tail = this.tail = pivot(body, 0, 0.12, 0.85); this.tailSegs = [];
    let p = tail; for (let i = 0; i < 6; i++) { const seg = cap(0.05 - i * 0.004, 0.14, i === 5 ? dark : fur, 8); seg.rotation.x = Math.PI / 2; seg.position.z = 0.1; const j = pivot(p, 0, 0, 0.17); j.add(seg); this.tailSegs.push(j); p = j; }
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.phase = 0; this.roar = 0;
  }
  update(x, z, v, dt, t, visible) {
    this.root.visible = visible; if (!visible) return;
    this.root.position.set(x, 0, z); this.phase += dt * (6 + v * 0.35); const ph = this.phase;
    this.legs.forEach((l, i) => { const off = (l.front ? 0 : Math.PI) + (i % 2) * 0.5; const a = Math.sin(ph + off); l.hp.rotation.x = a * 0.75; l.kn.rotation.x = l.front ? -Math.max(0, -a) * 1.0 : Math.max(0, a) * 1.1; });
    this.bodyG.rotation.x = Math.sin(ph) * 0.07; this.bodyG.position.y = 0.95 + Math.abs(Math.cos(ph)) * 0.1;
    this.head.rotation.x = -Math.sin(ph) * 0.1 - this.roar * 0.35;
    this.jaw.position.y = -0.19 - this.roar * 0.12; this.roar = Math.max(0, this.roar - dt * 1.5);
    this.tailSegs.forEach((s, i) => { s.rotation.x = 0.25 + Math.sin(t * 5 - i * 0.6) * 0.12; s.rotation.y = Math.sin(t * 3 - i * 0.5) * 0.25; });
  }
}
