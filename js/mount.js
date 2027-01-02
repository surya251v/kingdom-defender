// The royal dinosaur: a reward mount the king rides after a kill streak.
import * as THREE from 'three';
import { brocade } from './textures.js';

const hasDOM = typeof document !== 'undefined';
function scales() {
  if (!hasDOM) return null;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#2f7a4a'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 16) for (let x = (y / 16) % 2 * 8; x < 512; x += 16) { const gr = g.createRadialGradient(x, y - 2, 1, x, y, 10); gr.addColorStop(0, '#5fbf7a'); gr.addColorStop(1, '#1f5a35'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 8.5, 0, 7); g.fill(); }
  for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(230,180,60,0.35)'; g.fillRect(0, i * 36 + 10, 512, 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 8; return t;
}

export class Dino {
  constructor() {
    const skin = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: scales(), roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color(0x9fffbf) });
    if (!skin.map) skin.color.set(0x2f7a4a);
    const belly = new THREE.MeshStandardMaterial({ color: 0xd9c98a, roughness: 0.7 });
    const gold = new THREE.MeshPhysicalMaterial({ color: 0xe0ab3c, metalness: 0.95, roughness: 0.25, clearcoat: 0.6 });
    const cloth = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: brocade(0x8e0f1a, 0xe0ab3c, 'dino'), sheen: 1, sheenColor: new THREE.Color(0xff9090), side: THREE.DoubleSide });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.4 });
    const claw = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.35 });
    const m = (g, mt) => { const x = new THREE.Mesh(g, mt); x.castShadow = true; return x; };
    const root = this.root = new THREE.Group(); root.name = 'dino';
    const body = this.body = new THREE.Group(); body.position.y = 1.55; root.add(body);
    const torso = m(new THREE.SphereGeometry(0.7, 28, 20), skin); torso.scale.set(0.85, 0.8, 1.35); body.add(torso);
    const bel = m(new THREE.SphereGeometry(0.62, 24, 16), belly); bel.scale.set(0.75, 0.7, 1.2); bel.position.set(0, -0.12, -0.05); body.add(bel);
    // neck and head facing -Z
    const neck = this.neck = new THREE.Group(); neck.position.set(0, 0.35, -0.75); body.add(neck);
    const nk = m(new THREE.CylinderGeometry(0.24, 0.38, 1.0, 18), skin); nk.rotation.x = -1.05; nk.position.set(0, 0.22, -0.28); neck.add(nk);
    const head = this.head = new THREE.Group(); head.position.set(0, 0.55, -0.75); neck.add(head);
    const skull = m(new THREE.SphereGeometry(0.34, 24, 18), skin); skull.scale.set(0.9, 0.85, 1.35); head.add(skull);
    const snout = m(new THREE.SphereGeometry(0.26, 20, 14), skin); snout.scale.set(0.85, 0.6, 1.2); snout.position.set(0, -0.05, -0.38); head.add(snout);
    const jaw = this.jaw = new THREE.Group(); jaw.position.set(0, -0.12, -0.05); head.add(jaw);
    const jm = m(new THREE.SphereGeometry(0.24, 18, 12), belly); jm.scale.set(0.85, 0.35, 1.5); jm.position.set(0, -0.05, -0.3); jaw.add(jm);
    for (let i = 0; i < 7; i++) { const a = -0.6 + i * 0.2; const tt = m(new THREE.ConeGeometry(0.022, 0.07, 6), claw); tt.rotation.x = Math.PI; tt.position.set(Math.sin(a) * 0.17, -0.1, -0.45 - Math.cos(a) * 0.12 + 0.1); head.add(tt); }
    for (const sx of [-1, 1]) {
      const eye = m(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0xffcc33, emissive: 0x553300, roughness: 0.1, clearcoat: 1 })); eye.position.set(sx * 0.22, 0.1, -0.12); head.add(eye);
      const pu = m(new THREE.SphereGeometry(0.03, 10, 8), dark); pu.position.set(sx * 0.265, 0.1, -0.14); pu.scale.set(0.5, 1, 1); head.add(pu);
      const horn = m(new THREE.ConeGeometry(0.05, 0.22, 10), gold); horn.position.set(sx * 0.14, 0.3, 0.05); horn.rotation.set(-0.6, 0, sx * 0.4); head.add(horn);
    }
    // golden crown plate and bridle
    const plate = m(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 20), gold); plate.position.set(0, 0.28, -0.08); plate.rotation.x = -0.25; head.add(plate);
    const bridle = m(new THREE.TorusGeometry(0.28, 0.018, 8, 28), gold); bridle.rotation.y = Math.PI / 2; bridle.position.set(0, -0.02, -0.3); head.add(bridle);
    // back plates
    for (let i = 0; i < 9; i++) { const p = m(new THREE.ConeGeometry(0.09 - i * 0.004, 0.3 - i * 0.015, 4), gold); p.position.set(0, 0.55 - Math.abs(i - 2) * 0.03, -0.55 + i * 0.22); p.scale.z = 0.35; body.add(p); }
    // tail made of segments so it can sway
    this.tail = []; let parent = body; let z = 0.85;
    for (let i = 0; i < 8; i++) { const seg = new THREE.Group(); seg.position.set(0, i === 0 ? 0.05 : 0.02, i === 0 ? z : 0.36); parent.add(seg); const r = Math.max(0.05, 0.36 - i * 0.045); const mm = m(new THREE.SphereGeometry(r, 16, 12), skin); mm.scale.set(1, 0.85, 1.9); mm.position.z = 0.18; seg.add(mm); this.tail.push(seg); parent = seg; z = 0; }
    // legs
    this.legs = [];
    for (const sx of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(sx * 0.45, -0.1, 0.25); body.add(hip);
      const thigh = m(new THREE.SphereGeometry(0.33, 18, 14), skin); thigh.scale.set(0.8, 1.2, 1); thigh.position.y = -0.25; hip.add(thigh);
      const knee = new THREE.Group(); knee.position.set(0, -0.55, 0.05); hip.add(knee);
      const shin = m(new THREE.CylinderGeometry(0.11, 0.15, 0.65, 14), skin); shin.position.set(0, -0.3, 0.08); shin.rotation.x = 0.25; knee.add(shin);
      const foot = m(new THREE.BoxGeometry(0.28, 0.1, 0.42), skin); foot.position.set(0, -0.62, -0.05); knee.add(foot);
      for (let k = -1; k <= 1; k++) { const c = m(new THREE.ConeGeometry(0.035, 0.12, 6), claw); c.rotation.x = -Math.PI / 2; c.position.set(k * 0.08, -0.62, -0.3); knee.add(c); }
      this.legs.push({ hip, knee });
      // small arms
      const arm = m(new THREE.CylinderGeometry(0.05, 0.07, 0.35, 10), skin); arm.position.set(sx * 0.35, -0.05, -0.7); arm.rotation.x = 0.9; body.add(arm);
    }
    // saddle with a royal cloth
    const saddle = m(new THREE.CylinderGeometry(0.42, 0.45, 0.12, 24), gold); saddle.position.set(0, 0.55, -0.05); body.add(saddle);
    const cl = m(new THREE.CylinderGeometry(0.62, 0.66, 0.42, 28, 1, true, -Math.PI / 2, Math.PI), cloth); cl.rotation.y = Math.PI / 2; cl.position.set(0, 0.42, -0.05); cl.scale.set(1.1, 1, 1.0); body.add(cl);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const ts = m(new THREE.ConeGeometry(0.03, 0.14, 6), gold); ts.rotation.x = Math.PI; ts.position.set(Math.cos(a) * 0.68, 0.18, -0.05 + Math.sin(a) * 0.7); if (Math.abs(Math.cos(a)) > 0.4) body.add(ts); }
    this.phase = 0; this.roarT = 0; this.seatY = 1.55 + 0.6;
    root.scale.setScalar(1.15);
  }

  update(dt, speed, t, roar) {
    this.phase += dt * (2 + speed * 2.2);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), mv = Math.min(1, speed / 3 + 0.15);
    this.legs[0].hip.rotation.x = s * 0.6 * mv; this.legs[1].hip.rotation.x = -s * 0.6 * mv;
    this.legs[0].knee.rotation.x = Math.max(0, c) * 0.7 * mv; this.legs[1].knee.rotation.x = Math.max(0, -c) * 0.7 * mv;
    this.body.position.y = 1.55 + Math.abs(c) * 0.08 * mv;
    this.body.rotation.z = s * 0.03 * mv;
    this.tail.forEach((seg, i) => { seg.rotation.y = Math.sin(t * 2.2 - i * 0.6) * 0.12 * (1 + mv); seg.rotation.x = 0.08; });
    this.roarT = Math.max(0, this.roarT - dt); if (roar) this.roarT = 1;
    this.jaw.rotation.x = this.roarT > 0 ? 0.55 : 0.05 + Math.max(0, Math.sin(t * 1.3)) * 0.08;
    this.neck.rotation.x = this.roarT > 0 ? -0.25 : Math.sin(this.phase * 2) * 0.05;
  }
}
