// Small geometry helpers: join many parts into one mesh (fewer draw calls = faster on phones),
// and boxes whose texture is sized in metres so stone blocks look the same size everywhere.
import * as THREE from 'three';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3();

// place a geometry: position [x,y,z], rotation [x,y,z], scale [x,y,z] or number
export function put(geo, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) {
  const g = geo.clone(); const s = typeof scl === 'number' ? [scl, scl, scl] : scl;
  M.compose(V.set(...pos), Q.setFromEuler(E.set(...rot)), Sc.set(...s)); g.applyMatrix4(M); return g;
}

// join geometries that share one material
export function merge(list) {
  const parts = list.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of parts) {
    const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}

// a box with texture coordinates in metres (one texture repeat = `m` metres)
export function box(w, h, d, m = 2) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x -x +y -y +z -z faces
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / m, uv.getY(i) * dims[f][1] / m); }
  return g;
}

// a cylinder with its texture wrapped in metres
export function cyl(rt, rb, h, seg = 16, m = 2, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open); const uv = g.attributes.uv; const circ = 2 * Math.PI * Math.max(rt, rb);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circ / m, uv.getY(i) * h / m);
  return g;
}

// an onion-shaped dome like on a chhatri pavilion
export function dome(r = 1, h = 1.2, seg = 18) {
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(Math.max(0.001, r * Math.sin(Math.PI * (0.35 + 0.65 * t)) / 0.891), t * h)); }
  return new THREE.LatheGeometry(pts, seg);
}
