// The 3D world: a sandstone rampart bridge over a lake at golden hour, with chhatri pavilions, arches,
// garlands and lamps; the obstacles, coins and little effects. Built from a few joined meshes so it stays fast.
import * as THREE from 'three';
import { LANE_W, TILE } from './game.js';
import { put, merge, box, cyl, dome } from './geo.js';
import * as T from './textures.js';

export const SEG = 24;            // scenery repeats every 24 m
const HALF = 3.8;                 // half width of the walkway
const WATER_Y = -16;

export class World {
  constructor(scene, q) {
    this.scene = scene; this.q = q; // q: quality settings { shadows, detail }
    this.root = new THREE.Group(); scene.add(this.root);
    this.mats(); this.sky(); this.lake(); this.far(); this.track(); this.segments(); this.obstaclePools(); this.coinsMesh(); this.fx();
  }

  // ------------------------------------------------------------ materials
  mats() {
    const st = T.sandstone('a'); const red = T.sandstone('r', [184, 104, 80]); const fl = T.floorTiles();
    fl.map.repeat.set(HALF * 2 / LANE_W, 1); fl.map.offset.set(-(HALF - 1.5 * LANE_W) / LANE_W, 0); fl.bump.repeat.copy(fl.map.repeat); fl.bump.offset.copy(fl.map.offset);
    this.m = {
      stone: new THREE.MeshStandardMaterial({ map: st.map, bumpMap: st.bump, bumpScale: 1.2, roughness: 0.88, metalness: 0 }),
      red: new THREE.MeshStandardMaterial({ map: red.map, bumpMap: red.bump, bumpScale: 1, roughness: 0.85 }),
      floor: new THREE.MeshStandardMaterial({ map: fl.map, bumpMap: fl.bump, bumpScale: 1.5, roughness: 0.72 }),
      marble: new THREE.MeshStandardMaterial({ map: T.marble(), roughness: 0.32, metalness: 0 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xe0ac45, roughness: 0.26, metalness: 1 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x8e2a1c, roughness: 0.45, metalness: 0.05 }),
      cloth: new THREE.MeshStandardMaterial({ map: T.cloth(), roughness: 0.8, side: THREE.DoubleSide }),
      clothG: new THREE.MeshStandardMaterial({ map: T.cloth('#1f8a78', '#e0b040', 'teal'), roughness: 0.8, side: THREE.DoubleSide }),
      marigold: new THREE.MeshStandardMaterial({ color: 0xff8c10, emissive: 0x7a2a00, emissiveIntensity: 0.5, roughness: 0.7 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x3f7a35, roughness: 0.8 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa040, emissiveIntensity: 2.2 }),
      coin: new THREE.MeshStandardMaterial({ color: 0xffcf4a, roughness: 0.22, metalness: 1, emissive: 0x6a4300, emissiveIntensity: 0.55 }),
      gem: new THREE.MeshStandardMaterial({ color: 0x1fe08c, roughness: 0.08, metalness: 0.2, emissive: 0x0a6a40, emissiveIntensity: 0.9 }),
      hill: new THREE.MeshStandardMaterial({ color: 0x8a6a78, roughness: 1, flatShading: true }),
      hill2: new THREE.MeshStandardMaterial({ color: 0x6f7a5e, roughness: 1, flatShading: true }),
      palace: new THREE.MeshStandardMaterial({ color: 0xf3d9b8, roughness: 0.7 }),
    };
  }

  // ------------------------------------------------------------ sky, sun and reflections
  sky() {
    this.skyTop = new THREE.Color(0x3b5d9c); this.skyMid = new THREE.Color(0xf6b27a); this.skyLow = new THREE.Color(0xffe2b0);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: this.skyTop }, mid: { value: this.skyMid }, low: { value: this.skyLow }, sun: { value: new THREE.Vector3(0.25, 0.09, -1).normalize() } },
      vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 top, mid, low, sun; varying vec3 vd;
        void main(){ float h = vd.y; vec3 c = mix(low, mid, smoothstep(-0.02, 0.12, h)); c = mix(c, top, smoothstep(0.1, 0.65, h));
          float s = max(dot(vd, sun), 0.0); c += vec3(1.0,0.75,0.45) * pow(s, 8.0) * 0.55 + vec3(1.0,0.93,0.8) * smoothstep(0.9993, 0.99965, s) * 2.5;
          c += vec3(1.0,0.6,0.4) * pow(1.0 - abs(h), 14.0) * 0.18; gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat); this.skyMesh.frustumCulled = false; this.skyMesh.renderOrder = -1; this.scene.add(this.skyMesh);
    // a soft sun glow sprite
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow('255,210,150'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.85 }));
    this.sunSprite.scale.setScalar(160); this.scene.add(this.sunSprite);
    this.scene.fog = new THREE.Fog(0xf3c293, 90, 560);
  }

  // reflections for gold, marble and the lake, made once from the sky
  makeEnv(renderer) {
    const pm = new THREE.PMREMGenerator(renderer); const s = new THREE.Scene();
    const m = this.skyMesh.clone(); m.material = this.skyMesh.material.clone(); m.material.uniforms = THREE.UniformsUtils.clone(this.skyMesh.material.uniforms); s.add(m);
    const rt = pm.fromScene(s, 0.02); this.scene.environment = rt.texture; this.scene.environmentIntensity = 0.75; pm.dispose();
  }

  lake() {
    const n = T.waterNormal();
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ color: 0x17546e, roughness: 0.14, metalness: 0.1, envMapIntensity: 0.55, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35) }));
    this.water.rotation.x = -Math.PI / 2; this.water.position.y = WATER_Y; this.scene.add(this.water);
    // lotus pads and flowers drift past on the water
    const pad = new THREE.CircleGeometry(1.2, 10); const pads = [];
    for (let i = 0; i < 110; i++) { const side = i % 2 ? 1 : -1; pads.push(put(pad, [side * (10 + (i * 37) % 44), 0, -((i * 53) % 960)], [-Math.PI / 2, 0, i])); }
    this.pads = new THREE.Mesh(merge(pads), new THREE.MeshStandardMaterial({ color: 0x4f8a3a, roughness: 0.8 })); this.pads.position.y = WATER_Y + 0.03; this.scene.add(this.pads);
  }

  // hills, a far palace and islands on the horizon (they travel with the camera)
  far() {
    const g = this.farGroup = new THREE.Group(); this.scene.add(g);
    const hills = [], hills2 = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; const r = 520 + (i * 71) % 90; const h = 50 + (i * 37) % 70; hills.push(put(new THREE.ConeGeometry(70 + (i * 13) % 50, h, 7), [Math.sin(a) * r, WATER_Y + h / 2 - 4, Math.cos(a) * r], [0, i, 0])); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.3; const r = 360 + (i * 53) % 60; const h = 22 + (i * 29) % 26; hills2.push(put(new THREE.ConeGeometry(45, h, 6), [Math.sin(a) * r, WATER_Y + h / 2 - 3, Math.cos(a) * r], [0, i * 2, 0])); }
    g.add(new THREE.Mesh(merge(hills), this.m.hill), new THREE.Mesh(merge(hills2), this.m.hill2));
    // a white palace on the far shore, ahead and to the left
    const p = []; const P = (geo, pos, rot, s) => p.push(put(geo, pos, rot, s));
    const bx = -140, bz = -420, by = WATER_Y;
    P(new THREE.BoxGeometry(90, 18, 20), [bx, by + 9, bz]); P(new THREE.BoxGeometry(40, 14, 18), [bx, by + 25, bz]);
    for (const dx of [-42, -14, 14, 42]) { P(cyl(4, 4, 30, 10), [bx + dx, by + 15, bz + 8]); P(dome(5, 8, 12), [bx + dx, by + 30, bz + 8]); }
    P(dome(14, 20, 16), [bx, by + 32, bz]); P(cyl(0.6, 0.6, 6, 6), [bx, by + 54, bz]);
    g.add(new THREE.Mesh(merge(p), this.m.palace));
  }

  // ------------------------------------------------------------ the walkway (instanced 4 m tiles)
  track() {
    const N = 90; this.tileN = N;
    this.floorIM = new THREE.InstancedMesh(box(HALF * 2, 0.7, TILE, 1), this.m.floor, N);
    // box() puts uv in metres; the floor texture wants one repeat per tile, so undo that for this mesh
    const uv = this.floorIM.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) / (HALF * 2), uv.getY(i) / TILE); }
    const par = []; // parapet walls with battlements, both sides, one tile long
    for (const s of [-1, 1]) {
      par.push(put(box(0.45, 0.8, TILE, 2), [s * (HALF + 0.22), 0.4, 0]));
      par.push(put(box(0.62, 0.12, TILE, 2), [s * (HALF + 0.22), 0.84, 0]));
      for (let k = 0; k < 2; k++) { par.push(put(box(0.42, 0.42, 0.9, 2), [s * (HALF + 0.22), 1.11, -TILE / 2 + 1 + k * 2])); par.push(put(new THREE.ConeGeometry(0.3, 0.3, 4), [s * (HALF + 0.22), 1.47, -TILE / 2 + 1 + k * 2], [0, Math.PI / 4, 0])); }
      par.push(put(box(0.9, 0.9, TILE, 2), [s * (HALF + 0.35), -0.8, 0]));  // the outer ledge below
    }
    this.parIM = new THREE.InstancedMesh(merge(par), this.m.red, N);
    for (const im of [this.floorIM, this.parIM]) { im.frustumCulled = false; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(im); }
    this.floorIM.position.y = -0.35;
    // broken stones at gap edges
    const rub = []; for (let i = 0; i < 7; i++) rub.push(put(new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.1, 0), [-3.3 + i * 1.1, 0.05, (i % 2) * 0.4], [i, i * 2, 0]));
    this.rubbleGeo = merge(rub); this.rubble = [];
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(this.rubbleGeo, this.m.stone); m.visible = false; this.root.add(m); this.rubble.push(m); }
  }

  // ------------------------------------------------------------ scenery that repeats every segment
  segments() {
    const m = this.m; const V = []; // variants: list of { mat: geometry }
    const make = (fn) => { const parts = {}; const add = (mat, g) => (parts[mat] = parts[mat] || []).push(g); fn(add); const out = {}; for (const k in parts) out[k] = merge(parts[k]); return out; };
    const pillarsBelow = (add) => { // the bridge stands on tall arched piers in the lake
      for (const z of [-6, -18]) {
        add('stone', put(box(8.4, 15.5, 3, 3), [0, WATER_Y / 2 - 0.6, z]));
        add('red', put(box(9.2, 0.8, 3.4, 2), [0, -1.1, z])); add('red', put(box(9, 0.6, 3.6, 2), [0, WATER_Y + 0.3, z]));
      }
      add('stone', put(box(8.6, 1.2, SEG, 3), [0, -1.5, -SEG / 2])); // arch spandrel under the walkway
    };
    const chhatri = (add, x, z, y0, s = 1) => { // a domed pavilion on four pillars
      add('red', put(box(2.6 * s, 0.3, 2.6 * s, 2), [x, y0 + 0.15, z]));
      for (const a of [-1, 1]) for (const b of [-1, 1]) add('red', put(cyl(0.11 * s, 0.13 * s, 2.0 * s, 8, 1), [x + a * 1.0 * s, y0 + 0.3 + 1.0 * s, z + b * 1.0 * s]));
      add('red', put(box(2.8 * s, 0.3, 2.8 * s, 2), [x, y0 + 2.45 * s, z]));
      add('marble', put(dome(1.15 * s, 1.5 * s, 16), [x, y0 + 2.6 * s, z]));
      add('gold', put(cyl(0.03, 0.08, 0.7 * s, 6), [x, y0 + 4.35 * s, z])); add('gold', put(new THREE.SphereGeometry(0.11 * s, 8, 6), [x, y0 + 4.1 * s, z]));
    };
    const tower = (add, side, z) => { // a round bastion rising from the lake with a pavilion on top
      const x = side * (HALF + 2.8);
      add('stone', put(cyl(1.9, 2.3, 19.5, 18, 3), [x, WATER_Y + 9.75 + 0.5, z]));
      add('red', put(cyl(2.15, 2.15, 0.35, 18, 2), [x, 3.2, z]));
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; add('red', put(box(0.5, 0.6, 0.4, 1), [x + Math.cos(a) * 2.0, 3.65, z + Math.sin(a) * 2.0], [0, -a, 0])); }
      chhatri(add, x, z, 3.35, 0.85);
    };
    const lampPost = (add, x, z) => { add('gold', put(cyl(0.05, 0.07, 1.6, 8), [x, 1.9, z])); add('gold', put(cyl(0.2, 0.06, 0.16, 10), [x, 2.75, z])); add('lamp', put(new THREE.SphereGeometry(0.12, 8, 6), [x, 2.88, z])); };
    const garland = (add, x1, x2, z, y, sag, n = 16) => { for (let i = 0; i <= n; i++) { const t = i / n; add('marigold', put(new THREE.IcosahedronGeometry(0.085, 0), [x1 + (x2 - x1) * t, y - Math.sin(t * Math.PI) * sag, z])); } };
    const pennant = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.35), new THREE.Vector2(1.25, 0.05), new THREE.Vector2(0, -0.35)]));
    const flag = (add, x0, z, teal) => { const x = x0 + Math.sign(x0) * 0.75; add('gold', put(cyl(0.035, 0.05, 4.4, 6), [x, 1.4, z])); add('gold', put(new THREE.SphereGeometry(0.08, 8, 6), [x, 3.62, z])); add(teal ? 'clothG' : 'cloth', put(pennant, [x, 3.25, z], [0, x > 0 ? 0 : Math.PI, -0.08], 0.8)); };
    const island = (add, x, z) => { add('stone', put(cyl(6, 7, 3, 14, 3), [x, WATER_Y + 1, z])); add('leaf', put(new THREE.IcosahedronGeometry(2.2, 0), [x - 2.5, WATER_Y + 4.2, z + 1.5], [0, 0, 0], [1, 1.3, 1])); add('leaf', put(new THREE.IcosahedronGeometry(1.6, 0), [x + 2.8, WATER_Y + 3.6, z - 2])); chhatri(add, x, z, WATER_Y + 2.5, 1.3); };
    // 0: towers on both sides with garlands between the lamps
    V.push(make((add) => { pillarsBelow(add); tower(add, -1, -4); tower(add, 1, -4); for (const s of [-1, 1]) { lampPost(add, s * (HALF + 0.27), -14); lampPost(add, s * (HALF + 0.27), -22); } garland(add, -HALF - 0.27, HALF + 0.27, -14, 2.85, 0.45, 26); garland(add, -HALF - 0.27, HALF + 0.27, -22, 2.85, 0.45, 26); island(add, -46, -12); }));
    // 1: a grand scalloped arch over the path
    V.push(make((add) => {
      pillarsBelow(add);
      for (const s of [-1, 1]) { add('red', put(box(1.0, 7.2, 1.0, 2), [s * (HALF + 0.35), 3.6, -12])); add('gold', put(new THREE.SphereGeometry(0.2, 10, 8), [s * (HALF + 0.35), 9.6, -12])); add('marble', put(dome(0.6, 0.9, 12), [s * (HALF + 0.35), 8.6, -12])); add('red', put(box(1.3, 0.3, 1.3, 2), [s * (HALF + 0.35), 7.3, -12])); add('red', put(cyl(0.05, 0.05, 1.2, 6), [s * (HALF + 0.35), 8.0, -12])); }
      add('red', put(box(HALF * 2 + 1.6, 1.1, 1.0, 2), [0, 7.05, -12]));
      for (let i = 0; i < 9; i++) { const x = -HALF + 0.4 + i * (HALF * 2 - 0.8) / 8; add('red', put(new THREE.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), [x, 6.5, -12], [Math.PI, 0, 0])); }
      add('marble', put(dome(1.0, 1.3, 14), [0, 7.6, -12])); add('gold', put(cyl(0.03, 0.07, 0.8, 6), [0, 9.2, -12]));
      garland(add, -HALF, HALF, -11.4, 6.3, 1.1, 24);
      for (const s of [-1, 1]) { lampPost(add, s * (HALF + 0.27), -2); flag(add, s * (HALF + 0.27), -20, s > 0); }
      island(add, 52, -6);
    }));
    // 2: banners and lamps, one pavilion on the left
    V.push(make((add) => { pillarsBelow(add); tower(add, -1, -16); for (const s of [-1, 1]) { flag(add, s * (HALF + 0.27), -4, s < 0); lampPost(add, s * (HALF + 0.27), -10); flag(add, s * (HALF + 0.27), -22, s > 0); } tower(add, 1, -20); }));
    this.variantGeo = V;
    // a pool of segment meshes that get moved ahead as you run
    this.segPool = []; const NS = 14;
    for (let i = 0; i < NS; i++) {
      const g = new THREE.Group(); g.userData.variant = -1; g.userData.idx = -1; this.root.add(g);
      g.userData.meshes = V.map((vg) => { const grp = new THREE.Group(); for (const k in vg) { const mesh = new THREE.Mesh(vg[k], m[k]); mesh.castShadow = false; mesh.receiveShadow = k !== 'lamp'; grp.add(mesh); } grp.visible = false; g.add(grp); return grp; });
      this.segPool.push(g);
    }
    // lamp glows
    const glowMat = new THREE.SpriteMaterial({ map: T.glow('255,190,110'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
    this.glows = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(glowMat); s.scale.setScalar(1.3); s.visible = false; this.root.add(s); this.glows.push(s); }
  }

  // ------------------------------------------------------------ obstacles
  obstaclePools() {
    const m = this.m; const pool = (n, parts) => { const arr = []; for (let i = 0; i < n; i++) { const g = new THREE.Group(); for (const [k, geo] of parts) { const mesh = new THREE.Mesh(geo, m[k]); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); } g.visible = false; this.root.add(g); arr.push(g); } return arr; };
    // hurdle: a lacquered wooden rail with brass knobs, one lane wide
    const hw = [], hg = [];
    for (const s of [-1, 1]) { hw.push(put(box(0.16, 1.05, 0.16, 1), [s * 0.92, 0.52, 0])); hg.push(put(new THREE.SphereGeometry(0.12, 10, 8), [s * 0.92, 1.1, 0])); hw.push(put(box(0.34, 0.08, 0.34, 1), [s * 0.92, 0.04, 0])); }
    hw.push(put(box(1.95, 0.16, 0.14, 1), [0, 0.92, 0])); hw.push(put(box(1.95, 0.1, 0.1, 1), [0, 0.45, 0]));
    for (let i = 0; i < 7; i++) hg.push(put(cyl(0.025, 0.025, 0.42, 6), [-0.75 + i * 0.25, 0.68, 0]));
    hg.push(put(box(1.9, 0.04, 0.16, 1), [0, 1.01, 0]));
    this.hurdles = pool(9, [['wood', merge(hw)], ['gold', merge(hg)]]);
    // beam: a carved torana across the path with bells hanging; duck under it
    const bw = [], bg = [], bc = [];
    for (const s of [-1, 1]) { bw.push(put(box(0.36, 3.2, 0.36, 1), [s * (HALF + 0.2), 1.6, 0])); bg.push(put(new THREE.SphereGeometry(0.2, 10, 8), [s * (HALF + 0.2), 3.35, 0])); }
    bw.push(put(box(HALF * 2 + 0.8, 0.42, 0.34, 1), [0, 1.62, 0])); bw.push(put(box(HALF * 2 + 0.6, 0.14, 0.42, 1), [0, 1.9, 0]));
    for (let i = 0; i < 11; i++) { const x = -HALF + 0.35 + i * (HALF * 2 - 0.7) / 10; bg.push(put(cyl(0.012, 0.012, 0.1, 4), [x, 1.36, 0])); bg.push(put(new THREE.ConeGeometry(0.08, 0.14, 10, 1, true), [x, 1.26, 0])); }
    bc.push(put(new THREE.PlaneGeometry(HALF * 2, 0.32), [0, 2.15, 0]));
    this.beams = pool(4, [['wood', merge(bw)], ['gold', merge(bg)], ['cloth', merge(bc)]]);
    // block: a sandstone lamp pillar in a lane; go round it
    const kr = [], km = [], kg = [];
    kr.push(put(box(1.7, 0.5, 1.7, 1), [0, 0.25, 0])); kr.push(put(box(1.45, 0.6, 1.45, 1), [0, 0.8, 0]));
    km.push(put(cyl(0.42, 0.55, 1.9, 16, 1), [0, 2.05, 0])); kr.push(put(box(1.2, 0.2, 1.2, 1), [0, 3.1, 0]));
    kg.push(put(cyl(0.55, 0.2, 0.3, 14), [0, 3.35, 0])); kg.push(put(new THREE.TorusGeometry(0.44, 0.04, 6, 18), [0, 2.9, 0], [Math.PI / 2, 0, 0])); kg.push(put(new THREE.TorusGeometry(0.5, 0.04, 6, 18), [0, 1.2, 0], [Math.PI / 2, 0, 0]));
    this.blocks = pool(8, [['red', merge(kr)], ['marble', merge(km)], ['gold', merge(kg)]]);
    const fmat = new THREE.SpriteMaterial({ map: T.glow('255,170,60'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (const b of this.blocks) { const f = new THREE.Sprite(fmat); f.scale.set(0.7, 1.0, 1); f.position.y = 3.75; b.add(f); b.userData.flame = f; }
    this.used = new Map(); // obstacle id -> mesh
  }

  coinsMesh() {
    const g = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 22); g.rotateX(Math.PI / 2);
    this.coinIM = new THREE.InstancedMesh(g, this.m.coin, 120); this.coinIM.frustumCulled = false; this.coinIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(this.coinIM);
    this.gemIM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.45, 0), this.m.gem, 8); this.gemIM.frustumCulled = false; this.root.add(this.gemIM);
  }

  // sparkles when you grab coins, dust when you land
  fx() {
    this.sparkMat = new THREE.SpriteMaterial({ map: T.glow('255,196,70'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    this.dustMat = new THREE.SpriteMaterial({ map: T.glow('220,190,150'), depthWrite: false, transparent: true, opacity: 0.5 });
    this.parts = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(this.sparkMat); s.visible = false; this.root.add(s); this.parts.push({ s, life: 0 }); }
  }
  burst(x, y, z, n = 6, dust = false) {
    for (let i = 0; i < n; i++) {
      const p = this.parts.find((q) => q.life <= 0); if (!p) return;
      p.s.material = dust ? this.dustMat : this.sparkMat; p.dust = dust; p.s.visible = true; p.life = p.max = dust ? 0.6 : 0.45; p.s.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2; const sp = dust ? 1.5 : 3; p.v = new THREE.Vector3(Math.cos(a) * sp, (dust ? 0.6 : 2) + Math.random() * 2, Math.sin(a) * sp * 0.5); p.size = dust ? 0.9 : 0.32;
    }
  }

  // ------------------------------------------------------------ per frame
  update(game, camera, t, dt) {
    const dist = game.p.dist; const Z = (d) => -d; // the runner heads toward -z
    // sky and far things follow the camera
    this.skyMesh.position.copy(camera.position);
    const sd = this.skyMesh.material.uniforms.sun.value; this.sunSprite.position.set(camera.position.x + sd.x * 700, camera.position.y + sd.y * 700, camera.position.z + sd.z * 700);
    this.farGroup.position.set(camera.position.x, 0, camera.position.z);
    this.water.position.x = camera.position.x; this.water.position.z = camera.position.z;
    const nm = this.water.material.normalMap; nm.offset.set((camera.position.x / 2400) * 40 + t * 0.004, (-camera.position.z / 2400) * 40 + t * 0.006);
    this.pads.position.z = Math.ceil(camera.position.z / 480) * 480; // lotus pads repeat every 480 m
    // floor tiles
    const first = Math.floor((dist - 30) / TILE); let fi = 0, pi = 0, ri = 0; const mtx = new THREE.Matrix4();
    for (let k = 0; k < this.tileN; k++) {
      const ti = first + k; if (game.gaps.has(ti)) { if (ri < this.rubble.length) { for (const e of [0, 1]) { const rb = this.rubble[ri++]; if (!rb) break; rb.visible = true; rb.position.set(0, -0.1, Z(ti * TILE + e * TILE) + (e ? -0.2 : 0.2)); rb.rotation.y = e * Math.PI; } } continue; }
      mtx.makeTranslation(0, 0, Z(ti * TILE + TILE / 2)); this.floorIM.setMatrixAt(fi++, mtx); this.parIM.setMatrixAt(pi++, mtx);
    }
    for (; ri < this.rubble.length; ri++) this.rubble[ri].visible = false;
    this.floorIM.count = fi; this.parIM.count = pi; this.floorIM.instanceMatrix.needsUpdate = true; this.parIM.instanceMatrix.needsUpdate = true;
    // scenery segments
    const s0 = Math.floor((dist - 30) / SEG); let gi = 0;
    for (let k = 0; k < this.segPool.length; k++) {
      const si = s0 + k; const want = si < 1 ? 2 : (si * 7 + (si >> 2)) % 3;
      const slot = this.segPool[((si % this.segPool.length) + this.segPool.length) % this.segPool.length];
      if (slot.userData.idx !== si) { slot.userData.idx = si; slot.position.z = Z(si * SEG); slot.userData.meshes.forEach((mm, vi) => (mm.visible = vi === want)); }
    }
    // lamp glows near the camera
    for (const slot of this.segPool) {
      const v = slot.userData.meshes.findIndex((mm) => mm.visible); if (v < 0) continue;
      const lamps = v === 0 ? [[-HALF - 0.27, -14], [HALF + 0.27, -14], [-HALF - 0.27, -22], [HALF + 0.27, -22]] : v === 1 ? [[-HALF - 0.27, -2], [HALF + 0.27, -2]] : [[-HALF - 0.27, -10], [HALF + 0.27, -10]];
      for (const [x, z] of lamps) { if (gi >= this.glows.length) break; const s = this.glows[gi++]; s.visible = true; s.position.set(x, 2.88, slot.position.z + z); s.scale.setScalar(1.2 + Math.sin(t * 9 + x + z) * 0.08); }
    }
    for (; gi < this.glows.length; gi++) this.glows[gi].visible = false;
    // obstacles: hand out pooled meshes to the obstacles in view
    const seen = new Set(); const free = { hurdle: [...this.hurdles], beam: [...this.beams], block: [...this.blocks] };
    for (const [id, mesh] of this.used) { const o = game.obstacles.find((q) => q.id === id); if (o && o.z > dist - 12 && o.z < dist + 260) { for (const k in free) { free[k] = free[k].filter((x) => !mesh.includes(x)); } } }
    const next = new Map();
    for (const o of game.obstacles) {
      if (o.kind === 'gap' || o.z < dist - 12 || o.z > dist + 260) continue; seen.add(o.id);
      let meshes = this.used.get(o.id);
      if (!meshes) { meshes = []; const list = free[o.kind]; const need = o.kind === 'hurdle' || o.kind === 'block' ? o.lanes.length : 1; for (let i = 0; i < need && list.length; i++) meshes.push(list.shift()); }
      meshes.forEach((mesh, i) => {
        mesh.visible = true; const x = o.kind === 'beam' ? 0 : o.lanes[i] * LANE_W; mesh.position.set(x, 0, Z(o.z + o.len / 2));
        if (o.hit && o.kind === 'hurdle') { mesh.rotation.x = Math.min(1.4, (mesh.rotation.x || 0) + dt * 8); } else if (!o.hit) mesh.rotation.x = 0;
        if (mesh.userData.flame) { const f = mesh.userData.flame; f.scale.set(0.65 + Math.sin(t * 13 + o.id) * 0.06, 1.0 + Math.sin(t * 17 + o.id * 2) * 0.12, 1); }
      });
      next.set(o.id, meshes);
    }
    const inUse = new Set(); for (const arr of next.values()) arr.forEach((x) => inUse.add(x));
    for (const arr of [this.hurdles, this.beams, this.blocks]) for (const mesh of arr) if (!inUse.has(mesh)) mesh.visible = false;
    this.used = next;
    // coins spin
    let ci = 0, gm = 0; const q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (const c of game.coinList) {
      if (c.taken || c.z < dist - 3 || c.z > dist + 160) continue;
      const bob = Math.sin(t * 3 + c.z) * 0.08; pos.set(c.lane * LANE_W, c.y + bob, Z(c.z));
      if (c.gem) { if (gm < 8) { q.setFromEuler(e.set(0, t * 2, 0)); mtx.compose(pos, q, one); this.gemIM.setMatrixAt(gm++, mtx); } continue; }
      if (ci >= 120) continue; q.setFromEuler(e.set(0, t * 3.2 + c.z * 0.3, 0)); mtx.compose(pos, q, one); this.coinIM.setMatrixAt(ci++, mtx);
    }
    this.coinIM.count = ci; this.gemIM.count = gm; this.coinIM.instanceMatrix.needsUpdate = true; this.gemIM.instanceMatrix.needsUpdate = true;
    // particles
    for (const p of this.parts) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; } p.s.position.addScaledVector(p.v, dt); p.v.y -= 5 * dt; const k = p.life / p.max; p.s.scale.setScalar(p.size * (0.5 + k)); p.s.material.opacity = p.dust ? k * 0.5 : k; }
  }
}
