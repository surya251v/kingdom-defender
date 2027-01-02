// Painted textures made in code (no image files): brocade cloth, sandstone, elephant skin,
// chainmail, ground, grass, clouds and particle sprites. Each is drawn once and shared.
import * as THREE from 'three';

const hasDOM = typeof document !== 'undefined';
const cache = {};
export let ANISO = 8;
export function setAnisotropy(a) { ANISO = a; }

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
function rng(seed) { let s = seed % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const css = (c) => '#' + new THREE.Color(c).getHexString();
const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

// royal brocade: base colour with gold paisley (boteh) motifs and borders
export function brocade(base, gold = 0xd9a53a, key = '') {
  const id = `bro${base}${gold}${key}`; if (!hasDOM) return null; if (cache[id]) return cache[id];
  const [c, g] = canvas(512); const r = rng(base + 7);
  g.fillStyle = css(base); g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.06})`; g.fillRect(r() * 512, r() * 512, 2, 2); }
  g.strokeStyle = css(gold); g.fillStyle = css(gold);
  const boteh = (x, y, s, a) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.beginPath(); g.moveTo(0, -18); g.bezierCurveTo(14, -16, 16, 6, 0, 16); g.bezierCurveTo(-12, 10, -10, -4, 0, -6); g.bezierCurveTo(6, -8, 4, -14, 0, -18); g.closePath(); g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; g.fillStyle = shade(base, 0.7); g.beginPath(); g.arc(1, 4, 4, 0, 7); g.fill(); g.fillStyle = css(gold); g.restore(); };
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const ox = (y % 2) * 32; boteh(x * 64 + ox + 32, y * 64 + 32, 0.9, (y % 2 ? 0.5 : -0.5)); }
  g.lineWidth = 2; g.globalAlpha = 0.7;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const cx = x * 64 + ((y + 1) % 2) * 32, cy = y * 64; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7); } g.stroke(); g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; return (cache[id] = tex(c, [2, 2]));
}

export function stripes(a, b, key = '') {
  const id = `str${a}${b}${key}`; if (!hasDOM) return null; if (cache[id]) return cache[id];
  const [c, g] = canvas(256); for (let i = 0; i < 8; i++) { g.fillStyle = css(i % 2 ? a : b); g.fillRect(i * 32, 0, 32, 256); }
  g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 400; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 1, 3);
  return (cache[id] = tex(c, [3, 1]));
}

export function sandstone() {
  if (!hasDOM) return {}; if (cache.stone) return cache.stone;
  const [c, g] = canvas(1024); const [bc, bg] = canvas(1024); const r = rng(3);
  g.fillStyle = '#d7b27c'; g.fillRect(0, 0, 1024, 1024); bg.fillStyle = '#808080'; bg.fillRect(0, 0, 1024, 1024);
  const bh = 64;
  for (let y = 0; y < 1024; y += bh) {
    const off = (y / bh) % 2 ? 64 : 0;
    for (let x = -off; x < 1024; x += 128) {
      const t = 0.88 + r() * 0.2; g.fillStyle = `rgb(${215 * t | 0},${175 * t | 0},${120 * t | 0})`; g.fillRect(x + 3, y + 3, 122, bh - 6);
      bg.fillStyle = `rgb(${150 + r() * 30 | 0},${150 + r() * 30 | 0},${150 + r() * 30 | 0})`; bg.fillRect(x + 3, y + 3, 122, bh - 6);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${90 + r() * 60 | 0},${60 + r() * 40 | 0},${30},${r() * 0.15})`; g.fillRect(x + r() * 124, y + r() * bh, 2 + r() * 6, 1 + r() * 3); }
    }
  }
  return (cache.stone = { map: tex(c, [1, 1]), bump: tex(bc, [1, 1], false) });
}

export function elephantSkin() {
  if (!hasDOM) return {}; if (cache.ele) return cache.ele;
  const [c, g] = canvas(512); const [bc, bg] = canvas(512); const r = rng(9);
  g.fillStyle = '#8b8a91'; g.fillRect(0, 0, 512, 512); bg.fillStyle = '#888'; bg.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { const x = r() * 512, y = r() * 512, l = 10 + r() * 40; g.strokeStyle = `rgba(50,48,55,${0.15 + r() * 0.2})`; bg.strokeStyle = `rgba(20,20,20,${0.4 + r() * 0.4})`; g.lineWidth = bg.lineWidth = 1 + r() * 1.5;
    for (const k of [g, bg]) { k.beginPath(); k.moveTo(x, y); k.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 10, x + l, y + (r() - 0.5) * 6); k.stroke(); } }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(r() * 512, r() * 512, 2, 2); }
  return (cache.ele = { map: tex(c, [2, 2]), bump: tex(bc, [2, 2], false) });
}

export function chainmail() {
  if (!hasDOM) return {}; if (cache.mail) return cache.mail;
  const [c, g] = canvas(256); const [bc, bg] = canvas(256);
  g.fillStyle = '#5d636b'; g.fillRect(0, 0, 256, 256); bg.fillStyle = '#000'; bg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) for (let x = (y / 8) % 2 * 4; x < 256; x += 8) { g.strokeStyle = '#b8c0c8'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.stroke(); bg.strokeStyle = '#fff'; bg.lineWidth = 2; bg.beginPath(); bg.arc(x, y, 3.2, 0, 7); bg.stroke(); }
  return (cache.mail = { map: tex(c, [4, 4]), bump: tex(bc, [4, 4], false) });
}

export function skinTex(tone) {
  const id = 'skin' + tone; if (!hasDOM) return null; if (cache[id]) return cache[id];
  const [c, g] = canvas(128); const r = rng(tone);
  g.fillStyle = css(tone); g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,60,40' : '255,220,200'},${r() * 0.05})`; g.fillRect(r() * 128, r() * 128, 2, 2); }
  return (cache[id] = tex(c, [1, 1]));
}

export function groundTex(size = 2048) {
  if (!hasDOM) return {}; if (cache.ground) return cache.ground;
  const [c, g] = canvas(size); const [bc, bg] = canvas(size); const r = rng(7); const S = size / 1024;
  g.fillStyle = '#a88a5a'; g.fillRect(0, 0, size, size); bg.fillStyle = '#7f7f7f'; bg.fillRect(0, 0, size, size);
  for (let i = 0; i < 5000; i++) {
    const x = r() * size, y = r() * size, rad = (2 + r() * 22) * S; const grass = r() < 0.5;
    g.fillStyle = grass ? `rgba(${85 + r() * 40 | 0},${105 + r() * 40 | 0},${45 + r() * 20 | 0},${0.15 + r() * 0.3})` : `rgba(${125 + r() * 60 | 0},${95 + r() * 40 | 0},${60 + r() * 30 | 0},${0.12 + r() * 0.25})`;
    g.beginPath(); g.ellipse(x, y, rad, rad * (0.5 + r() * 0.6), r() * 3, 0, Math.PI * 2); g.fill();
    bg.fillStyle = `rgba(${r() < 0.5 ? 255 : 0},${r() < 0.5 ? 255 : 0},${r() < 0.5 ? 255 : 0},${0.05 + r() * 0.08})`; bg.beginPath(); bg.ellipse(x, y, rad, rad * 0.7, 0, 0, 7); bg.fill();
  }
  for (let i = 0; i < 2400; i++) { const x = r() * size, y = r() * size; g.strokeStyle = `rgba(60,85,30,${0.3 + r() * 0.4})`; g.lineWidth = 1.2 * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6 * S, y - (4 + r() * 8) * S); g.stroke(); }
  for (let i = 0; i < 600; i++) { const x = r() * size, y = r() * size, rr = (1 + r() * 3.5) * S; g.fillStyle = `rgba(${190 + r() * 40 | 0},${180 + r() * 30 | 0},${160},0.7)`; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); bg.fillStyle = '#fff'; bg.beginPath(); bg.arc(x, y, rr, 0, 7); bg.fill(); }
  return (cache.ground = { map: tex(c, [22, 22]), bump: tex(bc, [22, 22], false) });
}

export function grassBlade() {
  if (!hasDOM) return null; if (cache.grass) return cache.grass;
  const [c, g] = canvas(128, 128); const r = rng(5);
  for (let i = 0; i < 22; i++) {
    const x = 20 + r() * 88, h = 60 + r() * 60, bend = (r() - 0.5) * 30; const gr = g.createLinearGradient(0, 128, 0, 128 - h);
    gr.addColorStop(0, '#4a5a22'); gr.addColorStop(1, r() < 0.3 ? '#c9b46a' : '#8fa640'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(x - 3, 128); g.quadraticCurveTo(x + bend * 0.5, 128 - h * 0.6, x + bend, 128 - h); g.quadraticCurveTo(x + bend * 0.5 + 2, 128 - h * 0.6, x + 3, 128); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (cache.grass = t);
}

// soft round sprites for particles
export function sprite(kind) {
  if (!hasDOM) return null; if (cache['sp' + kind]) return cache['sp' + kind];
  const [c, g] = canvas(256); const C = 128;
  if (kind === 'dust') { const gr = g.createRadialGradient(C, C, 8, C, C, 124); gr.addColorStop(0, 'rgba(255,245,225,0.85)'); gr.addColorStop(0.5, 'rgba(230,210,170,0.4)'); gr.addColorStop(1, 'rgba(210,190,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  else if (kind === 'glow') { const gr = g.createRadialGradient(C, C, 0, C, C, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,230,160,0.8)'); gr.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  else if (kind === 'flash') { const gr = g.createRadialGradient(C, C, 0, C, C, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,240,200,0.9)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(255,250,220,0.9)'; g.lineCap = 'round'; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const l = i % 2 ? 80 : 120; g.lineWidth = i % 2 ? 4 : 7; g.beginPath(); g.moveTo(C + Math.cos(a) * 18, C + Math.sin(a) * 18); g.lineTo(C + Math.cos(a) * l, C + Math.sin(a) * l); g.stroke(); } }
  else if (kind === 'star') { g.fillStyle = '#ffd34d'; g.strokeStyle = '#a86a00'; g.lineWidth = 8; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? 48 : 112; g.lineTo(C + Math.cos(a) * rr, C + Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke(); }
  else if (kind === 'petal') { const gr = g.createRadialGradient(C, C - 20, 10, C, C, 110); gr.addColorStop(0, '#ffd27a'); gr.addColorStop(1, '#f07a12'); g.fillStyle = gr; g.beginPath(); g.ellipse(C, C, 60, 110, 0.4, 0, 7); g.fill(); g.strokeStyle = 'rgba(160,60,0,0.5)'; g.lineWidth = 5; g.beginPath(); g.moveTo(C - 30, C + 80); g.lineTo(C + 30, C - 80); g.stroke(); }
  else if (kind === 'flame') { const gr = g.createRadialGradient(C, C + 30, 0, C, C, 120); gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.3, 'rgba(255,180,40,0.9)'); gr.addColorStop(0.7, 'rgba(230,60,10,0.5)'); gr.addColorStop(1, 'rgba(120,20,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(C, 10); g.bezierCurveTo(C + 90, 100, C + 80, 240, C, 246); g.bezierCurveTo(C - 80, 240, C - 90, 100, C, 10); g.fill(); }
  else if (kind === 'blood') { g.fillStyle = '#8a0c10'; g.beginPath(); g.arc(C, C + 20, 70, 0, 7); g.fill(); g.beginPath(); g.moveTo(C - 60, C); g.quadraticCurveTo(C, -20, C + 60, C); g.fill(); g.fillStyle = 'rgba(255,120,120,0.45)'; g.beginPath(); g.arc(C - 20, C, 18, 0, 7); g.fill(); }
  else if (kind === 'smoke') { const gr = g.createRadialGradient(C, C, 8, C, C, 124); gr.addColorStop(0, 'rgba(90,80,75,0.55)'); gr.addColorStop(1, 'rgba(90,80,75,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  else if (kind === 'ring') { g.strokeStyle = 'rgba(255,230,170,1)'; g.lineWidth = 14; g.beginPath(); g.arc(C, C, 110, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 5; g.beginPath(); g.arc(C, C, 96, 0, 7); g.stroke(); }
  else if (kind === 'cloud') { const [cc, cg] = [c, g]; c.width = 512; c.height = 256; const r = rng(11); for (let i = 0; i < 26; i++) { const x = 90 + r() * 330, y = 120 + (r() - 0.5) * 60, rr = 40 + r() * 60; const gr = cg.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,244,230,0.55)'); gr.addColorStop(1, 'rgba(255,230,210,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, 512, 256); } void cc; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (cache['sp' + kind] = t);
}

// painted shield face (dhal) with a sun emblem
export function shieldFace(base, gold = 0xd9a53a) {
  const id = `sh${base}${gold}`; if (!hasDOM) return null; if (cache[id]) return cache[id];
  const [c, g] = canvas(512); const C = 256;
  const gr = g.createRadialGradient(C, C, 20, C, C, 256); gr.addColorStop(0, shade(base, 1.2)); gr.addColorStop(1, shade(base, 0.6)); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = css(gold); g.fillStyle = css(gold);
  for (const rr of [240, 200, 96]) { g.lineWidth = rr === 240 ? 18 : 8; g.beginPath(); g.arc(C, C, rr, 0, 7); g.stroke(); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.beginPath(); g.moveTo(C + Math.cos(a - 0.08) * 100, C + Math.sin(a - 0.08) * 100); g.lineTo(C + Math.cos(a) * 190, C + Math.sin(a) * 190); g.lineTo(C + Math.cos(a + 0.08) * 100, C + Math.sin(a + 0.08) * 100); g.fill(); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; g.beginPath(); g.arc(C + Math.cos(a) * 220, C + Math.sin(a) * 220, 7, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return (cache[id] = t);
}

export function emblemFlag(base, gold = 0xd9a53a) {
  const id = `fl${base}${gold}`; if (!hasDOM) return null; if (cache[id]) return cache[id];
  const [c, g] = canvas(256, 160); g.fillStyle = css(base); g.fillRect(0, 0, 256, 160);
  g.fillStyle = css(gold); g.fillRect(0, 0, 256, 10); g.fillRect(0, 150, 256, 10);
  g.beginPath(); g.arc(128, 80, 34, 0, 7); g.fill(); g.fillStyle = css(base); g.beginPath(); g.arc(128, 80, 22, 0, 7); g.fill(); g.fillStyle = css(gold);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 36, 80 + Math.sin(a) * 36); g.lineTo(128 + Math.cos(a + 0.13) * 50, 80 + Math.sin(a + 0.13) * 50); g.lineTo(128 + Math.cos(a + 0.26) * 36, 80 + Math.sin(a + 0.26) * 36); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return (cache[id] = t);
}
