// The battlefield: sky, sun, plains, hills, the king's fort behind him and the enemy camps ahead.
import * as THREE from '../lib/three.module.js';

const hasDOM = typeof document !== 'undefined';
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });

function groundTexture(size = 1024) {
  if (!hasDOM) return null;
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  g.fillStyle = '#a98b5c'; g.fillRect(0, 0, size, size);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { // soil speckles and grass tufts
    const x = rnd() * size, y = rnd() * size, r = 2 + rnd() * 18;
    const grass = rnd() < 0.45;
    g.fillStyle = grass ? `rgba(${90 + rnd() * 40 | 0},${110 + rnd() * 40 | 0},${50 + rnd() * 20 | 0},${0.18 + rnd() * 0.3})` : `rgba(${120 + rnd() * 60 | 0},${95 + rnd() * 40 | 0},${60 + rnd() * 30 | 0},${0.15 + rnd() * 0.25})`;
    g.beginPath(); g.ellipse(x, y, r, r * (0.5 + rnd() * 0.6), rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 900; i++) { const x = rnd() * size, y = rnd() * size; g.strokeStyle = `rgba(60,85,30,${0.3 + rnd() * 0.4})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y - 4 - rnd() * 8); g.stroke(); }
  for (let i = 0; i < 160; i++) { const x = rnd() * size, y = rnd() * size; g.fillStyle = `rgba(200,190,170,${0.5})`; g.beginPath(); g.arc(x, y, 1 + rnd() * 2.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function dustTexture() {
  if (!hasDOM) return null;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(255,245,225,0.9)'); gr.addColorStop(0.5, 'rgba(230,210,170,0.45)'); gr.addColorStop(1, 'rgba(210,190,150,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,200,80,0)') {
  if (!hasDOM) return null;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function sky() {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3f6fb5) }, mid: { value: new THREE.Color(0xf2b36b) }, low: { value: new THREE.Color(0xf7d9a6) }, sun: { value: new THREE.Vector3(-0.75, 0.2, -0.62).normalize() }, tint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sun; uniform vec3 tint; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = mix(mid, top, smoothstep(0.02, 0.55, h)); c = mix(low, c, smoothstep(-0.05, 0.08, h));
        float s = max(dot(normalize(vP), sun), 0.0); c += vec3(1.0,0.75,0.4)*pow(s, 400.0)*2.2 + vec3(1.0,0.6,0.3)*pow(s, 24.0)*0.14;
        gl_FragColor = vec4(c*tint, 1.0); }`,
  });
  const m = new THREE.Mesh(geo, mat); m.name = 'sky'; return m;
}

function fort(mats) {
  const g = new THREE.Group();
  const stone = mats.stone, stoneD = mats.stoneD, dome = mats.dome, flag = mats.flag;
  const wallLen = 46;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(wallLen, 6, 2.2), stone); wall.position.set(0, 3, 0); wall.receiveShadow = wall.castShadow = true; g.add(wall);
  for (let x = -wallLen / 2 + 0.8; x < wallLen / 2; x += 1.6) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 2.3), stoneD); c.position.set(x, 6.4, 0); c.castShadow = true; g.add(c); }
  const gate = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 0.3), mats.wood); gate.position.set(0, 2.5, -1.2); g.add(gate);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.35, 8, 20, Math.PI), stoneD); arch.position.set(0, 5, -1.25); g.add(arch);
  for (const x of [-wallLen / 2, -6, 6, wallLen / 2]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 10, 16), stone); t.position.set(x, 5, 0); t.castShadow = t.receiveShadow = true; g.add(t);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.2, 0.6, 16), stoneD); ring.position.set(x, 10.2, 0); g.add(ring);
    // chhatri pavilion with a dome
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8), stone); p.position.set(x + Math.cos(a) * 1.5, 11.3, Math.sin(a) * 1.5); g.add(p); }
    const d = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), dome); d.position.set(x, 12.1, 0); d.castShadow = true; g.add(d);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.2, 8), mats.gold); fin.position.set(x, 14.5, 0); g.add(fin);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3, 6), mats.wood); pole.position.set(x, 15.5, 0); g.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.0, 10, 2), flag); fl.geometry.translate(0.9, 0, 0); fl.position.set(x, 16.5, 0); fl.userData.flag = true; g.add(fl);
  }
  return g;
}

export function buildWorld(scene, quality) {
  const W = { flags: [], dust: null };
  scene.background = new THREE.Color(0xf2c48c);
  scene.fog = new THREE.Fog(0xe9c79a, 30, 170);
  const skyM = sky(); scene.add(skyM); W.sky = skyM;
  const hemi = new THREE.HemisphereLight(0xffe9c8, 0x6b5436, 1.25); scene.add(hemi); W.hemi = hemi;
  const sun = new THREE.DirectionalLight(0xffd6a0, 2.6); sun.position.set(-40, 42, 22); sun.castShadow = true;
  const sm = quality === 'high' ? 2048 : 1024; sun.shadow.mapSize.set(sm, sm);
  const sc = sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 5; sc.far = 140; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target); W.sun = sun;
  const fill = new THREE.DirectionalLight(0x9ab8ff, 0.45); fill.position.set(20, 15, 30); scene.add(fill);

  const mats = {
    stone: std(0xd9b98b), stoneD: std(0xbf9a6a), dome: std(0xf3ede0, { roughness: 0.5 }), wood: std(0x6b4423), gold: std(0xd9a53a, { metalness: 0.8, roughness: 0.3 }),
    flag: std(0xf08a24, { side: THREE.DoubleSide, roughness: 0.7 }), rock: std(0x8c7a64, { flatShading: true }), hill: std(0x9a8a66, { flatShading: true }), hill2: std(0x7f8a62, { flatShading: true }),
    leaf: std(0x4f6b2f, { flatShading: true }), leaf2: std(0x6a7f34, { flatShading: true }), trunk: std(0x5b3b22),
    tent: std(0x7a2d2d, { side: THREE.DoubleSide }),
  };
  const tex = groundTexture(quality === 'low' ? 512 : 1024);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.95 }));
  if (!tex) ground.material.color.set(0xa98b5c);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground); W.ground = ground;

  // the king's fort behind him
  const f = fort(mats); f.position.set(0, 0, 14); scene.add(f); W.fort = f;
  f.traverse((o) => { if (o.userData.flag) W.flags.push(o); });

  // hills and mountains all around
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * Math.PI * 2 + rnd() * 0.1; const d = 120 + rnd() * 60; const h = 14 + rnd() * 30;
    const m = new THREE.Mesh(new THREE.ConeGeometry(18 + rnd() * 22, h, 7), rnd() < 0.5 ? mats.hill : mats.hill2); m.position.set(Math.sin(a) * d, h / 2 - 1, Math.cos(a) * d); m.rotation.y = rnd() * 3; scene.add(m);
  }
  // trees and rocks, kept off the central battlefield
  const treeGeo = new THREE.ConeGeometry(1.6, 4.5, 7), crownGeo = new THREE.SphereGeometry(2.0, 8, 6), trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 2.2, 6);
  const n = quality === 'low' ? 40 : 90;
  const cones = new THREE.InstancedMesh(treeGeo, mats.leaf, n), balls = new THREE.InstancedMesh(crownGeo, mats.leaf2, n), trunks = new THREE.InstancedMesh(trunkGeo, mats.trunk, n * 2);
  const dm = new THREE.Object3D(); let ti = 0;
  for (let i = 0; i < n; i++) {
    let x, z; do { x = (rnd() - 0.5) * 180; z = -rnd() * 110 + 20; } while (Math.abs(x) < 24 && z > -70 && z < 10);
    const s = 0.7 + rnd() * 0.8;
    dm.position.set(x, 2.2 * s + 1.1 * s, z); dm.scale.setScalar(s); dm.rotation.y = rnd() * 3; dm.updateMatrix(); cones.setMatrixAt(i, dm.matrix);
    dm.position.set(x + 3, 3.2 * s, z + 2); dm.updateMatrix(); balls.setMatrixAt(i, dm.matrix);
    dm.position.set(x, 1.1 * s, z); dm.updateMatrix(); trunks.setMatrixAt(ti++, dm.matrix);
    dm.position.set(x + 3, 1.1 * s, z + 2); dm.updateMatrix(); trunks.setMatrixAt(ti++, dm.matrix);
  }
  for (const im of [cones, balls, trunks]) { im.castShadow = true; im.receiveShadow = true; scene.add(im); }
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 40; i++) { const r = new THREE.Mesh(rockGeo, mats.rock); const x = (rnd() - 0.5) * 90, z = -rnd() * 90 + 8; if (Math.abs(x) < 6 && z > -30) continue; r.position.set(x, 0.2, z); r.scale.set(0.5 + rnd() * 1.4, 0.3 + rnd() * 0.8, 0.5 + rnd()); r.rotation.set(rnd(), rnd() * 3, rnd()); r.castShadow = r.receiveShadow = true; scene.add(r); }
  // enemy camp tents and banners on the far side
  const tentGeo = new THREE.ConeGeometry(3, 4, 6);
  for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(tentGeo, mats.tent); t.position.set(-40 + i * 7 + rnd() * 3, 2, -95 - rnd() * 12); t.castShadow = true; scene.add(t); }
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7, 6), mats.wood); const x = -30 + i * 9; p.position.set(x, 3.5, -82); scene.add(p);
    const fm = std(0x3a3a44, { side: THREE.DoubleSide }); const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4, 10, 2), fm); fl.geometry.translate(1.2, 0, 0); fl.position.set(x, 6.3, -82); fl.userData.flag = true; scene.add(fl); W.flags.push(fl); W.campFlags = W.campFlags || []; W.campFlags.push(fm);
  }
  // drifting dust in the air
  const dustN = quality === 'low' ? 120 : 320; const dg = new THREE.BufferGeometry(); const dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = (rnd() - 0.5) * 60; dp[i * 3 + 1] = rnd() * 8; dp[i * 3 + 2] = -rnd() * 60 + 10; }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dmat = new THREE.PointsMaterial({ size: 0.12, color: 0xfff1d6, transparent: true, opacity: 0.55, depthWrite: false, map: dustTexture() });
  W.dust = new THREE.Points(dg, dmat); scene.add(W.dust);
  W.setKingdom = (k) => { if (W.campFlags) W.campFlags.forEach((m) => m.color.set(k.color)); };
  W.update = (dt, t, focus) => {
    for (const fl of W.flags) { const p = fl.geometry.attributes.position; if (!fl.userData.base) fl.userData.base = p.array.slice(); const b = fl.userData.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.array[i * 3 + 2] = Math.sin(t * 4 + x * 2.5 + fl.position.x) * 0.18 * x; } p.needsUpdate = true; }
    const p = W.dust.geometry.attributes.position; for (let i = 0; i < p.count; i++) { p.array[i * 3] += dt * 0.6; if (p.array[i * 3] > 30) p.array[i * 3] -= 60; }
    p.needsUpdate = true;
    if (focus) { sun.position.set(focus.x - 40, 42, focus.z + 22); sun.target.position.set(focus.x, 0, focus.z); W.dust.position.set(focus.x, 0, focus.z); }
  };
  return W;
}
