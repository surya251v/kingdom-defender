// Enemy soldiers, riders, war elephants and commanders, built from simple shapes.
import * as THREE from 'three';
import { brocade, chainmail, elephantSkin, shieldFace, stripes, emblemFlag, skinTex } from './textures.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...o });
const G = {}; // shared geometries
function geo(key, make) { return G[key] || (G[key] = make()); }
function limbGeo(len, r0, r1) { return geo(`limb${len}${r0}${r1}`, () => { const g = new THREE.CylinderGeometry(r1, r0, len, 10); g.translate(0, -len / 2, 0); return g; }); }
function m(g, mt) { const x = new THREE.Mesh(g, mt); x.castShadow = true; return x; }

const matCache = {};
const SKINS = [0xa87350, 0x8c5b3c, 0xc08a5e, 0x6e4530];
export function kingdomMats(k) {
  if (matCache[k.id]) return matCache[k.id];
  const c = new THREE.Color(k.color), dark = c.clone().multiplyScalar(0.55);
  const ele = elephantSkin(), mail = chainmail();
  const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, ...o });
  const clothMap = brocade(k.color, k.trim, k.id);
  return (matCache[k.id] = {
    cloth: phys(clothMap ? 0xffffff : c, { map: clothMap, sheen: 0.7, sheenColor: c.clone().lerp(new THREE.Color(1, 1, 1), 0.5) }),
    dark: std(dark, { roughness: 0.75 }), trim: phys(k.trim, { metalness: 0.7, roughness: 0.3, clearcoat: 0.4 }),
    skins: SKINS.map((t) => std(skinTex(t) ? 0xffffff : t, { map: skinTex(t), roughness: 0.55 })),
    iron: std(mail.map ? 0xffffff : 0x8f969e, { map: mail.map || null, bumpMap: mail.bump || null, bumpScale: 1.5, metalness: 0.85, roughness: 0.38 }),
    plate: phys(0xa9b0b8, { metalness: 1, roughness: 0.25, clearcoat: 0.5 }),
    steel: phys(0xe3e9ef, { metalness: 1, roughness: 0.15, clearcoat: 0.5 }), wood: std(0x6b4423, { roughness: 0.8 }), hair: std(0x1b120c, { roughness: 0.7 }),
    leather: std(0x5b3a22, { roughness: 0.7 }), white: phys(0xeee6d4, { sheen: 0.6, sheenColor: new THREE.Color(0xffffff) }), gold: phys(0xe0ab3c, { metalness: 0.95, roughness: 0.25, clearcoat: 0.6 }),
    grey: std(ele.map ? 0xffffff : 0x8a8a93, { map: ele.map || null, bumpMap: ele.bump || null, bumpScale: 2.5, roughness: 0.85 }), greyD: std(0x6e6e77, { map: ele.map || null, bumpMap: ele.bump || null, bumpScale: 2, roughness: 0.9 }), ivory: phys(0xf5efdf, { roughness: 0.3, clearcoat: 0.6 }),
    horse: phys(0x7a4a2a, { roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color(0xd09060) }), horseD: std(0x2b1a0e), flag: std(0xffffff, { side: THREE.DoubleSide, map: emblemFlag(k.color, k.trim) }),
    eye: std(0xf8f2e6, { roughness: 0.3 }), iris: std(0x1a100a, { roughness: 0.2 }), lip: std(0x6a3a2a),
    shieldFace: phys(0xffffff, { map: shieldFace(k.color, k.trim), metalness: 0.3, roughness: 0.45, clearcoat: 0.5 }),
    stripe: std(0xffffff, { map: stripes(k.color, k.trim, k.id), side: THREE.DoubleSide }),
  });
}

// humanoid soldier; y up, faces -Z like the king
function buildHuman(M, opt = {}) {
  const s = opt.scale || 1; const skin = M.skins[opt.skinIdx ?? (Math.random() * M.skins.length | 0)]; M = { ...M, skin };
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body); body.scale.setScalar(s);
  const hips = new THREE.Group(); hips.position.y = 0.95; body.add(hips);
  const legs = [];
  for (const sx of [-1, 1]) {
    const h = new THREE.Group(); h.position.set(sx * 0.1, -0.03, 0); hips.add(h);
    const th = m(limbGeo(0.45, 0.075, 0.06), M.dark); h.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.45; th.add(kn);
    const sh = m(limbGeo(0.44, 0.055, 0.045), opt.armour ? M.iron : M.white); kn.add(sh);
    const ft = m(geo('foot', () => { const g = new THREE.CapsuleGeometry(0.05, 0.14, 4, 10); g.rotateX(Math.PI / 2); return g; }), M.leather); ft.position.set(0, -0.46, -0.05); sh.add(ft);
    const wrap = m(geo('wrap', () => new THREE.CylinderGeometry(0.06, 0.05, 0.16, 12)), M.leather); wrap.position.y = -0.36; sh.add(wrap);
    legs.push({ h, kn });
  }
  const spine = new THREE.Group(); spine.position.y = 0.04; hips.add(spine);
  const tg = geo('torso', () => { const g = new THREE.CylinderGeometry(0.19, 0.22, 0.56, 14); g.translate(0, 0.27, 0); return g; });
  const torso = m(tg, opt.armour ? M.iron : M.cloth); torso.scale.set(1.1, 1, 0.75); spine.add(torso);
  const skirt = m(geo('skirt', () => new THREE.CylinderGeometry(0.22, 0.32, 0.34, 14, 1, true)), M.cloth); skirt.position.y = -0.14; spine.add(skirt);
  const sash = m(geo('sash', () => new THREE.TorusGeometry(0.2, 0.03, 8, 24)), M.trim); sash.rotation.x = Math.PI / 2; sash.position.y = 0.05; spine.add(sash);
  const strap = m(geo('strap', () => new THREE.BoxGeometry(0.05, 0.62, 0.02)), M.leather); strap.position.set(0, 0.3, -0.155); strap.rotation.z = 0.7; spine.add(strap);
  if (opt.armour) { const pl = m(geo('plate', () => { const g = new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5); return g; }), M.plate); pl.rotation.x = -Math.PI / 2; pl.scale.set(1.05, 1.2, 0.45); pl.position.set(0, 0.32, -0.12); spine.add(pl); }
  const neck = new THREE.Group(); neck.position.y = 0.58; spine.add(neck);
  const head = new THREE.Group(); head.position.y = 0.1; neck.add(head);
  const sk = m(geo('skull', () => new THREE.SphereGeometry(0.11, 16, 12)), M.skin); sk.scale.set(0.95, 1.1, 1); sk.position.y = 0.08; head.add(sk);
  const mo = m(geo('mou', () => { const g = new THREE.TorusGeometry(0.045, 0.012, 6, 14, Math.PI); g.rotateZ(Math.PI); return g; }), M.hair); mo.position.set(0, 0.055, -0.1); mo.scale.set(1, 0.6, 1); head.add(mo);
  const nose = m(geo('enose', () => new THREE.ConeGeometry(0.016, 0.04, 8)), M.skin); nose.rotation.x = -Math.PI / 2; nose.position.set(0, 0.085, -0.115); head.add(nose);
  for (const sx of [-1, 1]) {
    const e = m(geo('eyeW', () => new THREE.SphereGeometry(0.016, 10, 8)), M.eye); e.position.set(sx * 0.038, 0.106, -0.092); head.add(e);
    const ir = m(geo('eyeI', () => new THREE.SphereGeometry(0.0085, 8, 6)), M.iris); ir.position.set(sx * 0.038, 0.106, -0.105); head.add(ir);
    const br = m(geo('brow', () => new THREE.BoxGeometry(0.04, 0.009, 0.012)), M.hair); br.position.set(sx * 0.04, 0.128, -0.1); br.rotation.z = sx * -0.3; head.add(br);
  }
  if (Math.random() < 0.55) { const bd = m(geo('beardE', () => new THREE.SphereGeometry(0.065, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)), M.hair); bd.position.set(0, 0.05, -0.03); bd.scale.set(1.05, 0.9 + Math.random() * 0.5, 1.1); head.add(bd); }
  if (opt.helmet) {
    const hm = m(geo('helm', () => new THREE.SphereGeometry(0.125, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), M.iron); hm.position.y = 0.11; head.add(hm);
    const sp = m(geo('spike', () => new THREE.ConeGeometry(0.025, 0.12, 8)), M.trim); sp.position.y = 0.26; head.add(sp);
    const ng = m(geo('nasal', () => new THREE.BoxGeometry(0.02, 0.09, 0.02)), M.iron); ng.position.set(0, 0.1, -0.12); head.add(ng);
  } else {
    const tb = m(geo('turb', () => new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), M.cloth); tb.scale.set(1, 0.85, 1.05); tb.position.y = 0.13; head.add(tb);
    const tr = m(geo('turbR', () => new THREE.TorusGeometry(0.115, 0.03, 8, 20)), M.trim); tr.rotation.x = Math.PI / 2; tr.position.y = 0.14; head.add(tr);
  }
  if (opt.crown) {
    const cr = new THREE.Group(); cr.position.y = 0.24; head.add(cr);
    const band = m(geo('crownB', () => new THREE.CylinderGeometry(0.12, 0.125, 0.07, 18, 1, true)), M.gold); cr.add(band);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const sp = m(geo('crownS', () => new THREE.ConeGeometry(0.022, 0.09, 6)), M.gold); sp.position.set(Math.cos(a) * 0.12, 0.07, Math.sin(a) * 0.12); cr.add(sp); }
    const pl = m(geo('plumeB', () => new THREE.ConeGeometry(0.03, 0.3, 8)), M.cloth); pl.position.set(0, 0.2, 0.03); pl.rotation.x = 0.3; cr.add(pl);
  }
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.24, 0.5, 0); spine.add(sh);
    const up = m(limbGeo(0.3, 0.055, 0.045), opt.armour ? M.iron : M.cloth); sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.3; up.add(el);
    const fo = m(limbGeo(0.27, 0.045, 0.038), M.skin); el.add(fo);
    const hand = new THREE.Group(); hand.position.y = -0.28; fo.add(hand);
    const fi = m(geo('fist', () => new THREE.SphereGeometry(0.048, 12, 10)), M.skin); hand.add(fi);
    const band = m(geo('armband', () => new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12)), M.trim); band.position.y = -0.2; fo.add(band);
    arms.push({ sh, up, el, hand });
  }
  if (opt.cape) { const cg = geo('capeE', () => { const g = new THREE.PlaneGeometry(0.6, 1.0); g.translate(0, -0.5, 0); return g; }); const c = m(cg, M.flag); c.position.set(0, 0.52, 0.17); c.rotation.x = 0.15; spine.add(c); }
  return { root, body, hips, spine, head, legs, arms };
}

function talwar(M, len = 0.8) {
  const g = new THREE.Group();
  const bl = m(geo('tblade' + len, () => { const s = new THREE.Shape(); s.moveTo(-0.02, 0); s.quadraticCurveTo(-0.02, len * 0.6, 0.03, len); s.quadraticCurveTo(0.06, len * 0.7, 0.025, 0); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false, curveSegments: 10 }); e.translate(0, 0.06, -0.003); return e; }), M.steel);
  g.add(bl); const gd = m(geo('tguard', () => new THREE.BoxGeometry(0.14, 0.025, 0.03)), M.trim); gd.position.y = 0.05; g.add(gd);
  const gr = m(geo('tgrip', () => new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8)), M.leather); g.add(gr); return g;
}
function spear(M) {
  const g = new THREE.Group(); const sh = m(geo('spearS', () => new THREE.CylinderGeometry(0.018, 0.018, 2.2, 8)), M.wood); sh.position.y = 0.6; g.add(sh);
  const tip = m(geo('spearT', () => new THREE.ConeGeometry(0.045, 0.24, 8)), M.steel); tip.position.y = 1.8; g.add(tip);
  const tas = m(geo('spearF', () => new THREE.SphereGeometry(0.05, 8, 6)), M.cloth); tas.position.y = 1.62; g.add(tas); return g;
}
function dhal(M, r = 0.3) {
  const g = new THREE.Group(); const d = m(geo('dhal' + r, () => new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.3)), M.shieldFace); d.rotation.x = -Math.PI / 2; g.add(d);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; const b = m(geo('boss', () => new THREE.SphereGeometry(0.03, 8, 6)), M.trim); b.position.set(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, -r * 0.3); g.add(b); }
  const rim = m(geo('rim' + r, () => new THREE.TorusGeometry(r * 0.86, 0.018, 6, 24)), M.trim); rim.position.z = -r * 0.1; g.add(rim); return g;
}
function bowE(M) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.55, 0.05), new THREE.Vector3(0, 0, -0.12), new THREE.Vector3(0, 0.55, 0.05)]); return m(geo('bowE', () => new THREE.TubeGeometry(c, 16, 0.015, 6)), M.wood); }
function banner(M) {
  const g = new THREE.Group(); const p = m(geo('bpole', () => new THREE.CylinderGeometry(0.02, 0.02, 2.6, 8)), M.wood); p.position.y = 1.3; g.add(p);
  const f = m(geo('bflag', () => { const x = new THREE.PlaneGeometry(0.8, 0.5, 8, 2); x.translate(0.4, 0, 0); return x; }), M.flag); f.position.y = 2.3; g.add(f); g.userData.flag = f; return g;
}

function buildHorse(M) {
  const g = new THREE.Group();
  const body = m(geo('hbody', () => new THREE.CapsuleGeometry(0.32, 0.9, 6, 14)), M.horse); body.rotation.x = Math.PI / 2; body.position.y = 1.15; g.add(body);
  const neck = m(geo('hneck', () => new THREE.CylinderGeometry(0.14, 0.22, 0.7, 10)), M.horse); neck.position.set(0, 1.55, -0.7); neck.rotation.x = -0.7; g.add(neck);
  const head = m(geo('hhead', () => new THREE.CapsuleGeometry(0.12, 0.35, 4, 10)), M.horse); head.position.set(0, 1.78, -1.0); head.rotation.x = -1.3; g.add(head);
  const mane = m(geo('hmane', () => new THREE.BoxGeometry(0.06, 0.55, 0.12)), M.horseD); mane.position.set(0, 1.7, -0.6); mane.rotation.x = -0.7; g.add(mane);
  const tail = m(geo('htail', () => new THREE.ConeGeometry(0.08, 0.6, 8)), M.horseD); tail.position.set(0, 1.0, 0.75); tail.rotation.x = 0.6; g.add(tail);
  const cloth = m(geo('hcloth', () => new THREE.CylinderGeometry(0.42, 0.46, 0.9, 20, 1, true)), M.cloth); cloth.rotation.x = Math.PI / 2; cloth.position.set(0, 1.2, 0); cloth.scale.set(1, 1, 0.9); g.add(cloth);
  const saddle = m(geo('hsad', () => new THREE.BoxGeometry(0.5, 0.12, 0.55)), M.leather); saddle.position.set(0, 1.5, 0); g.add(saddle);
  const rein = m(geo('hrein', () => new THREE.TorusGeometry(0.5, 0.012, 6, 24, Math.PI)), M.leather); rein.position.set(0, 1.6, -0.55); rein.rotation.set(0.9, Math.PI / 2, 0); g.add(rein);
  for (const sx of [-1, 1]) { const ey = m(geo('heye', () => new THREE.SphereGeometry(0.03, 8, 6)), M.iris); ey.position.set(sx * 0.1, 1.9, -1.02); g.add(ey); const ear = m(geo('hear', () => new THREE.ConeGeometry(0.04, 0.14, 6)), M.horse); ear.position.set(sx * 0.07, 2.0, -0.9); g.add(ear); }
  for (let i = 0; i < 8; i++) { const ts = m(geo('htas', () => new THREE.ConeGeometry(0.025, 0.1, 6)), M.gold); ts.rotation.x = Math.PI; ts.position.set(0.44, 0.85, -0.4 + i * 0.11); g.add(ts); const ts2 = ts.clone(); ts2.position.x = -0.44; g.add(ts2); }
  const legs = [];
  for (const [x, z] of [[-0.2, -0.5], [0.2, -0.5], [-0.2, 0.5], [0.2, 0.5]]) { const h = new THREE.Group(); h.position.set(x, 1.0, z); g.add(h); const l = m(limbGeo(1.0, 0.07, 0.05), M.horse); h.add(l); const hf = m(geo('hoof', () => new THREE.CylinderGeometry(0.06, 0.07, 0.08, 8)), M.horseD); hf.position.y = -1.0; h.add(hf); legs.push(h); }
  return { g, legs, head };
}

function buildElephant(M) {
  const g = new THREE.Group();
  const body = m(geo('ebody', () => new THREE.SphereGeometry(1, 36, 26)), M.grey); body.scale.set(1.15, 1.05, 1.7); body.position.y = 2.2; g.add(body);
  const head = m(geo('ehead', () => new THREE.SphereGeometry(0.75, 30, 22)), M.grey); head.position.set(0, 2.55, -1.75); g.add(head);
  for (const sx of [-1, 1]) { const ear = m(geo('eear', () => new THREE.SphereGeometry(0.6, 14, 10)), M.greyD); ear.scale.set(0.15, 1, 0.9); ear.position.set(sx * 0.75, 2.5, -1.45); g.add(ear); const tk = m(geo('etusk', () => new THREE.ConeGeometry(0.07, 0.8, 10)), M.ivory); tk.position.set(sx * 0.3, 1.9, -2.2); tk.rotation.x = -1.1; g.add(tk); }
  const trunk = new THREE.Group(); trunk.position.set(0, 2.2, -2.2); g.add(trunk);
  const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.6, -0.25), new THREE.Vector3(0, -1.3, -0.2), new THREE.Vector3(0, -1.7, -0.45)]);
  trunk.add(m(geo('etrunk', () => new THREE.TubeGeometry(c, 28, 0.16, 14)), M.grey));
  // decorated cloth, forehead plate and howdah
  const cl = m(geo('ecloth', () => new THREE.CylinderGeometry(1.16, 1.2, 1.5, 24, 1, true, -Math.PI / 2, Math.PI)), M.cloth); cl.rotation.x = Math.PI / 2; cl.rotation.z = Math.PI; cl.position.set(0, 2.35, 0); cl.scale.set(1.02, 1.2, 1); g.add(cl);
  const tr = m(geo('etrim', () => new THREE.BoxGeometry(2.4, 0.08, 1.6)), M.trim); tr.position.set(0, 1.7, 0); g.add(tr);
  for (let i = 0; i < 14; i++) { const x = -1.15 + i * 0.177; const ts = m(geo('etas', () => new THREE.ConeGeometry(0.05, 0.22, 8)), M.gold); ts.rotation.x = Math.PI; ts.position.set(x, 1.55, 0.8); g.add(ts); const t2 = ts.clone(); t2.position.z = -0.8; g.add(t2); }
  for (const sx of [-1, 1]) { const bell = m(geo('ebell', () => new THREE.SphereGeometry(0.1, 12, 10)), M.gold); bell.position.set(sx * 0.35, 1.75, -2.0); g.add(bell); }
  const head2 = m(geo('ehp', () => new THREE.PlaneGeometry(0.7, 1.0)), M.stripe); head2.position.set(0, 2.45, -2.47); head2.rotation.set(0.15, Math.PI, 0); g.add(head2);
  const fp = m(geo('efore', () => new THREE.CircleGeometry(0.42, 24)), M.gold); fp.position.set(0, 2.75, -2.43); fp.rotation.x = 0.25; fp.rotation.y = Math.PI; g.add(fp);
  const how = m(geo('ehow', () => new THREE.BoxGeometry(1.2, 0.5, 1.2)), M.trim); how.position.set(0, 3.45, 0.1); g.add(how);
  const can = m(geo('ecan', () => new THREE.ConeGeometry(0.9, 0.6, 4)), M.cloth); can.position.set(0, 4.55, 0.1); can.rotation.y = Math.PI / 4; g.add(can);
  for (const [x, z] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.6], [0.5, 0.6]]) { const p = m(geo('epole', () => new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6)), M.gold); p.position.set(x, 4.0, z); g.add(p); }
  const legs = [];
  for (const [x, z] of [[-0.55, -0.9], [0.55, -0.9], [-0.55, 0.9], [0.55, 0.9]]) { const h = new THREE.Group(); h.position.set(x, 1.7, z); g.add(h); const l = m(limbGeo(1.7, 0.3, 0.28), M.grey); h.add(l); const ring = m(geo('eank', () => new THREE.TorusGeometry(0.3, 0.04, 8, 20)), M.gold); ring.rotation.x = Math.PI / 2; ring.position.y = -1.45; h.add(ring); for (let k = -1; k <= 1; k++) { const nail = m(geo('enail', () => new THREE.SphereGeometry(0.07, 8, 6)), M.ivory); nail.position.set(k * 0.14, -1.66, -0.26); h.add(nail); } legs.push(h); }
  return { g, legs, trunk };
}

export const TYPES = {
  soldier: { hp: 2, speed: 2.2, reach: 1.45, windup: 0.85, dmg: 7, score: 100, r: 0.38, h: 1.8, high: true },
  spear: { hp: 2, speed: 2.0, reach: 2.2, windup: 1.0, dmg: 8, score: 150, r: 0.38, h: 1.8 },
  shield: { hp: 4, speed: 1.7, reach: 1.45, windup: 0.95, dmg: 7, score: 150, r: 0.42, h: 1.8, high: true, shield: true },
  archer: { hp: 1.5, speed: 2.4, reach: 0, windup: 0, dmg: 6, score: 150, r: 0.38, h: 1.8, ranged: true },
  rider: { hp: 3, speed: 8.5, reach: 1.6, windup: 0, dmg: 9, score: 250, r: 0.7, h: 2.6, high: true },
  elephant: { hp: 12, speed: 1.15, reach: 3.3, windup: 1.35, dmg: 16, score: 600, r: 1.5, h: 4.5, low: true },
  boss: { hp: 30, speed: 1.6, reach: 1.9, windup: 1.1, dmg: 14, score: 3000, r: 0.55, h: 2.4, high: true },
};

export function createEnemy(type, kingdom, boss) {
  const M = kingdomMats(kingdom); const T = TYPES[type];
  const e = { type, T, kingdom, hp: T.hp, maxHp: T.hp, state: 'walk', t: 0, atkT: 0, stun: 0, hitT: 0, vel: new THREE.Vector3(), spin: 0, lastSwing: -1, cd: 1 + Math.random() * 2, phase: Math.random() * 6, dead: false, removeT: 0 };
  const root = new THREE.Group(); e.root = root; e.parts = {};
  if (type === 'elephant') {
    const el = buildElephant(M); root.add(el.g); e.parts = el;
    const rider = buildHuman(M, { scale: 0.8 }); rider.root.position.set(0, 2.9, 0.1); root.add(rider.root); e.rider = rider;
    rider.legs.forEach((l) => { l.h.rotation.x = -1.4; l.kn.rotation.x = 1.4; });
    const sp = spear(M); rider.arms[1].hand.add(sp); sp.rotation.x = -0.6;
  } else if (type === 'rider') {
    const hr = buildHorse(M); hr.g.traverse((o) => { if (o.isMesh && o.material === M.horse) o.material = M.horse; }); root.add(hr.g); e.parts.horse = hr;
    const rider = buildHuman(M, { helmet: kingdom.helmet }); rider.root.position.set(0, 0.55, 0.0); root.add(rider.root); e.rider = rider; e.human = rider;
    rider.legs.forEach((l, i) => { l.h.rotation.set(-1.3, 0, (i ? -1 : 1) * 0.5); l.kn.rotation.x = 1.5; });
    const sw = talwar(M, 0.95); rider.arms[1].hand.add(sw); e.weapon = sw;
  } else {
    const h = buildHuman(M, { helmet: kingdom.helmet || type === 'shield', armour: type === 'boss' || kingdom.armour, crown: type === 'boss', cape: type === 'boss', scale: type === 'boss' ? 1.32 : 1 });
    root.add(h.root); e.human = h;
    if (type === 'spear') { const s = spear(M); h.arms[1].hand.add(s); s.position.y = -0.1; e.weapon = s; }
    else if (type === 'archer') { const b = bowE(M); h.arms[0].hand.add(b); e.weapon = b; const q = m(geo('quiver', () => new THREE.CylinderGeometry(0.07, 0.06, 0.55, 8)), M.leather); q.position.set(0.1, 0.35, 0.18); q.rotation.z = 0.4; h.spine.add(q); }
    else { const s = talwar(M, type === 'boss' ? 1.1 : 0.8); h.arms[1].hand.add(s); e.weapon = s; }
    if (type === 'shield' || type === 'boss') { const d = dhal(M, type === 'boss' ? 0.38 : 0.32); d.position.set(0, -0.05, -0.08); h.arms[0].hand.add(d); e.dhal = d; }
    if (type === 'boss') { const b = banner(M); b.position.set(0.35, 0, 0.35); root.add(b); e.banner = b; }
  }
  e.mats = [];
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  e.boss = boss || null;
  if (boss) { e.hp = e.maxHp = boss.hp; }
  return e;
}

// flash red when hit: swap emissive on shared materials is not possible, so tint the whole enemy
export function setFlash(e, amount) {
  if (e._flash === amount) return; e._flash = amount;
  e.root.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.userData.baseMat) o.userData.baseMat = o.material;
    if (amount > 0) {
      if (!o.userData.flashMat) { o.userData.flashMat = o.userData.baseMat.clone(); }
      o.userData.flashMat.emissive.setRGB(amount, amount * 0.85, amount * 0.6); o.material = o.userData.flashMat;
    } else o.material = o.userData.baseMat;
  });
}

// animate limbs for the current state
export function animateEnemy(e, dt, t) {
  e.phase += dt * (e.type === 'rider' ? 11 : e.type === 'elephant' ? 3.2 : 7) * (e.moving ? 1 : 0.15);
  const s = Math.sin(e.phase), c = Math.cos(e.phase);
  if (e.human) {
    const h = e.human; const mv = e.moving ? 1 : 0.1;
    if (e.type !== 'rider') {
      h.legs[0].h.rotation.x = s * 0.7 * mv; h.legs[1].h.rotation.x = -s * 0.7 * mv;
      h.legs[0].kn.rotation.x = Math.max(0, -c) * 0.9 * mv; h.legs[1].kn.rotation.x = Math.max(0, c) * 0.9 * mv;
      h.hips.position.y = 0.95 - Math.abs(c) * 0.04 * mv;
    }
    const A = h.arms;
    A[0].sh.rotation.set(-s * 0.4 * mv - 0.3, 0, -0.15); A[0].el.rotation.x = -0.6;
    let swing = 0;
    if (e.state === 'windup') swing = -Math.min(1, e.atkT / e.T.windup) * 2.3;
    else if (e.state === 'strike') swing = -2.3 + Math.min(1, e.atkT / 0.18) * 3.2;
    else if (e.state === 'recover') swing = 0.9 - Math.min(1, e.atkT / 0.5) * 0.9;
    if (e.type === 'spear') { A[1].sh.rotation.set(-1.2 + (e.state === 'strike' ? -0.3 : 0), 0, 0.1); A[1].el.rotation.x = -0.3; if (e.weapon) { e.weapon.rotation.x = -1.6 + (e.state === 'windup' ? 0.15 : 0); e.weapon.position.z = e.state === 'strike' ? -0.5 * Math.min(1, e.atkT / 0.15) : (e.state === 'windup' ? 0.25 : 0); } }
    else if (e.type === 'archer') { const drawing = e.state === 'aim'; A[0].sh.rotation.set(drawing ? -1.55 : -0.5, 0, drawing ? 0.15 : -0.1); A[0].el.rotation.x = drawing ? 0 : -0.5; A[1].sh.rotation.set(drawing ? -1.5 : s * 0.4 * mv, 0, drawing ? -0.6 : 0.15); A[1].el.rotation.x = drawing ? -1.6 : -0.3; if (e.weapon) e.weapon.rotation.set(0, 0, drawing ? 0 : 0.3); }
    else { A[1].sh.rotation.set(-0.4 + swing + (e.moving ? s * 0.3 : 0), 0, 0.15); A[1].el.rotation.x = -0.5; if (e.weapon) e.weapon.rotation.x = -0.5; }
    if (e.dhal) { A[0].sh.rotation.set(-1.1, 0, 0.35); A[0].el.rotation.x = -0.9; }
    if (e.stun > 0) { h.head.rotation.z = Math.sin(t * 9) * 0.25; } else h.head.rotation.z = 0;
  }
  if (e.parts.horse) { const L = e.parts.horse.legs; L[0].rotation.x = s * 0.8; L[1].rotation.x = -s * 0.8; L[2].rotation.x = -c * 0.8; L[3].rotation.x = c * 0.8; e.root.children[0].position.y = Math.abs(s) * 0.1; }
  if (e.type === 'elephant') {
    const L = e.parts.legs; L[0].rotation.x = s * 0.35; L[3].rotation.x = s * 0.35; L[1].rotation.x = -s * 0.35; L[2].rotation.x = -s * 0.35;
    const tr = e.parts.trunk; tr.rotation.x = e.state === 'windup' ? -0.9 * Math.min(1, e.atkT / e.T.windup) : e.state === 'strike' ? 0.6 : Math.sin(t * 1.5 + e.phase) * 0.15;
    tr.rotation.z = e.state === 'strike' ? Math.sin(e.atkT * 20) * 0.5 : 0;
  }
  if (e.banner) { const f = e.banner.userData.flag; f.rotation.y = Math.sin(t * 3) * 0.25; }
}
