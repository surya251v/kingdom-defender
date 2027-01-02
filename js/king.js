// The 3D king: a jointed character built from simple shapes, posed from the player's body.
import * as THREE from 'three';
import { brocade, shieldFace, skinTex } from './textures.js';

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m = new THREE.Matrix4();
const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, -1);

function mat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o }); }

export function kingMaterials(queen = false) {
  const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, metalness: 0, ...o });
  const M = {
    skin: phys(0xc08a5e, { roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color(0xffc9a0), map: skinTex(0xc08a5e) }),
    gold: phys(0xe0ab3c, { metalness: 0.95, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    goldDark: phys(0xa8741f, { metalness: 0.9, roughness: 0.35 }),
    silk: phys(0xf6eedd, { roughness: 0.55, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xfff4da) }),
    saffron: phys(0xf08a24, { roughness: 0.5, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffd08a) }),
    saffronB: phys(0xffffff, { roughness: 0.5, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffd08a), map: brocade(0xf08a24, 0xffe08a, 't') }),
    red: phys(0xffffff, { roughness: 0.5, sheen: 0.8, sheenColor: new THREE.Color(0xff8a8a), map: brocade(0xa3121c, 0xe8b04a) }),
    cape: phys(0xffffff, { roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0xff9090), side: THREE.DoubleSide, map: brocade(0x8e0f1a, 0xd9a53a, 'c') }),
    dark: mat(0x22150e, { roughness: 0.75 }),
    pearl: phys(0xfff8ee, { roughness: 0.15, clearcoat: 1 }),
    ruby: phys(0xd0102a, { roughness: 0.05, metalness: 0.1, clearcoat: 1, emissive: 0x3a0006, transmission: 0 }),
    emerald: phys(0x0f9a5e, { roughness: 0.05, clearcoat: 1, emissive: 0x032a18 }),
    steel: phys(0xe8eef5, { metalness: 1, roughness: 0.12, clearcoat: 0.5 }),
    plume: mat(0xffffff, { roughness: 0.8 }),
    leather: mat(0x5a3420, { roughness: 0.7 }),
    eye: mat(0xfbf6ee, { roughness: 0.3 }), iris: mat(0x2b1a0e, { roughness: 0.2 }), lip: mat(0x8a4a3a, { roughness: 0.5 }), mouth: mat(0x140303, { roughness: 0.95 }), teeth: mat(0xf4efe2, { roughness: 0.3 }),
  };
  if (queen) { // the warrior queen: rani pink and deep green silks, a long lehenga, black hair
    Object.assign(M, {
      skin: phys(0xc99068, { roughness: 0.48, sheen: 0.45, sheenColor: new THREE.Color(0xffcfa8), map: skinTex(0xc99068) }),
      silk: phys(0xffffff, { roughness: 0.5, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffb0d0), side: THREE.DoubleSide, map: brocade(0x8a0f4a, 0xf0c050) }),
      saffron: phys(0xc2185b, { roughness: 0.5, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffa0c8) }),
      saffronB: phys(0xffffff, { roughness: 0.5, sheen: 1, sheenColor: new THREE.Color(0xffd08a), map: brocade(0xc2185b, 0xffe08a, 't') }),
      red: phys(0xffffff, { roughness: 0.5, sheen: 0.8, sheenColor: new THREE.Color(0x9affd0), map: brocade(0x0b5a45, 0xe8b04a) }),
      cape: phys(0xffffff, { roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0xffa0c8), side: THREE.DoubleSide, map: brocade(0xb0154f, 0xf0c050, 'c') }),
      hair: phys(0x120b08, { roughness: 0.45, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color(0x6a4a3a) }),
      lip: mat(0xa2283a, { roughness: 0.35 }),
    });
  }
  return M;
}

function mesh(geo, m, cast = true) { const x = new THREE.Mesh(geo, m); x.castShadow = cast; x.receiveShadow = false; return x; }
function limb(len, r0, r1, m) { // a tapered limb hanging down from its joint
  const g = new THREE.CylinderGeometry(r1, r0, len, 14, 1); g.translate(0, -len / 2, 0);
  const x = mesh(g, m); const j = mesh(new THREE.SphereGeometry(r0 * 1.02, 14, 10), m); x.add(j); return x;
}

export function buildSword(M, len = 1.2) {
  const g = new THREE.Group();
  // curved talwar blade, built as an extruded shape
  const s = new THREE.Shape();
  const w = 0.045;
  s.moveTo(-w * 0.5, 0); s.quadraticCurveTo(-w * 0.55, len * 0.55, -w * 0.1 + len * 0.02, len * 0.97);
  s.quadraticCurveTo(w * 1.6, len * 0.9, w * 1.3, len * 0.72); s.quadraticCurveTo(w * 0.7, len * 0.4, w * 0.5, 0); s.closePath();
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 18 });
  bg.translate(0, 0.09, -0.004);
  const blade = mesh(bg, M.steel); blade.name = 'blade'; g.add(blade);
  const fuller = mesh(new THREE.BoxGeometry(0.008, len * 0.6, 0.014), M.goldDark, false); fuller.position.set(0, 0.09 + len * 0.32, 0); g.add(fuller);
  const guard = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), M.gold); guard.rotation.z = Math.PI / 2; guard.position.y = 0.08; g.add(guard);
  for (const sx of [-1, 1]) { const b = mesh(new THREE.SphereGeometry(0.025, 10, 8), M.gold); b.position.set(sx * 0.1, 0.08, 0); g.add(b); }
  const grip = mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.15, 10), M.red); grip.position.y = 0.0; g.add(grip);
  const pommel = mesh(new THREE.SphereGeometry(0.045, 12, 10), M.gold); pommel.scale.set(1, 0.55, 1); pommel.position.y = -0.085; g.add(pommel);
  const kb = mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 18, Math.PI), M.gold); kb.rotation.z = Math.PI / 2; kb.position.set(0.0, 0.0, 0); kb.rotation.y = Math.PI / 2; g.add(kb);
  g.userData.len = len + 0.09;
  return g;
}

export function buildBow(M) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.62, 0.08), new THREE.Vector3(0, -0.45, -0.02), new THREE.Vector3(0, -0.2, -0.1), new THREE.Vector3(0, 0, -0.12),
    new THREE.Vector3(0, 0.2, -0.1), new THREE.Vector3(0, 0.45, -0.02), new THREE.Vector3(0, 0.62, 0.08)]);
  const limbM = mesh(new THREE.TubeGeometry(curve, 32, 0.018, 8, false), M.leather); g.add(limbM);
  for (const y of [-0.62, 0.62]) { const tip = mesh(new THREE.SphereGeometry(0.026, 8, 6), M.gold); tip.position.set(0, y, 0.08); g.add(tip); }
  const grip = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), M.gold); grip.position.set(0, 0, -0.12); g.add(grip);
  g.userData.top = new THREE.Vector3(0, 0.62, 0.08); g.userData.bot = new THREE.Vector3(0, -0.62, 0.08);
  return g;
}

export function buildArrowMesh(M, color = 0x8a5a2b) {
  const g = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.8, 6), mat(color)); shaft.rotation.x = Math.PI / 2; g.add(shaft);
  const head = mesh(new THREE.ConeGeometry(0.03, 0.1, 8), M.steel); head.rotation.x = -Math.PI / 2; head.position.z = -0.45; g.add(head);
  for (let i = 0; i < 3; i++) { const f = mesh(new THREE.PlaneGeometry(0.05, 0.14), mat(0xf4f1e6, { side: THREE.DoubleSide }), false); f.position.z = 0.34; f.rotation.set(0, 0, i * Math.PI * 2 / 3); f.rotation.x = 0; f.rotateY(Math.PI / 2); g.add(f); }
  return g;
}

export class King {
  constructor(opts = {}) {
    const Q = this.queen = !!opts.queen;
    const M = this.M = kingMaterials(Q);
    const root = this.root = new THREE.Group(); root.name = 'king';
    const hips = this.hips = new THREE.Group(); hips.position.y = 1.0; root.add(hips);
    const pelvis = mesh(new THREE.SphereGeometry(0.2, 18, 14), M.silk); pelvis.scale.set(1.05, 0.7, 0.8); hips.add(pelvis);
    // dhoti skirt
    const skirt = Q ? mesh(new THREE.CylinderGeometry(0.2, 0.46, 0.9, 30, 1, true), M.silk) : mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.42, 20, 1, true), M.silk);
    skirt.position.y = Q ? -0.42 : -0.2; hips.add(skirt); this.skirt = skirt;
    if (Q) { // lehenga with a gold border that swings as she runs
      const hemQ = mesh(new THREE.TorusGeometry(0.46, 0.018, 8, 40), M.gold); hemQ.rotation.x = Math.PI / 2; hemQ.position.y = -0.45; skirt.add(hemQ);
      const midQ = mesh(new THREE.TorusGeometry(0.34, 0.01, 6, 36), M.gold, false); midQ.rotation.x = Math.PI / 2; midQ.position.y = -0.12; skirt.add(midQ);
    }
    const belt = mesh(new THREE.TorusGeometry(0.205, 0.035, 8, 28), M.gold); belt.rotation.x = Math.PI / 2; belt.position.y = 0.02; hips.add(belt);
    const sash = mesh(new THREE.BoxGeometry(0.12, 0.34, 0.03), M.saffron); sash.position.set(0.0, -0.18, -0.21); hips.add(sash);

    const spine = this.spine = new THREE.Group(); spine.position.y = 0.06; hips.add(spine);
    const torsoG = new THREE.CylinderGeometry(0.2, 0.17, 0.52, 20); torsoG.translate(0, 0.26, 0);
    const torso = mesh(torsoG, M.red); torso.scale.set(Q ? 1.08 : 1.2, 1, Q ? 0.72 : 0.75); spine.add(torso);
    // golden breastplate with a sun medallion
    const plateG = new THREE.SphereGeometry(0.24, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55); plateG.translate(0, -0.02, 0);
    const plate = mesh(plateG, M.gold); plate.scale.set(1.08, 1.15, 0.66); plate.rotation.x = Math.PI; plate.position.set(0, 0.5, 0); spine.add(plate);
    const med = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24), M.gold); med.rotation.x = Math.PI / 2; med.position.set(0, 0.32, -0.16); spine.add(med);
    const gem = mesh(new THREE.SphereGeometry(0.03, 12, 10), M.ruby); gem.position.set(0, 0.32, -0.175); spine.add(gem);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const r = mesh(new THREE.ConeGeometry(0.012, 0.05, 5), M.gold); r.position.set(Math.cos(a) * 0.095, 0.32 + Math.sin(a) * 0.095, -0.165); r.rotation.z = a - Math.PI / 2; spine.add(r); }
    // pearl necklace
    for (let i = 0; i < 17; i++) { const a = Math.PI * (0.15 + 0.7 * i / 16); const p = mesh(new THREE.SphereGeometry(0.016, 8, 6), M.pearl, false); p.position.set(Math.cos(a) * 0.13, 0.5 - Math.sin(a) * 0.12, -0.13 + Math.sin(a) * -0.02); spine.add(p); }
    // shoulder guards
    for (const sx of [-1, 1]) { const sg = mesh(new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.gold); sg.position.set(sx * 0.24, 0.5, 0); sg.rotation.z = -sx * 0.5; spine.add(sg); }
    // royal cape
    const capeG = new THREE.PlaneGeometry(0.44, 0.8, 6, 10); capeG.translate(0, -0.4, 0);
    const cape = this.cape = mesh(capeG, M.cape); cape.position.set(0, 0.52, 0.17); cape.rotation.x = 0.12; spine.add(cape);
    const capeTrim = mesh(new THREE.BoxGeometry(0.46, 0.04, 0.02), M.gold); capeTrim.position.set(0, 0.52, 0.18); spine.add(capeTrim);
    for (const sx of [-1, 1]) { const e = mesh(new THREE.BoxGeometry(0.025, 0.78, 0.02), M.gold, false); e.position.set(sx * 0.21, -0.39, 0.005); cape.add(e); }
    const hem = mesh(new THREE.BoxGeometry(0.44, 0.035, 0.02), M.gold, false); hem.position.set(0, -0.79, 0.005); cape.add(hem);
    this.capeBase = capeG.attributes.position.array.slice();

    const neck = this.neck = new THREE.Group(); neck.position.y = 0.55; spine.add(neck);
    const neckM = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 12), M.skin); neckM.position.y = 0.04; neck.add(neckM);
    const head = this.head = new THREE.Group(); head.position.y = 0.1; neck.add(head);
    const skull = mesh(new THREE.SphereGeometry(0.115, 24, 18), M.skin); skull.scale.set(0.95, 1.12, 1.02); skull.position.y = 0.1; head.add(skull);
    const nose = mesh(new THREE.ConeGeometry(0.018, 0.05, 10), M.skin); nose.rotation.x = -Math.PI / 2; nose.position.set(0, 0.098, -0.122); head.add(nose);
    for (const sx of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.03, 10, 8), M.skin); e.position.set(sx * 0.11, 0.1, 0); head.add(e); const ring = mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12), M.gold, false); ring.position.set(sx * 0.115, 0.06, 0); head.add(ring); }
    // expressive face: eyes with lids, brows, cheeks, mouth and jaw, driven by the player's face
    const F = this.face = { eyes: [], lids: [], brows: [], cheeks: [] };
    for (const sx of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(sx * 0.04, 0.126, -0.094); head.add(eg);
      const ball = mesh(new THREE.SphereGeometry(0.02, 16, 12), M.eye, false); eg.add(ball);
      const iris = mesh(new THREE.SphereGeometry(0.0095, 12, 10), M.iris, false); iris.position.z = -0.0115; eg.add(iris);
      const lid = mesh(new THREE.SphereGeometry(0.0225, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.skin, false); eg.add(lid);
      const brow = mesh(new THREE.BoxGeometry(0.046, 0.011, 0.014), M.dark, false); brow.position.set(sx * 0.042, 0.152, -0.108); head.add(brow);
      const cheek = mesh(new THREE.SphereGeometry(0.024, 12, 10), M.skin, false); cheek.position.set(sx * 0.056, 0.072, -0.07); head.add(cheek);
      F.eyes.push(eg); F.lids.push(lid); F.brows.push({ m: brow, sx }); F.cheeks.push(cheek);
    }
    const mouth = F.mouth = new THREE.Group(); mouth.position.set(0, 0.046, -0.104); head.add(mouth);
    F.cavity = mesh(new THREE.SphereGeometry(0.022, 14, 10), M.mouth, false); F.cavity.scale.set(1.4, 0.2, 0.5); F.cavity.position.z = -0.004; mouth.add(F.cavity);
    F.teeth = mesh(new THREE.BoxGeometry(0.03, 0.007, 0.008), M.teeth, false); F.teeth.position.set(0, 0.004, -0.008); mouth.add(F.teeth);
    F.upper = mesh(new THREE.CapsuleGeometry(0.006, 0.04, 4, 8), M.lip, false); F.upper.rotation.z = Math.PI / 2; F.upper.position.set(0, 0.006, -0.01); mouth.add(F.upper);
    F.lower = mesh(new THREE.CapsuleGeometry(0.0065, 0.036, 4, 8), M.lip, false); F.lower.rotation.z = Math.PI / 2; F.lower.position.set(0, -0.006, -0.01); mouth.add(F.lower);
    F.corners = [-1, 1].map((sx) => { const c = mesh(new THREE.SphereGeometry(0.006, 8, 6), M.lip, false); c.position.set(sx * 0.026, 0, -0.008); mouth.add(c); return c; });
    const jaw = F.jaw = new THREE.Group(); jaw.position.set(0, 0.06, -0.02); head.add(jaw);
    const chin = mesh(new THREE.SphereGeometry(0.05, 14, 10), M.skin, false); chin.scale.set(1.1, 0.7, 1); chin.position.set(0, -0.045, -0.055); jaw.add(chin);
    if (!Q) { const beard = mesh(new THREE.SphereGeometry(0.072, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), M.dark, false); beard.position.set(0, -0.02, -0.02); beard.scale.set(1.1, 0.95, 1.12); jaw.add(beard); }
    // royal moustache with curled ends
    const mc = new THREE.CatmullRomCurve3([new THREE.Vector3(0.004, 0, 0), new THREE.Vector3(0.028, -0.01, 0.004), new THREE.Vector3(0.052, -0.004, 0.012), new THREE.Vector3(0.064, 0.014, 0.018), new THREE.Vector3(0.058, 0.026, 0.02)]);
    const mG = new THREE.TubeGeometry(mc, 20, 0.0085, 8, false);
    F.moust = Q ? [] : [-1, 1].map((sx) => { const m = mesh(mG, M.dark, false); m.position.set(0, 0.066, -0.112); m.scale.x = sx; head.add(m); return m; });
    if (Q) this.queenHead(head, M);
    this.expr = { jaw: 0, smile: 0, brow: 0, browUp: 0, wide: 0, puff: 0, pucker: 0, blinkL: 0, blinkR: 0 }; this.blinkT = 2;
    // pagdi (turban), jewel and plume
    const tur = new THREE.Group(); tur.position.y = 0.195; if (!Q) head.add(tur);
    const dome = mesh(new THREE.SphereGeometry(0.16, 28, 18), M.saffron); dome.scale.set(1.05, 0.78, 1.1); dome.position.set(0, 0.04, 0.01); tur.add(dome);
    for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(0.15 - i * 0.02, 0.016, 8, 36), i % 2 ? M.saffronB : M.red); t.rotation.set(Math.PI / 2 + 0.45 - i * 0.3, 0, 0); t.position.set(0, 0.02 + i * 0.035, 0.0); t.scale.set(1.05, 1.1, 1); tur.add(t); }
    const band = mesh(new THREE.TorusGeometry(0.143, 0.011, 6, 32), M.gold); band.rotation.x = Math.PI / 2; band.position.y = -0.02; tur.add(band);
    const jewel = mesh(new THREE.SphereGeometry(0.032, 14, 10), M.emerald); jewel.position.set(0, 0.05, -0.16); tur.add(jewel);
    const jb = mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 16), M.gold); jb.position.set(0, 0.05, -0.16); tur.add(jb);
    for (let i = 0; i < 2; i++) { const p = mesh(new THREE.SphereGeometry(0.011, 8, 6), M.pearl, false); p.position.set(0, 0.09 + i * 0.022, -0.158); tur.add(p); }
    const plumeC = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.06, -0.16), new THREE.Vector3(0, 0.2, -0.15), new THREE.Vector3(0, 0.3, -0.07), new THREE.Vector3(0, 0.32, 0.05)]);
    const plume = this.plume = mesh(new THREE.TubeGeometry(plumeC, 16, 0.016, 6, false), M.plume); if (!Q) tur.add(plume);
    const crest = mesh(new THREE.ConeGeometry(0.03, 0.12, 8), M.gold); crest.position.set(0, 0.13, -0.12); tur.add(crest);

    // arms
    const arm = (sx) => {
      const sh = new THREE.Group(); sh.position.set(sx * 0.25, 0.47, 0); spine.add(sh);
      const up = limb(0.3, 0.06, 0.05, M.red); sh.add(up);
      const cuff = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.05, 12), M.gold); cuff.position.y = -0.28; up.add(cuff);
      const el = new THREE.Group(); el.position.y = -0.3; up.add(el);
      const fo = limb(0.27, 0.048, 0.04, M.skin); el.add(fo);
      const brace = mesh(new THREE.CylinderGeometry(0.05, 0.047, 0.12, 12), M.gold); brace.position.y = -0.18; fo.add(brace);
      const wr = new THREE.Group(); wr.position.y = -0.27; fo.add(wr);
      const hand = new THREE.Group(); wr.add(hand);
      const fist = mesh(new THREE.SphereGeometry(0.052, 12, 10), M.skin); fist.scale.set(0.9, 1.1, 0.8); hand.add(fist);
      return { sh, up, el, fo, wr, hand };
    };
    this.L = arm(-1); this.R = arm(1);
    // legs
    const leg = (sx) => {
      const h = new THREE.Group(); h.position.set(sx * 0.11, -0.05, 0); hips.add(h);
      const th = limb(0.45, 0.085, 0.065, M.silk); h.add(th);
      const kn = new THREE.Group(); kn.position.y = -0.45; th.add(kn);
      const sh = limb(0.44, 0.06, 0.045, M.silk); kn.add(sh);
      const an = new THREE.Group(); an.position.y = -0.44; sh.add(an);
      const foot = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.24), M.red); foot.position.set(0, -0.03, -0.05); an.add(foot);
      const toe = mesh(new THREE.ConeGeometry(0.04, 0.1, 8), M.gold); toe.rotation.x = -Math.PI / 2 - 0.5; toe.position.set(0, -0.0, -0.2); an.add(toe);
      return { h, th, kn, sh, an };
    };
    this.LL = leg(-1); this.RL = leg(1);
    // weapons
    this.sword = buildSword(M); this.R.hand.add(this.sword);
    this.bow = buildBow(M); this.bow.visible = false; this.L.hand.add(this.bow);
    this.nocked = buildArrowMesh(M); this.nocked.visible = false; root.add(this.nocked);
    const sg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
    this.string = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: 0xf8f0d8 })); this.string.frustumCulled = false; root.add(this.string); this.string.visible = false;
    // dhal: round shield carried in the free (left) hand; raise that hand to block
    const sh = this.shield = new THREE.Group();
    const dg = new THREE.SphereGeometry(0.33, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.3); dg.rotateX(-Math.PI / 2);
    const faceM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: shieldFace(0x5a1a0c, 0xe0ab3c), metalness: 0.35, roughness: 0.4, clearcoat: 0.7 });
    const disc = mesh(dg, faceM); sh.add(disc);
    const back = mesh(new THREE.CircleGeometry(0.31, 40), faceM); back.position.z = 0.005; back.rotation.y = Math.PI; sh.add(back);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const b = mesh(new THREE.SphereGeometry(0.03, 14, 10), M.gold); b.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, -0.155); sh.add(b); }
    const boss = mesh(new THREE.SphereGeometry(0.05, 16, 10), M.gold); boss.position.z = -0.17; boss.scale.z = 0.6; sh.add(boss);
    const rim = mesh(new THREE.TorusGeometry(0.31, 0.018, 10, 48), M.gold); rim.position.z = -0.03; sh.add(rim);
    root.add(sh); this.guardK = 0;
    // fury aura on the blade
    this.glow = new THREE.PointLight(0xff5a1f, 0, 3, 2); this.sword.add(this.glow); this.glow.position.y = 0.6;

    this.state = { y: 0, vy: 0, crouch: 0, runPhase: 0, speed: 0, air: false };
    this.swordSide = 'R';
    this.tmp = { prevTip: new THREE.Vector3(), prevHilt: new THREE.Vector3(), tip: new THREE.Vector3(), hilt: new THREE.Vector3() };
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }

  // hair in a long plait, a gold crown, maang tikka, nose ring and jhumka earrings
  queenHead(head, M) {
    const hair = mesh(new THREE.SphereGeometry(0.128, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), M.hair); hair.scale.set(0.98, 1.12, 1.06); hair.position.set(0, 0.112, 0.012); hair.rotation.x = 0.95; head.add(hair);
    const bun = mesh(new THREE.SphereGeometry(0.06, 16, 12), M.hair); bun.position.set(0, 0.11, 0.12); head.add(bun);
    const plaitC = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.1, 0.13), new THREE.Vector3(0, -0.05, 0.16), new THREE.Vector3(0, -0.2, 0.17), new THREE.Vector3(0, -0.36, 0.16)]);
    const plait = this.plait = mesh(new THREE.TubeGeometry(plaitC, 20, 0.024, 8, false), M.hair); head.add(plait);
    for (let i = 0; i < 5; i++) { const b = mesh(new THREE.TorusGeometry(0.027, 0.006, 6, 14), M.gold, false); const p = plaitC.getPoint(0.2 + i * 0.18); b.position.copy(p); b.rotation.x = Math.PI / 2; head.add(b); }
    const tassel = mesh(new THREE.ConeGeometry(0.02, 0.06, 8), M.gold); tassel.position.set(0, -0.39, 0.16); tassel.rotation.x = Math.PI; head.add(tassel);
    // crown (mukut): a gold band with points and jewels
    const crown = new THREE.Group(); crown.position.set(0, 0.2, 0.005); crown.rotation.x = -0.12; head.add(crown);
    const band = mesh(new THREE.CylinderGeometry(0.108, 0.112, 0.035, 32, 1, true), M.gold); band.material = M.gold; crown.add(band);
    for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.33; const h = i === 4 ? 0.09 : 0.05 + (i % 2) * 0.015; const pt = mesh(new THREE.ConeGeometry(0.016, h, 6), M.gold); pt.position.set(Math.cos(a) * 0.108, 0.017 + h / 2, Math.sin(a) * 0.108); crown.add(pt); if (i % 2 === 0) { const g = mesh(new THREE.SphereGeometry(0.009, 8, 6), i === 4 ? M.ruby : M.emerald, false); g.position.set(Math.cos(a) * 0.113, 0.005, Math.sin(a) * 0.113); crown.add(g); } }
    const tikka = mesh(new THREE.SphereGeometry(0.011, 10, 8), M.ruby, false); tikka.position.set(0, 0.16, -0.112); head.add(tikka);
    const chain = mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.05, 4), M.gold, false); chain.position.set(0, 0.19, -0.11); chain.rotation.x = 0.3; head.add(chain);
    const nath = mesh(new THREE.TorusGeometry(0.014, 0.0022, 6, 16), M.gold, false); nath.position.set(0.016, 0.085, -0.128); nath.rotation.y = 1.2; head.add(nath);
    for (const sx of [-1, 1]) { const j = mesh(new THREE.ConeGeometry(0.02, 0.03, 10, 1, true), M.gold); j.position.set(sx * 0.114, 0.025, 0); j.rotation.x = Math.PI; head.add(j); const d = mesh(new THREE.SphereGeometry(0.006, 6, 5), M.pearl, false); d.position.set(sx * 0.114, 0.005, 0); head.add(d); }
  }

  setSwordHand(S) {
    this.swordSide = S; const h = S === 'R' ? this.R.hand : this.L.hand; const o = S === 'R' ? this.L.hand : this.R.hand;
    h.add(this.sword); o.add(this.bow);
  }

  // set a bone so its rest axis points along dir (dir given in the king's root frame)
  static aim(bone, dir, parentQ, rest = DOWN, maxBlend = 1) {
    _v.set(dir.x, dir.y, dir.z).normalize().applyQuaternion(_q2.copy(parentQ).invert());
    _q.setFromUnitVectors(rest, _v);
    bone.quaternion.slerp(_q, maxBlend);
  }

  rootQ(obj) { // quaternion of obj relative to king root
    const q = new THREE.Quaternion(); let o = obj; const chain = [];
    while (o && o !== this.root) { chain.push(o); o = o.parent; }
    for (let i = chain.length - 1; i >= 0; i--) q.multiply(chain[i].quaternion);
    return q;
  }

  pose(rig, info, dt, t) {
    const st = this.state;
    // whole-body: crouch and jump
    st.crouch += ((info.crouch || 0) - st.crouch) * Math.min(1, dt * 10);
    if (info.jump && !st.air) { st.vy = info.jumpPower || 4.3; st.air = true; st.bigJump = st.vy > 7; }
    if (st.air) { st.vy -= (st.bigJump ? 14 : 12) * dt; st.y += st.vy * dt; if (st.y <= 0) { st.y = 0; st.vy = 0; st.air = false; st.landed = true; } }
    st.mountK = (st.mountK || 0) + (((st.mount || 0) ? 1 : 0) - (st.mountK || 0)) * Math.min(1, dt * 6);
    this.hips.position.y = 1.0 - 0.36 * st.crouch * (1 - st.mountK) + st.y + st.mountK * 1.55;
    // torso from shoulder line and spine direction
    const u = _v.set(rig.spine.x, rig.spine.y, rig.spine.z).normalize();
    if (u.y < 0.5) { u.y = 0.5; u.normalize(); }
    const r = _v2.set(rig.shoulders.x, rig.shoulders.y * 0.7, rig.shoulders.z).normalize();
    r.addScaledVector(u, -r.dot(u)).normalize();
    const z = new THREE.Vector3().crossVectors(r, u);
    _m.makeBasis(r, u, z); const tq = new THREE.Quaternion().setFromRotationMatrix(_m);
    this.spine.quaternion.slerp(tq, Math.min(1, dt * 18));
    const qS = this.spine.quaternion;
    // head
    King.aim(this.head, rig.headF, qS, FWD, 0.6);
    this.head.quaternion.x = THREE.MathUtils.clamp(this.head.quaternion.x, -0.35, 0.35);
    this.head.quaternion.normalize();
    // arms
    for (const [A, upD, foD, stick] of [[this.L, rig.upL, rig.foL, rig.stickL], [this.R, rig.upR, rig.foR, rig.stickR]]) {
      King.aim(A.up, upD, qS, DOWN, 0.75);
      const qU = qS.clone().multiply(A.up.quaternion);
      King.aim(A.el, foD, qU, DOWN, 0.75);
      const qF = qU.clone().multiply(A.el.quaternion);
      King.aim(A.hand, stick, qF, UP, 0.7);
    }
    // legs: from tracking when the legs are visible, otherwise a walk/run cycle
    st.speed += ((info.speed || 0) - st.speed) * Math.min(1, dt * 6);
    st.runPhase += dt * (4 + st.speed * 2.4);
    const sw = Math.min(1, st.speed / 3);
    if (st.mountK > 0.5) {
      for (const [Lg, sx] of [[this.LL, -1], [this.RL, 1]]) { Lg.th.rotation.set(-1.25, 0, sx * -0.55); Lg.kn.rotation.set(1.5, 0, 0); Lg.an.rotation.set(-0.3, 0, 0); }
    } else if (rig.thL && rig.shL) {
      King.aim(this.LL.th, rig.thL, new THREE.Quaternion(), DOWN, 0.6); King.aim(this.LL.kn, rig.shL, this.LL.th.quaternion, DOWN, 0.6);
      King.aim(this.RL.th, rig.thR, new THREE.Quaternion(), DOWN, 0.6); King.aim(this.RL.kn, rig.shR, this.RL.th.quaternion, DOWN, 0.6);
    } else {
      const c = st.crouch, air = st.air ? 1 : 0;
      for (const [Lg, ph] of [[this.LL, 0], [this.RL, Math.PI]]) {
        const s = Math.sin(st.runPhase + ph);
        const thA = -s * 0.9 * sw - c * 1.1 - air * 0.7;
        const knA = Math.max(0, Math.cos(st.runPhase + ph)) * 1.3 * sw + c * 2.1 + air * 1.2;
        Lg.th.rotation.set(thA, 0, 0); Lg.kn.rotation.set(knA, 0, 0); Lg.an.rotation.set(-c * 0.9 - knA * 0.3 + thA * -0.2, 0, 0);
      }
      this.hips.position.y += -Math.abs(Math.sin(st.runPhase)) * 0.06 * sw;
    }
    // cape sways with movement
    const pos = this.cape.geometry.attributes.position; const base = this.capeBase;
    for (let i = 0; i < pos.count; i++) { const y = base[i * 3 + 1]; const k = -y; pos.array[i * 3 + 2] = base[i * 3 + 2] + k * k * (0.25 * sw + 0.1 * Math.sin(t * 2 + base[i * 3] * 4)) + (st.air ? k * 0.3 : 0); }
    pos.needsUpdate = true;
  }

  // bow, string, nocked arrow and shield visuals
  weapons(body, fury, t) {
    const B = body.bow; const drawing = B.state === 'drawing';
    const S = this.swordSide, O = S === 'R' ? 'L' : 'R';
    const bowSide = drawing ? B.bowHand : O;
    const bowHand = bowSide === 'R' ? this.R.hand : this.L.hand, drawHand = bowSide === 'R' ? this.L.hand : this.R.hand;
    if (this.bow.parent !== bowHand) bowHand.add(this.bow);
    this.bow.visible = drawing; this.sword.visible = !drawing;
    this.nocked.visible = this.string.visible = drawing;
    if (drawing) {
      this.root.updateMatrixWorld(true);
      const bp = bowHand.getWorldPosition(new THREE.Vector3()), dp = drawHand.getWorldPosition(new THREE.Vector3());
      const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
      // orient bow perpendicular to aim
      const aimW = new THREE.Vector3(B.aim.x, B.aim.y, B.aim.z).applyQuaternion(this.root.quaternion).normalize();
      const handWQ = bowHand.getWorldQuaternion(new THREE.Quaternion());
      const want = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), aimW);
      this.bow.quaternion.copy(handWQ.invert().multiply(want));
      this.root.updateMatrixWorld(true);
      const top = this.bow.localToWorld(this.bow.userData.top.clone()), bot = this.bow.localToWorld(this.bow.userData.bot.clone());
      const pull = dp.clone();
      const arr = this.string.geometry.attributes.position;
      [top, pull, bot].forEach((p, i) => { const l = p.clone().applyMatrix4(inv); arr.setXYZ(i, l.x, l.y, l.z); });
      arr.needsUpdate = true;
      const mid = pull.clone().applyMatrix4(inv); const toBow = bp.clone().applyMatrix4(inv).sub(mid);
      this.nocked.position.copy(mid).addScaledVector(toBow.clone().normalize(), 0.4);
      this.nocked.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), toBow.normalize());
    }
    // the dhal rides on the free hand; raised in front when guarding, held at the side otherwise
    this.shield.visible = !drawing;
    if (this.shield.visible) {
      this.root.updateMatrixWorld(true);
      const offHand = this.swordSide === 'R' ? this.L.hand : this.R.hand; const sx = this.swordSide === 'R' ? -1 : 1;
      const hp = offHand.getWorldPosition(new THREE.Vector3()); this.root.worldToLocal(hp);
      this.guardK += ((body.guard ? 1 : 0) - this.guardK) * 0.35;
      const g = this.guardK;
      const side = new THREE.Vector3(hp.x + sx * 0.14, hp.y + 0.05, hp.z + 0.02);
      const front = new THREE.Vector3(hp.x * 0.5, Math.max(hp.y, 1.35), Math.min(hp.z, -0.25) - 0.12);
      this.shield.position.lerpVectors(side, front, g);
      const qs = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, sx * 0.75, 0)); const qf = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, sx * 0.15, 0));
      this.shield.quaternion.slerpQuaternions(qs, qf, g);
    }
    const f = fury ? 1 : 0;
    this.glow.intensity += ((f ? 6 + Math.sin(t * 20) * 2 : 0) - this.glow.intensity) * 0.3;
    this.M.steel.emissive.setRGB(f * 0.9, f * 0.25, 0);
  }

  // copy the player's face onto the king
  expression(F, dt) {
    const E = this.expr, k = Math.min(1, dt * 14), f = this.face;
    const src = F && F.vis ? F : null;
    for (const key of ['jaw', 'smile', 'brow', 'browUp', 'wide', 'puff', 'pucker']) E[key] += (((src && src[key]) || 0) - E[key]) * k;
    this.blinkT -= dt; let auto = 0; if (!src) { if (this.blinkT < 0) { this.blinkT = 2 + Math.random() * 3; } auto = this.blinkT < 0.12 ? 1 : 0; }
    E.blinkL += (((src ? src.blinkL : auto) || 0) - E.blinkL) * Math.min(1, dt * 25); E.blinkR += (((src ? src.blinkR : auto) || 0) - E.blinkR) * Math.min(1, dt * 25);
    const jaw = Math.min(1, E.jaw * 1.2), sm = Math.min(1, E.smile * 1.2);
    f.lids.forEach((l, i) => { const b = i === 0 ? E.blinkR : E.blinkL; l.rotation.x = 1.45 + E.wide * 0.4 + E.browUp * 0.15 - Math.min(1, b * 1.15) * 2.6 - E.brow * 0.45; });
    f.eyes.forEach((e) => { e.scale.y = 1 - sm * 0.18; });
    f.brows.forEach(({ m, sx }) => { m.position.y = 0.152 + E.browUp * 0.016 - E.brow * 0.012; m.rotation.z = sx * (E.brow * 0.45 - E.browUp * 0.25); });
    f.cheeks.forEach((c, i) => { const p = 1 + E.puff * 0.8 + sm * 0.25; c.scale.set(p, p, p); c.position.y = 0.072 + sm * 0.008; });
    f.cavity.scale.set(1.3 + sm * 0.6 + jaw * 0.3 - E.pucker * 0.6, 0.15 + jaw * 1.9 + sm * 0.2, 0.6);
    f.cavity.position.y = -jaw * 0.016;
    f.teeth.visible = jaw > 0.12 || sm > 0.35; f.teeth.scale.x = 1 + sm * 0.4;
    f.upper.position.y = 0.006 + sm * 0.002; f.upper.scale.set(1, 1 + sm * 0.3 - E.pucker * 0.4, 1);
    f.lower.position.y = -0.006 - jaw * 0.03; f.lower.scale.set(1, 1 + sm * 0.2 - E.pucker * 0.4, 1);
    f.corners.forEach((c, i) => { const sx = i ? 1 : -1; c.position.set(sx * (0.026 + sm * 0.01 - E.pucker * 0.012), sm * 0.014 - jaw * 0.012, -0.008 - E.pucker * 0.01); });
    f.mouth.position.z = -0.104 - E.pucker * 0.01;
    f.jaw.rotation.x = jaw * 0.22;
    f.moust.forEach((m) => { m.rotation.z = m.scale.x * sm * 0.25; m.position.y = 0.066 + sm * 0.004 + jaw * 0.004; });
  }

  // blade segment in world space (hilt and tip)
  blade(outHilt, outTip) {
    this.sword.updateMatrixWorld(true);
    outHilt.set(0, 0.09, 0); this.sword.localToWorld(outHilt);
    outTip.set(0, this.sword.userData.len, 0); this.sword.localToWorld(outTip);
  }
}
