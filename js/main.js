// Kingdom Defender - start-up, screens, camera, render loop and HUD.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { setAnisotropy } from './textures.js';
import { Game } from './game.js';
import { BodyState, splitForTwo } from './pose.js';
import { SimPlayer } from './sim.js';
import { VirtualBody } from './input.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const KEY = 'kingdomDefender.v1';
const S = Object.assign({ diff: 'normal', hand: 'R', quality: 'auto', sound: '1', best: 0, track: 'balanced', pip: '1' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } };

window.addEventListener('error', (e) => showErr(`Something went wrong: ${e.message}`));
window.addEventListener('unhandledrejection', (e) => console.warn(e.reason));
function showErr(t) { const el = $('err'); if (!el) return; el.textContent = t; el.style.display = t ? 'block' : 'none'; }

// ---------- renderer ----------
const canvas = $('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { showErr('This browser could not start 3D graphics (WebGL).'); throw e; }
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
setAnisotropy(Math.min(16, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
const maxDpr = Math.min(window.devicePixelRatio || 1, 3);
const phone = matchMedia('(pointer: coarse)').matches;
// sharp but smooth: 2x on phones (Sharpest gives the full screen ratio); the glow turns on only when there is spare speed
let pr = S.quality === 'fast' ? Math.min(maxDpr, 1.25) : S.quality === 'sharp' ? maxDpr : Math.min(maxDpr, 2);
let composer = null, bloom = null, useBloom = S.quality === 'sharp' || (S.quality === 'auto' && !phone);
function makeComposer() {
  try {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 0.86); composer.addPass(bloom); composer.addPass(new OutputPass());
  } catch (e) { console.warn('bloom off', e); composer = null; useBloom = false; }
}
makeComposer();
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  if (composer) { composer.setPixelRatio(pr); composer.setSize(w, h); }
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));
resize();

// ---------- sound, game, bodies ----------
const sound = new Sound(); sound.on = S.sound === '1';
let mode = 'menu';
let game, body, sim, vbody, tracker = null, stream = null, wake = null;
let players = 1, bodies = null, sims = null; // two players: the king (left of the picture) and the queen (right)
const hooks = {
  hud, banner, float: floatText, hint, msg,
  hurt: (d) => { const h = $('hurt'); h.style.boxShadow = `inset 0 0 120px ${20 + d * 3}px rgba(200,0,0,.55)`; setTimeout(() => { h.style.boxShadow = 'inset 0 0 120px 40px rgba(200,0,0,0)'; }, 220); if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) { /* ignore */ } },
  over: gameOver,
};
function makeGame() {
  if (game) { scene.clear(); }
  game = new Game(scene, camera, { players, diff: S.diff, swordHand: S.hand, quality: S.quality === 'fast' ? 'low' : S.quality === 'sharp' ? 'high' : (phone ? 'mid' : 'high'), sfx: sound, hooks });
  if (!envTex) { try { const pm = new THREE.PMREMGenerator(renderer); const es = new THREE.Scene(); es.add(game.world.sky.clone()); envTex = pm.fromScene(es, 0.03).texture; pm.dispose(); } catch (e) { envTex = null; } }
  scene.environment = envTex; scene.environmentIntensity = 0.55;
}
let envTex = null;
makeGame();
vbody = new VirtualBody({ swordHand: S.hand });

// ---------- start screen settings ----------
function seg(id, key, onChange) {
  const el = $(id); if (!el) return;
  const sync = () => el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === S[key]));
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S[key] = b.dataset.v; save(); sync(); syncAll(); if (onChange) onChange(S[key]); });
  sync(); segs.push(sync);
}
const segs = []; const syncAll = () => segs.forEach((f) => f());
seg('diffSeg', 'diff'); seg('handSeg', 'hand'); seg('qualSeg', 'quality', setQuality); seg('qualSeg2', 'quality', setQuality);
seg('soundSeg', 'sound', (v) => sound.setOn(v === '1')); seg('soundSeg2', 'sound', (v) => sound.setOn(v === '1'));
seg('trackSeg', 'track', (v) => { if (tracker) tracker.mode = v; });
function setQuality(q) { pr = q === 'fast' ? Math.min(maxDpr, 1.25) : q === 'sharp' ? maxDpr : Math.min(maxDpr, 2); useBloom = q === 'sharp' && !!composer; qualityCool = 3; resize(); }
$('best').textContent = S.best;

function show(id, on) { $(id).classList.toggle('show', on); }
function hudOn(on) { $('hud').classList.toggle('on', on); $('hud').classList.toggle('duo', on && players === 2); }

// ---------- modes ----------
$('goCam').onclick = () => startCamera(1);
$('goCam2').onclick = () => startCamera(2);
$('goDemo').onclick = () => startDemo(1);
$('goTouch').onclick = () => startTouch();
$('demoTag').onclick = () => toMenu();
$('pauseBtn').onclick = () => pause(true);
$('resume').onclick = () => pause(false);
$('quit').onclick = () => toMenu();
$('again').onclick = () => { show('over', false); begin(); };
$('menu').onclick = () => toMenu();
$('camBtn').onclick = $('togglePip').onclick = () => { S.pip = S.pip === '1' ? '0' : '1'; save(); $('pip').classList.toggle('off', S.pip !== '1' || mode !== 'camera'); };
$('recal').onclick = () => { for (const b of bodies || [body]) if (b) { b.calib = null; b.calibBuf = []; } pause(false); calibrating = true; $('calib').style.display = 'block'; };
$('fsBtn').onclick = () => {
  const d = document.documentElement; const req = d.requestFullscreen || d.webkitRequestFullscreen;
  if (req && !document.fullscreenElement) { const p = req.call(d); const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock(o.type.startsWith('landscape') ? 'landscape' : 'portrait').catch(() => {}); } catch (e) { /* not supported */ } }; if (p && p.then) p.then(lock).catch(() => {}); else lock(); } else if (document.exitFullscreen && document.fullscreenElement) document.exitFullscreen();
  else hint('On iPhone, use Share then Add to Home Screen to play without the Safari bars.');
};

let calibrating = false, calibT = 0;

// turning the phone (for example sideways for the TV) moves everyone in the picture, so measure the standing spot again
function onTurn() {
  setTimeout(resize, 300);
  if (mode !== 'camera') return;
  for (const b of bodies || [body]) if (b) { b.calib = null; b.calibBuf = []; }
  hint('Phone turned. Hold still for a moment while I find you again.');
}
if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', onTurn); else window.addEventListener('orientationchange', onTurn);

async function startCamera(n = 1) {
  players = n;
  showErr(''); sound.init(); sound.setOn(S.sound === '1');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { showErr(window.isSecureContext ? 'This browser cannot open the camera. Try Safari or Chrome.' : 'The camera only works when the game is opened from a secure (https) address.'); return; }
  show('start', false); show('loading', true); $('loadSteps').textContent = 'Opening the camera';
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } }, audio: false });
  } catch (e) {
    show('loading', false); show('start', true);
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') showErr('The camera was blocked. To allow it: in Safari, tap aA in the address bar, then Website Settings, then Camera: Allow. In Chrome, tap the icon left of the address, then Permissions, then Camera. If you opened this inside another app, open the game\'s own link in Safari or Chrome. You can also Watch a demo or Play with touch.');
    else if (n === 'NotFoundError' || n === 'OverconstrainedError') showErr('No front camera was found on this device.');
    else if (n === 'NotReadableError') showErr('Another app is using the camera. Close it and try again.');
    else showErr(`The camera could not start (${n || e}).`);
    return;
  }
  const v = $('cam'); v.srcObject = stream; v.muted = true; v.setAttribute('playsinline', ''); try { await v.play(); } catch (e) { /* will play on next tap */ }
  if (!tracker) {
    try {
      const { Tracker } = await import('./tracker.js');
      tracker = new Tracker(); tracker.mode = S.track;
      const got = await tracker.load((s) => { $('loadSteps').textContent = s; });
      if (!got.face) hint('Face tracking did not load, so face powers are off this time.');
    } catch (e) {
      tracker = null; stopCamera(); show('loading', false); show('start', true);
      showErr(`The body tracking could not start: ${e.message || e}. Check your internet connection and try again, or play with touch.`); return;
    }
  }
  await tracker.setPlayers(players);
  show('loading', false);
  mode = 'camera'; body = new BodyState({ swordHand: S.hand }); bodies = players === 2 ? [body, new BodyState({ swordHand: S.hand })] : null; calibT = 0;
  $('pip').classList.toggle('off', S.pip !== '1');
  $('calib').querySelector('h3').textContent = players === 2 ? 'Get ready, Maharaja and Maharani' : 'Get ready, Maharaja'; $('pipTag').textContent = players === 2 ? 'you both' : 'you';
  calibrating = true; $('calib').style.display = 'block'; $('calibTxt').textContent = players === 2 ? 'King on the left, queen on the right. Stand back, a little apart, so both of you are in the picture, then hold still.' : 'Stand back so your head, shoulders and both hands are in the picture, then hold still.';
  hudOn(true); requestWake();
  makeGame(); game.state = 'ready';
}

function startDemo(n = 1) {
  sound.init(); sound.setOn(S.sound === '1'); show('start', false); players = n;
  mode = 'demo'; body = new BodyState({ swordHand: S.hand }); sim = new SimPlayer({ swordHand: S.hand, shiftX: n === 2 ? 0.2 : 0 });
  bodies = n === 2 ? [body, new BodyState({ swordHand: S.hand })] : null; sims = n === 2 ? [sim, new SimPlayer({ swordHand: S.hand, shiftX: -0.2 })] : null;
  $('demoTag').style.display = 'block'; hudOn(true); makeGame(); begin();
}
function startTouch() {
  sound.init(); sound.setOn(S.sound === '1'); show('start', false); players = 1; bodies = null;
  mode = 'touch'; vbody = new VirtualBody({ swordHand: S.hand }); $('touch').classList.add('on'); hudOn(true); makeGame(); begin();
  hint('Drag to swing the sword, tap an enemy to shoot an arrow.');
}
function begin() { game.start(); requestWake(); }
function stopCamera() { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } }
function toMenu() {
  mode = 'menu'; stopCamera(); calibrating = false; $('calib').style.display = 'none';
  ['pause', 'over', 'loading'].forEach((o) => show(o, false)); show('start', true); hudOn(false); $('touch').classList.remove('on'); $('demoTag').style.display = 'none'; $('pip').classList.add('off');
  players = 1; bodies = null; sims = null;
  sound.music('off'); makeGame(); releaseWake(); $('best').textContent = S.best;
}
function pause(on) { if (!game || mode === 'menu') return; game.paused = on; show('pause', on); if (on) { sound.music('off'); $('perf').textContent = perfText(); } else sound.music(game.state === 'wave' ? (game.bossWave ? 'boss' : 'battle') : 'calm'); }
document.addEventListener('visibilitychange', () => { if (document.hidden && mode !== 'menu' && game && game.state !== 'over') pause(true); });
function gameOver(s) {
  const best = Math.max(S.best || 0, s.score); const isBest = s.score > (S.best || 0); S.best = best; save();
  $('overTitle').textContent = s.kingdoms >= 6 ? 'A legendary reign!' : 'The fort has fallen';
  $('overSub').textContent = `You held out against the ${s.reached}.`;
  const st = s.stats;
  $('overStats').innerHTML = [['Score', s.score + (isBest ? ' (new best)' : '')], ['Best', best], ['Enemies knocked out', s.kos], ['Kingdoms defeated', s.kingdoms], ['Sword hits', st.slashHits], ['Arrows', st.arrows], ['Knives', st.knives], ['Dodges and ducks', st.dodges], ['Roars', st.roars]]
    .map(([a, b]) => `<div class="stat"><span>${a}</span><b>${b}</b></div>`).join('');
  setTimeout(() => show('over', true), 1200);
}
async function requestWake() { try { if ('wakeLock' in navigator && !wake) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed */ } }
function releaseWake() { if (wake) { wake.release().catch(() => {}); wake = null; } }

// ---------- touch, mouse and keyboard ----------
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; vbody.point(e.clientX / innerWidth, e.clientY / innerHeight); });
canvas.addEventListener('pointermove', (e) => { if (mode === 'touch' && (down || e.pointerType === 'mouse')) vbody.point(e.clientX / innerWidth, e.clientY / innerHeight); });
canvas.addEventListener('pointerup', (e) => {
  if (!down || mode !== 'touch') { down = null; return; }
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const quick = performance.now() - down.t < 260;
  if (moved < 14 && quick) { // tap: shoot an arrow where you tapped
    const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
    const hand = game.king.L.hand.getWorldPosition(new THREE.Vector3());
    let target = null; let best = 1e9;
    for (const en of game.enemies) { if (en.dead) continue; const c = game.enemyCenter(en); const d = ray.ray.distanceToPoint(c); const lim = en.T.r + 0.9; if (d < lim && d < best) { best = d; target = c; } }
    if (!target) target = ray.ray.at(30, new THREE.Vector3());
    const dirW = target.sub(hand).normalize(); const inv = game.king.root.quaternion.clone().invert();
    const a = dirW.applyQuaternion(inv); vbody.arrowAt({ x: a.x, y: a.y, z: a.z });
  }
  down = null;
});
document.querySelectorAll('#touch .tbtn').forEach((b) => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture && b.setPointerCapture(e.pointerId); vbody.key(k, true); if (k === 'ArrowLeft') vbody.touchLat = -1; if (k === 'ArrowRight') vbody.touchLat = 1; if (k === 'ArrowUp') vbody.touchRun = true; if (k === 'ArrowDown') vbody.touchDuck = true; if (k === 'g') vbody.touchGuard = true; });
  const up = () => { vbody.key(k, false); if (k === 'ArrowLeft' || k === 'ArrowRight') vbody.touchLat = 0; if (k === 'ArrowUp') vbody.touchRun = false; if (k === 'ArrowDown') vbody.touchDuck = false; if (k === 'g') vbody.touchGuard = false; };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
});
window.addEventListener('keydown', (e) => { if (mode === 'touch') { vbody.key(e.key.length === 1 ? e.key.toLowerCase() : e.key, true); if (e.key === ' ') e.preventDefault(); } if (e.key === 'Escape' || e.key === 'p') pause(!game.paused); });
window.addEventListener('keyup', (e) => { if (mode === 'touch') vbody.key(e.key.length === 1 ? e.key.toLowerCase() : e.key, false); });

// ---------- HUD ----------
const chipIds = ['roar', 'smile', 'command', 'conch', 'hawk'];
let lastFace = null;
function hud(s) {
  $('hpb').firstElementChild.style.width = `${(s.hp / s.maxHp) * 100}%`; $('hpl').textContent = `Health ${Math.ceil(s.hp)}`;
  $('rageb').firstElementChild.style.width = `${s.rage}%`; $('rageb').classList.toggle('full', s.rage >= 100); $('ragel').textContent = s.rage >= 100 ? 'Rage full: roar for a Maha Roar!' : 'Rage';
  $('score').textContent = s.score.toLocaleString();
  $('combo').textContent = s.combo >= 2 ? `${s.combo} hits${s.mult > 1 ? ` · x${s.mult}` : ''}` : '';
  const moods = { calm: 'Calm', fierce: 'Fierce: sword on fire', roar: 'Roaring', joy: 'Smiling', surprise: 'Hawk eyes', conch: 'Puffing', noface: 'Face not seen' };
  $('mood').textContent = moods[s.mood] || '';
  $('kname').textContent = s.kingdom; $('wave').textContent = s.wave;
  for (const k of chipIds) { const el = $('c_' + k); const v = s.cds[k] || 0; el.querySelector('.cd').style.height = `${v * 100}%`; el.classList.toggle('ready', v <= 0); }
  $('kn').textContent = s.knives;
  const bb = $('bossbar'); if (s.boss) { bb.style.display = 'block'; $('bossname').textContent = s.boss.name; bb.querySelector('i').style.width = `${Math.max(0, s.boss.hp) * 100}%`; } else bb.style.display = 'none';
  $('hawk').style.opacity = s.hawk ? 1 : 0; $('fury').style.opacity = s.fury ? 1 : 0;
  lastFace = s.face;
  const bm = $('bowMeter'); if (s.bowState === 'drawing' || s.bowState === 'nocked') { bm.style.display = 'block'; bm.querySelector('i').style.width = `${Math.round(Math.max(s.bow, 0) * 100)}%`; bm.querySelector('.lbl').textContent = s.bowState === 'nocked' ? 'Arrow ready: pull one hand back' : s.bowSteady > 0.1 ? 'Hold still...' : 'Bow drawn: hold still to shoot'; } else bm.style.display = 'none';
  $('power').textContent = s.power ? `${s.power.name}: ${Math.ceil(s.power.t)} s` : `${5 - s.streak} more knockouts for a power`;
}
const pctx = $('portrait').getContext('2d');
function drawPortrait(F, fury) {
  const g = pctx, W = 128; g.clearRect(0, 0, W, W);
  const bg = g.createRadialGradient(64, 60, 10, 64, 64, 64); bg.addColorStop(0, fury ? '#ff8a3c' : '#a8532a'); bg.addColorStop(1, '#3b1608'); g.fillStyle = bg; g.fillRect(0, 0, W, W);
  const jaw = F ? F.jaw || 0 : 0, smile = F ? F.smile || 0 : 0, brow = F ? F.brow || 0 : 0, up = F ? F.browUp || 0 : 0, puff = F ? F.puff || 0 : 0;
  g.fillStyle = '#c68a5c'; g.beginPath(); g.ellipse(64, 74, 30 + puff * 6, 36 + jaw * 6, 0, 0, 7); g.fill();
  // turban
  g.fillStyle = '#f08a24'; g.beginPath(); g.ellipse(64, 44, 38, 22, 0, Math.PI, 0); g.fill(); g.fillRect(26, 40, 76, 10);
  g.fillStyle = '#a3121c'; g.fillRect(26, 46, 76, 5); g.fillStyle = '#d9a53a'; g.fillRect(26, 50, 76, 4);
  g.fillStyle = '#0f8a55'; g.beginPath(); g.arc(64, 44, 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 40); g.quadraticCurveTo(70, 14, 86, 12); g.stroke();
  // brows and eyes
  g.strokeStyle = '#2a1a12'; g.lineWidth = 4; const by = 66 - up * 8;
  g.beginPath(); g.moveTo(44, by - 2 + brow * 0); g.lineTo(58, by + brow * 6); g.moveTo(84, by - 2); g.lineTo(70, by + brow * 6); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(52, 73, 5, 3 + up * 3, 0, 0, 7); g.ellipse(76, 73, 5, 3 + up * 3, 0, 0, 7); g.fill();
  g.fillStyle = '#1b120c'; g.beginPath(); g.arc(52, 73, 2.2, 0, 7); g.arc(76, 73, 2.2, 0, 7); g.fill();
  // moustache and mouth
  g.fillStyle = '#2a1a12'; g.beginPath(); g.ellipse(56, 88, 10, 3.5, 0.25, 0, 7); g.ellipse(72, 88, 10, 3.5, -0.25, 0, 7); g.fill();
  g.fillStyle = '#5a1010'; g.beginPath(); g.ellipse(64, 97 + jaw * 3, 7 + smile * 7, 1.5 + jaw * 9, 0, 0, Math.PI * (smile > 0.3 && jaw < 0.3 ? 1 : 2)); g.fill();
}
let bannerT = null;
function banner(a, b, ms = 2600) {
  const el = $('banner'); el.querySelector('h2').textContent = a; el.querySelector('p').textContent = b || ''; el.classList.add('show');
  clearTimeout(bannerT); bannerT = setTimeout(() => el.classList.remove('show'), ms);
}
let hintT = null;
function hint(t) { const el = $('hint'); el.textContent = t; el.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => el.classList.remove('show'), 4800); }
let lastMsg = '';
function msg(t) { if (t === lastMsg) return; lastMsg = t; const el = $('msg'); el.textContent = t; el.style.display = t && !calibrating ? 'block' : 'none'; }
const floatsEl = $('floats'); const _p = new THREE.Vector3();
function floatText(text, pos, cls = 'pts') {
  if (floatsEl.childElementCount > 24) floatsEl.firstElementChild.remove();
  _p.copy(pos).project(camera); if (_p.z > 1) return;
  const d = document.createElement('div'); d.className = `fl ${cls}`; d.textContent = text;
  d.style.left = `${(_p.x * 0.5 + 0.5) * 100}%`; d.style.top = `${(-_p.y * 0.5 + 0.5) * 100}%`;
  floatsEl.appendChild(d); setTimeout(() => d.remove(), cls === 'alert' ? 950 : 1050);
}

// ---------- camera picture-in-picture skeleton ----------
const pipc = $('pipc'); const pg = pipc.getContext('2d');
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [0, 11], [0, 12]];
function drawPip(frame) {
  const W = pipc.clientWidth, H = pipc.clientHeight; if (!W) return;
  if (pipc.width !== W * 2) { pipc.width = W * 2; pipc.height = H * 2; }
  const v = $('cam'); const vw = v.videoWidth || 640, vh = v.videoHeight || 480; const sc = Math.max(W / vw, H / vh); const ox = (W - vw * sc) / 2, oy = (H - vh * sc) / 2;
  const P = (p) => [(W - (ox + p.x * vw * sc)) * 2, (oy + p.y * vh * sc) * 2];
  pg.clearRect(0, 0, pipc.width, pipc.height);
  if (frame && frame.poses) frame.poses.forEach((ps, i) => { if (!ps) return; const lm = ps.img; pg.strokeStyle = i ? 'rgba(255,140,200,.95)' : 'rgba(255,210,90,.9)'; pg.lineWidth = 4; pg.beginPath(); for (const [a, b] of BONES) { if ((lm[a].visibility ?? 1) < 0.4 || (lm[b].visibility ?? 1) < 0.4) continue; const A = P(lm[a]), B = P(lm[b]); pg.moveTo(...A); pg.lineTo(...B); } pg.stroke(); });
  if (frame && frame.hands) { pg.fillStyle = 'rgba(120,255,160,.9)'; for (const h of frame.hands) for (const i of [0, 5, 9, 13, 17, 8, 12]) { const [x, y] = P(h.img[i]); pg.fillRect(x - 3, y - 3, 6, 6); } }
}

// ---------- main loop ----------
let last = performance.now(), t = 0, fpsAcc = 0, fpsN = 0, fps = 60, lastPip = null, detMs = 0;
function perfText() { return `${Math.round(fps)} frames a second · sharpness ${pr.toFixed(2)}x${tracker ? ` · tracking ${tracker.ms.toFixed(0)} ms` : ''}`; }
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 1) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; autoQuality(); }
  let active = vbody;
  if (mode === 'camera' && tracker) {
    const f = tracker.detect($('cam'), now);
    if (bodies) { const parts = splitForTwo(f || {}, bodies); bodies.forEach((b, i) => b.update(parts[i], t, dt)); active = bodies; if (f && f.poses) { lastPip = lastPip || {}; lastPip.poses = parts.map((q) => q.poses && q.poses[0]); } }
    else { body.update(f || {}, t, dt); active = body; if (f && f.pose !== undefined) { lastPip = lastPip || {}; lastPip.poses = [f.pose]; } }
    if (f && f.hands) { lastPip = lastPip || {}; lastPip.hands = f.hands; }
    if (S.pip === '1') drawPip(lastPip);
    if (calibrating) {
      calibT += dt;
      if (bodies) {
        const [k, q] = bodies;
        const txt = !k.present && !q.present ? 'I cannot see you yet. King on the left, queen on the right, both in the picture.' : !k.present ? 'I can see the queen. King, step into the left side of the picture.' : !q.present ? 'I can see the king. Queen, step into the right side of the picture.' : 'Both of you, hold still for a moment...';
        $('calibTxt').textContent = txt;
        // start when both are measured, or after a while with one (the other can join later)
        if ((k.calib && q.calib) || ((k.calib || q.calib) && calibT > 12)) { calibrating = false; $('calib').style.display = 'none'; if (game.state === 'ready') begin(); else hint('Found you both. Fight on!'); }
      } else {
        const txt = !body.present ? 'I cannot see you yet. Stand back so your head, shoulders and hands are in the picture.' : 'Hold still for a moment...';
        $('calibTxt').textContent = txt;
        if (body.calib) { calibrating = false; $('calib').style.display = 'none'; if (game.state === 'ready') begin(); else hint('Centred. Fight on!'); }
      }
    }
  } else if (mode === 'demo' && sims) {
    sims.forEach((s, i) => { game.cur = game.heroes[i]; s.think(game, dt); s.step(dt); const f = s.frame(); if ((s.n = (s.n || 0) + 1) % 2) delete f.face; bodies[i].update(f, t, dt); }); game.cur = game.heroes[0]; active = bodies;
  } else if (mode === 'demo') {
    sim.think(game, dt); sim.step(dt); const f = sim.frame(); if ((sim.n = (sim.n || 0) + 1) % 2) delete f.face; body.update(f, t, dt); active = body;
  } else if (mode === 'touch') vbody.update(dt);
  else { vbody.update(dt); }
  if (mode === 'menu') { game.time += dt; game.king.pose(vbody.rig, { crouch: 0, speed: 0 }, dt, t); game.world.update(dt, t, game.king.root.position); menuCam(t); }
  else if (!calibrating || game.state !== 'ready') game.update(dt, active, t);
  else { const bs = Array.isArray(active) ? active : [active]; game.heroes.forEach((h, i) => h.king.pose((bs[i] || bs[0]).rig, { crouch: 0, speed: 0 }, dt, t)); game.updateCamera(dt); game.world.update(dt, t, game.heroes[0].king.root.position); }
  if (useBloom && composer) composer.render(); else renderer.render(scene, camera);
  if (mode !== 'menu') { renderFaceCam($('portrait'), game.heroes[0].king); if (game.heroes[1]) renderFaceCam($('portrait2'), game.heroes[1].king); }
}
// the king's face, filmed from the front and shown in the corner, so you can see your expressions on him
const faceCam = new THREE.PerspectiveCamera(20, 1, 0.05, 6); faceCam.layers.set(1);
const faceLight = new THREE.PointLight(0xfff0dd, 2.2, 3, 1.5); faceLight.layers.set(1);
const faceLayered = new WeakSet();
function renderFaceCam(el, k) {
  if (!el || !$('hud').classList.contains('on')) return;
  if (!faceLayered.has(k)) { faceLayered.add(k); k.head.traverse((o) => o.layers.enable(1)); scene.traverse((o) => { if (o.isLight) o.layers.enable(1); }); if (!faceLight.parent) scene.add(faceLight); faceLight.layers.set(1); }
  const r = el.getBoundingClientRect(); const b = 3;
  const hp = k.head.localToWorld(new THREE.Vector3(0, 0.1, 0)); const q = k.head.getWorldQuaternion(new THREE.Quaternion());
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  faceCam.position.copy(hp).addScaledVector(fwd, 0.95).addScaledVector(up, 0.06); faceCam.up.copy(up); faceCam.lookAt(hp.clone().addScaledVector(up, 0.03)); faceCam.updateProjectionMatrix(); faceLight.position.copy(faceCam.position).addScaledVector(up, 0.3);
  const x = r.left + b, y = window.innerHeight - r.bottom + b, w = r.width - 2 * b, h = r.height - 2 * b;
  const shadowAuto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h);
  renderer.setClearColor(0x3b1608, 1); const ac = renderer.autoClear; renderer.autoClear = false; renderer.clear(true, true, false);
  const bg = scene.background; scene.background = null; renderer.render(scene, faceCam); scene.background = bg;
  renderer.autoClear = ac; renderer.setScissorTest(false); renderer.setViewport(0, 0, window.innerWidth, window.innerHeight); renderer.shadowMap.autoUpdate = shadowAuto;
}
function menuCam(tt) {
  const a = tt * 0.12; const r = 6.5; camera.position.set(Math.sin(a) * r, 2.2 + Math.sin(tt * 0.3) * 0.3, Math.cos(a) * r); camera.lookAt(0, 1.4, 0);
}
let qualityCool = 4;
function autoQuality() {
  if (S.quality !== 'auto' || mode === 'menu') return;
  qualityCool--; if (qualityCool > 0) return;
  // keep the game smooth first (tracking runs in the same frames), then as sharp as the phone allows
  if (fps < 42) { if (useBloom) useBloom = false; else if (pr > 1.5) { pr = Math.max(1.5, pr - 0.25); resize(); } qualityCool = 1; }
  else if (fps > 57) { if (pr < Math.min(maxDpr, 2)) { pr = Math.min(Math.min(maxDpr, 2), pr + 0.25); resize(); qualityCool = 3; } else if (!useBloom && composer && fps > 58) { useBloom = true; qualityCool = 4; } }
  if (tracker && mode === 'camera' && S.track === 'balanced' && tracker.ms < 14 && fps > 50) tracker.mode = 'full';
  else if (tracker && tracker.mode === 'full' && fps < 35) tracker.mode = 'balanced';
}
requestAnimationFrame(loop);
// test hook: fast-forward the battle without drawing (used by automated tests only)
window.__kd = { get game() { return game; }, get mode() { return mode; }, advance(sec) { const dt = 1 / 30; for (let i = 0; i < sec * 30; i++) { t += dt; let a = vbody; if (mode === 'demo' && sims) { sims.forEach((s, k) => { game.cur = game.heroes[k]; s.think(game, dt); s.step(dt); bodies[k].update(s.frame(), t, dt); }); game.cur = game.heroes[0]; a = bodies; } else if (mode === 'demo') { sim.think(game, dt); sim.step(dt); body.update(sim.frame(), t, dt); a = body; } game.update(dt, a, t); } }, demo2() { startDemo(2); } };
if (location.hash === '#demo2') setTimeout(() => startDemo(2), 300);
