// Textures painted in code (no image files): sandstone blocks, carved floor tiles, marble with inlay,
// tiger stripes, cloth, water ripples and a soft glow. Drawn once and shared.
import * as THREE from 'three';

const cache = {};
let ANISO = 4; export function setAniso(a) { ANISO = a; }
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return t;
}
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// warm sandstone blocks (wall faces): colour + bump
export function sandstone(key = 'a', base = [222, 178, 122]) {
  const id = 'stone' + key; if (cache[id]) return cache[id];
  const S = 512; const [c, g] = canvas(S); const [bc, bg] = canvas(S); const r = rng(key.charCodeAt(0) * 31 + 7);
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, S, S); bg.fillStyle = '#5a5a5a'; bg.fillRect(0, 0, S, S);
  const bh = 64;
  for (let y = 0; y < S; y += bh) {
    const off = (y / bh) % 2 ? 64 : 0;
    for (let x = -off; x < S; x += 128) {
      const k = 0.86 + r() * 0.22; g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`; g.fillRect(x + 2, y + 2, 124, bh - 4);
      const gr = g.createLinearGradient(0, y, 0, y + bh); gr.addColorStop(0, 'rgba(255,240,210,0.16)'); gr.addColorStop(1, 'rgba(60,30,10,0.14)'); g.fillStyle = gr; g.fillRect(x + 2, y + 2, 124, bh - 4);
      bg.fillStyle = `rgb(${165 + r() * 25 | 0},${165 + r() * 25 | 0},${165 + r() * 25 | 0})`; bg.fillRect(x + 3, y + 3, 122, bh - 6);
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${110 + r() * 60 | 0},${70 + r() * 40 | 0},40,${r() * 0.16})`; g.fillRect(x + r() * 124, y + r() * bh, 1 + r() * 5, 1 + r() * 2); }
    }
  }
  g.fillStyle = 'rgba(90,55,25,0.5)'; for (let y = 0; y < S; y += bh) g.fillRect(0, y, S, 2);
  return (cache[id] = { map: tex(c), bump: tex(bc, [1, 1], false) });
}

// carved floor slabs with a lotus rosette in the middle of each; one texture = one 4 m x 2.3 m lane tile
export function floorTiles() {
  if (cache.floor) return cache.floor;
  const W = 512, H = 1024; const [c, g] = canvas(W, H); const [bc, bg] = canvas(W, H); const r = rng(11);
  g.fillStyle = '#e3c08a'; g.fillRect(0, 0, W, H); bg.fillStyle = '#808080'; bg.fillRect(0, 0, W, H);
  const slabs = [[0, 0, W, H / 2], [0, H / 2, W, H / 2]];
  for (const [x, y, w, h] of slabs) {
    const k = 0.92 + r() * 0.12; g.fillStyle = `rgb(${227 * k | 0},${190 * k | 0},${135 * k | 0})`; g.fillRect(x + 4, y + 4, w - 8, h - 8);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${120 + r() * 60 | 0},${80 + r() * 40 | 0},40,${r() * 0.12})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 4, 1 + r() * 4); }
    bg.fillStyle = '#b4b4b4'; bg.fillRect(x + 5, y + 5, w - 10, h - 10);
    // inlaid border and lotus rosette
    g.strokeStyle = 'rgba(150,70,40,0.55)'; g.lineWidth = 6; g.strokeRect(x + 26, y + 26, w - 52, h - 52);
    bg.strokeStyle = '#6a6a6a'; bg.lineWidth = 6; bg.strokeRect(x + 26, y + 26, w - 52, h - 52);
    const cx = x + w / 2, cy = y + h / 2;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6; g.save(); g.translate(cx, cy); g.rotate(a);
      g.fillStyle = i % 2 ? 'rgba(160,60,40,0.55)' : 'rgba(200,120,50,0.5)';
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(26, -60, 0, -108); g.quadraticCurveTo(-26, -60, 0, 0); g.fill(); g.restore();
      bg.save(); bg.translate(cx, cy); bg.rotate(a); bg.strokeStyle = '#5e5e5e'; bg.lineWidth = 4; bg.beginPath(); bg.moveTo(0, 0); bg.quadraticCurveTo(26, -60, 0, -108); bg.quadraticCurveTo(-26, -60, 0, 0); bg.stroke(); bg.restore();
    }
    g.fillStyle = 'rgba(230,170,60,0.9)'; g.beginPath(); g.arc(cx, cy, 18, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(70,40,20,0.55)'; g.fillRect(0, 0, W, 4); g.fillRect(0, H / 2 - 2, W, 4); g.fillRect(0, 0, 4, H); g.fillRect(W - 4, 0, 4, H);
  return (cache.floor = { map: tex(c), bump: tex(bc, [1, 1], false) });
}

// white marble with coloured stone inlay (for domes and the runner's path markers)
export function marble() {
  if (cache.marble) return cache.marble;
  const S = 512; const [c, g] = canvas(S); const r = rng(5);
  g.fillStyle = '#f4eee4'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(150,140,130,${0.05 + r() * 0.1})`; g.lineWidth = 1 + r() * 2; g.beginPath(); let x = r() * S, y = r() * S; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 120; y += (r() - 0.3) * 80; g.lineTo(x, y); } g.stroke(); }
  // a band of inlay flowers
  for (let b = 0; b < 2; b++) { const y = b * 256 + 200; g.fillStyle = 'rgba(40,110,90,0.6)'; g.fillRect(0, y, S, 6); g.fillRect(0, y + 44, S, 6);
    for (let x = 32; x < S; x += 64) { for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y + 25); g.rotate(i * Math.PI / 3); g.fillStyle = i % 2 ? 'rgba(170,40,50,0.7)' : 'rgba(210,140,40,0.7)'; g.beginPath(); g.ellipse(0, -8, 4, 9, 0, 0, 7); g.fill(); g.restore(); } } }
  return (cache.marble = tex(c));
}

export function tigerFur() {
  if (cache.tiger) return cache.tiger;
  const W = 512, H = 256; const [c, g] = canvas(W, H); const r = rng(21);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#d8741c'); gr.addColorStop(0.62, '#f08a26'); gr.addColorStop(0.8, '#f6d7a8'); gr.addColorStop(1, '#fbf1e0'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1b0f08';
  for (let x = 6; x < W; x += 22 + r() * 14) {
    const w = 5 + r() * 7, len = 80 + r() * 90; g.beginPath(); g.moveTo(x, 0);
    g.bezierCurveTo(x + w * 2, len * 0.3, x - w, len * 0.6, x + w * 0.5, len); g.lineTo(x + w * 0.2, len * 0.95); g.bezierCurveTo(x - w * 1.5, len * 0.6, x + w, len * 0.3, x - w * 0.6, 0); g.fill();
  }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(r() * W, r() * H, 1, 3); }
  return (cache.tiger = tex(c));
}

export function cloth(a = '#ff9a1f', b = '#d9481a', key = 'saffron') {
  if (cache[key]) return cache[key];
  const S = 256; const [c, g] = canvas(S); g.fillStyle = a; g.fillRect(0, 0, S, S);
  g.fillStyle = b; for (let y = 0; y < S; y += 32) g.fillRect(0, y, S, 6);
  g.fillStyle = 'rgba(255,220,120,0.85)'; for (let y = 16; y < S; y += 32) for (let x = 8; x < S; x += 16) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
  return (cache[key] = tex(c));
}

// gentle ripple normal map for the lake
export function waterNormal() {
  if (cache.water) return cache.water;
  const S = 256; const [c, g] = canvas(S); const img = g.createImageData(S, S); const d = img.data;
  const h = (u, v) => Math.sin(3 * u + Math.sin(2 * v) * 1.5) * 0.5 + Math.sin(5 * v + 2 * u) * 0.35 + Math.sin(4 * (u + v)) * 0.3 + Math.sin(7 * (u - v)) * 0.15;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const U = x / S * 2 * Math.PI, V = y / S * 2 * Math.PI, e = 0.02; // whole waves across the tile, so it repeats without seams
    const hx = (h(U + e, V) - h(U - e, V)) / (2 * e), hy = (h(U, V + e) - h(U, V - e)) / (2 * e);
    const i = (y * S + x) * 4; d[i] = 128 - hx * 14; d[i + 1] = 128 - hy * 14; d[i + 2] = 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return (cache.water = tex(c, [40, 40], false));
}

export function glow(color = '255,200,120') {
  const id = 'glow' + color; if (cache[id]) return cache[id];
  const S = 128; const [c, g] = canvas(S); const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.25, `rgba(${color},0.55)`); gr.addColorStop(1, `rgba(${color},0)`); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (cache[id] = t);
}

// soft round shadow under the runner (used when real shadows are off)
export function blob() {
  if (cache.blob) return cache.blob;
  const S = 128; const [c, g] = canvas(S); const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return (cache.blob = new THREE.CanvasTexture(c));
}
