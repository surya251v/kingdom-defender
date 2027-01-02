// Rampart Rush: start-up, the render loop, camera play, touch and keys, the screens and the picture quality.
import * as THREE from 'three';
import { Game, Bot, LANE_W } from './game.js';
import { World } from './world.js';
import { Runner, Tiger } from './actors.js';
import { Sound } from './audio.js';
import { Motion } from './motion.js';
import * as TX from './textures.js';

const $ = (id) => document.getElementById(id);
const KEY = 'rampartRush.v1';
const S = Object.assign({ diff: 'normal', quality: 'auto', sound: '1', pip: '1', best: 0, bestCoins: 0, day: '', today: { secs: 0, jumps: 0, squats: 0, steps: 0, kcal: 0, runs: 0 } }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } };
const todayKey = () => new Date().toDateString();
if (S.day !== todayKey()) { S.day = todayKey(); S.today = { secs: 0, jumps: 0, squats: 0, steps: 0, kcal: 0, runs: 0 }; }
const params = new URLSearchParams(location.search);
const DTMAX = Math.min(0.25, +params.get('dtmax') || 0.05); // tests on slow machines can step further per frame

// ------------------------------------------------------------------ renderer and quality
const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
TX.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const maxDpr = Math.min(window.devicePixelRatio || 1, 3);
let pr = 1, shadows = true, fpsGood = 0;
function applyQuality(q = S.quality) {
  if (q === 'hd') { pr = Math.min(maxDpr, 2.5); setShadows(true); }
  else if (q === 'fast') { pr = Math.min(maxDpr, 1); setShadows(false); }
  else { pr = Math.min(maxDpr, isPhone ? 1.75 : 2); setShadows(true); }
  resize();
}
function setShadows(on) {
  if (shadows === on) return; shadows = on; renderer.shadowMap.enabled = on; sun.castShadow = on; blobShadow.visible = !on;
  scene.traverse((o) => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => (m.needsUpdate = true)); } });
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1500);
const hemi = new THREE.HemisphereLight(0xffe6c8, 0x6a4a34, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd3a0, 2.7); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 14; sc.bottom = -6; sc.near = 1; sc.far = 80; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xffb08a, 0.6); fill.position.set(8, 6, -20); scene.add(fill);

const world = new World(scene, {});
world.makeEnv(renderer);
const runner = new Runner(); scene.add(runner.root);
const tiger = new Tiger(); scene.add(tiger.root);
const blobShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: TX.blob(), transparent: true, depthWrite: false })); blobShadow.rotation.x = -Math.PI / 2; blobShadow.visible = false; scene.add(blobShadow);
const sound = new Sound(); sound.on = S.sound === '1';

const appEl = $('app');
function resize() {
  const w = appEl.clientWidth || window.innerWidth, h = appEl.clientHeight || window.innerHeight; renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  camera.aspect = w / h; baseFov = w >= h ? 60 : 78; camera.updateProjectionMatrix();
}
let baseFov = 60;
// phones report their new size a little late after turning, so look again a few times
let wasWide = null;
function onSize() { resize(); const wide = appEl.clientWidth > appEl.clientHeight; if (wasWide !== null && wide !== wasWide) onTurn(); wasWide = wide; paintRotate(); }
function soon() { onSize(); for (const ms of [120, 350, 800]) setTimeout(onSize, ms); }
window.addEventListener('resize', soon); if (window.visualViewport) window.visualViewport.addEventListener('resize', soon);
window.addEventListener('orientationchange', soon); if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', soon);
if (window.ResizeObserver) new ResizeObserver(onSize).observe(appEl);
applyQuality();

// ------------------------------------------------------------------ game state
let mode = 'attract'; // attract (behind the menu), demo, touch, camera
let game = new Game({ difficulty: 'normal', seed: 12345 }); let bot = new Bot(game, 0.25); game.start();
let paused = false, turnPause = false, resumeT = 0, countdown = 0, runT = 0, overT = 0, shake = 0, tigerX = 0, tigerBack = 30, lastStepCount = 0, footPh = 0;
let motion = null, tracker = null, stream = null, lastLm = null, calibrating = false, lostT = 0;

function newGame(m) {
  mode = m; game = new Game({ difficulty: S.diff, camera: m === 'camera' });
  bot = m === 'demo' || m === 'attract' ? new Bot(game, 0.25) : null;
  tigerBack = 30; overT = 0; shake = 0; runner.cheer = 0; lastStepCount = motion ? motion.steps : 0;
  show('over', false); show('pause', false); paused = false;
  $('work').classList.toggle('hide', m !== 'camera'); $('runMeter').classList.toggle('hide', m !== 'camera');
  $('hud').classList.toggle('hide', m === 'attract'); ['pauseBtn'].forEach((b) => $(b).classList.toggle('hide', m === 'attract'));
  $('camBtn').classList.toggle('hide', m !== 'camera');
  if (m === 'camera') { countdown = 0; } else if (m === 'attract') game.start(); else startCountdown();
  sound.music(m !== 'attract', 118);
}
function startCountdown() { countdown = 3; $('count').textContent = '3'; $('count').classList.remove('hide'); }

function show(id, on) { $(id).classList.toggle('hide', !on); if (id === 'calib') { $('pip').classList.toggle('big', on); if (on) $('pip').classList.remove('off'); } }
let hintT = 0; function hint(txt, secs = 3) { $('hint').textContent = txt; $('hint').classList.add('on'); hintT = secs; }
let toastT = 0; function toast(txt, secs = 1.2) { $('toast').textContent = txt; $('toast').classList.add('on'); toastT = secs; }

// ------------------------------------------------------------------ menu
function seg(id, key, onChange) {
  const el = $(id); const paint = () => el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === S[key]));
  el.querySelectorAll('button').forEach((b) => (b.onclick = () => { S[key] = b.dataset.v; save(); paint(); onChange && onChange(b.dataset.v); })); paint();
}
seg('diffSeg', 'diff'); seg('qualSeg', 'quality', (v) => applyQuality(v)); seg('sndSeg', 'sound', (v) => { sound.init(); sound.setOn(v === '1'); });
function fmtTime(s) { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function paintMenu() {
  $('bestLine').textContent = S.best ? `Best score ${S.best.toLocaleString()} · most coins ${S.bestCoins}` : '';
  const d = S.today; $('today').textContent = d.runs ? `Today: ${fmtTime(d.secs)} running, ${d.jumps} jumps, ${d.squats} squats, about ${Math.round(d.kcal)} kcal (a rough estimate).` : '';
}
paintMenu();
$('startTouch').onclick = () => { sound.init(); goFull(); show('menu', false); newGame('touch'); };
$('startDemo').onclick = () => { sound.init(); show('menu', false); newGame('demo'); hint('This is a demo. Tap anywhere for the menu.', 4); };
$('startCam').onclick = () => { sound.init(); goFull(); startCamera(); if (isIOS && !standalone && !S.iosTipSeen) { S.iosTipSeen = 1; save(); setTimeout(() => hint('Tip: for a full screen with no Safari bars, tap ⛶ at the top right.', 6), 2500); } };
$('pauseBtn').onclick = () => setPause(true);
$('resume').onclick = () => setPause(false);
$('quit').onclick = () => toMenu();
$('toMenu').onclick = () => toMenu();
$('again').onclick = () => { show('over', false); if (mode === 'camera') { newGame('camera'); calibrating = false; startCountdown(); } else newGame(mode === 'demo' ? 'demo' : 'touch'); };
$('recal').onclick = () => { if (motion) { motion.reset(); lastStepCount = 0; calibrating = true; show('calib', true); } setPause(false); };
$('camBtn').onclick = () => { S.pip = S.pip === '1' ? '0' : '1'; save(); $('pip').classList.toggle('off', S.pip !== '1'); };
// iPhone Safari has no full screen for web pages: show how to hide its bars, or open it from the Home Screen
const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
const canFull = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && !/iPhone|iPod/i.test(navigator.userAgent);
if (standalone) $('fsBtn').classList.add('hide');
function iosTip() { const hold = (mode === 'touch' || mode === 'camera') && game.state !== 'over' && !paused; if (hold) { paused = true; sound.music(false); } show('iosTip', true); $('iosTip').dataset.resume = hold ? '1' : ''; }
$('iosClose').onclick = () => { show('iosTip', false); if ($('iosTip').dataset.resume) { paused = false; sound.music(true); } };
$('fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (canFull) goFull(); else iosTip(); };
function setPause(on) { if (mode === 'attract' || game.state === 'over' || turnPause) return; paused = on; show('pause', on); sound.music(!on && mode !== 'attract'); }
function toMenu() { turnPause = false; resumeT = 0; stopCamera(); show('calib', false); $('count').classList.add('hide'); show('menu', true); paintMenu(); newGame('attract'); }
function goFull() {
  const d = document.documentElement; const req = d.requestFullscreen || d.webkitRequestFullscreen;
  const lockNow = () => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* not allowed */ } };
  if (document.fullscreenElement || document.webkitFullscreenElement) { lockNow(); return true; }
  if (!req) return false;
  try { const p = req.call(d, { navigationUI: 'hide' }); const lock = () => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* not allowed */ } }; if (p && p.then) p.then(lock).catch(() => {}); else lock(); return true; } catch (e) { return false; }
}
let wake = null; async function keepAwake() { try { if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* fine */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (mode === 'camera' || mode === 'touch')) keepAwake(); else if (document.visibilityState === 'hidden' && mode !== 'attract' && mode !== 'demo') setPause(true); });

// ------------------------------------------------------------------ camera play
async function startCamera() {
  $('err').textContent = '';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('err').textContent = window.isSecureContext ? 'This browser cannot open the camera. Try Chrome or Safari.' : 'The camera only works from a secure (https) address.'; return; }
  show('menu', false); show('loading', true); $('loadTxt').textContent = 'Opening the camera';
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } }, audio: false }); }
  catch (e) {
    show('loading', false); show('menu', true); const n = e && e.name;
    $('err').textContent = n === 'NotAllowedError' || n === 'SecurityError' ? 'The camera was blocked. Allow the camera for this site in the browser settings, then try again. You can also play with touch.' : n === 'NotReadableError' ? 'Another app is using the camera. Close it and try again.' : `The camera could not start (${n || e}).`;
    return;
  }
  const v = $('cam'); v.srcObject = stream; try { await v.play(); } catch (e) { /* plays on the next tap */ }
  if (!tracker) {
    try { const { Tracker } = await import('./tracker.js'); tracker = new Tracker(); await tracker.load((s) => ($('loadTxt').textContent = s)); }
    catch (e) { tracker = null; stopCamera(); show('loading', false); show('menu', true); $('err').textContent = `Body tracking could not start: ${e.message || e}. Check the internet connection, or play with touch.`; return; }
  }
  show('loading', false); motion = new Motion(); newGame('camera'); calibrating = true; show('calib', true);
  $('pip').classList.toggle('off', S.pip !== '1'); keepAwake();
}
function stopCamera() { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } $('pip').classList.add('off'); calibrating = false; motion = null; lastLm = null; }
// turning the phone moves you in the picture, so find the standing spot again
// the game pauses, finds you again, then counts you back in
function onTurn() {
  if (mode !== 'camera' || !motion) return;
  motion.reset(); lastStepCount = 0; calibrating = true; show('calib', true);
  $('calibHead').textContent = 'Phone turned'; if (game.state === 'run') { paused = true; turnPause = true; sound.music(false); }
}
function paintRotate() {
  const tall = appEl.clientHeight > appEl.clientWidth * 1.05; const busy = typeof game !== 'undefined' && game.state === 'run' && !paused && !calibrating && mode !== 'attract';
  const on = tall && (isPhone || params.has('phone')) && !busy;
  $('rotate').classList.toggle('hide', !on);
}
$('rotateBtn').onclick = () => { sound.init(); if (!canFull && isIOS && !standalone) { hint('Turn the phone sideways. If it does not turn, open Control Center and switch off Rotation Lock. For full screen, tap ⛶.', 7); return; } if (!goFull()) hint(/iPhone|iPad/i.test(navigator.userAgent) ? 'Turn the phone sideways. If the screen does not turn, open Control Center and switch off Rotation Lock.' : 'Turn the phone sideways. If the screen does not turn, switch on Auto-rotate in the quick settings.', 6); };

const pipc = $('pipc'), pctx = pipc.getContext('2d');
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function drawPip(lm) {
  const w = pipc.clientWidth * 2, h = pipc.clientHeight * 2; if (pipc.width !== w) { pipc.width = w; pipc.height = h; }
  pctx.clearRect(0, 0, w, h);
  if (calibrating) { // the box to stand in: head at the top, knees near the bottom
    const f = motion ? motion.view.frame : 'none'; const good = f === 'full'; pctx.setLineDash([14, 10]); pctx.lineWidth = 5;
    pctx.strokeStyle = good ? 'rgba(120,255,170,.95)' : lm ? 'rgba(255,200,80,.95)' : 'rgba(255,120,90,.95)';
    const bw = w * 0.36, bx = (w - bw) / 2; pctx.strokeRect(bx, h * 0.05, bw, h * 0.9); pctx.setLineDash([]);
    pctx.fillStyle = 'rgba(0,0,0,.55)'; pctx.fillRect(0, h - 44, w, 44); pctx.fillStyle = '#fff'; pctx.font = 'bold 26px sans-serif'; pctx.textAlign = 'center';
    pctx.fillText(!lm ? 'Nobody in view' : good ? 'Perfect, hold still' : f === 'hips' ? 'A bit further back' : 'Step back: knees in the box', w / 2, h - 13);
  }
  if (!lm) return; const v = $('cam'); const va = v.videoWidth / v.videoHeight || 4 / 3, ca = w / h;
  // the preview crops the video to fill the box, so map the same way
  let sx = w, sy = h, ox = 0, oy = 0; if (va > ca) { sx = h * va; ox = (w - sx) / 2; } else { sy = w / va; oy = (h - sy) / 2; }
  const P = (i) => [ox + (1 - lm[i].x) * sx, oy + lm[i].y * sy];
  pctx.lineWidth = 4; pctx.strokeStyle = motion && motion.cal ? 'rgba(120,255,170,.9)' : 'rgba(255,220,120,.9)'; pctx.lineCap = 'round';
  for (const [a, b] of BONES) { if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue; const A = P(a), B = P(b); pctx.beginPath(); pctx.moveTo(A[0], A[1]); pctx.lineTo(B[0], B[1]); pctx.stroke(); }
}

function cameraStep(t, dt) {
  if (!tracker || !motion) return;
  const v = $('cam'); const lm = tracker.detect(v, performance.now());
  if (lm === undefined) { if (!motion.present) game.setRun(0.6); return; }
  lastLm = lm; const aspect = (v.videoWidth / v.videoHeight) || 4 / 3;
  motion.update(lm, t, aspect); if (S.pip === '1' || calibrating) drawPip(lm);
  const evs = motion.take();
  if (calibrating) {
    const p = motion.calibProgress; $('ring').style.background = `conic-gradient(var(--gold) ${p * 360}deg, rgba(255,255,255,.12) 0deg)`;
    const f = motion.view.frame; const waited = motion.calStart != null ? t - motion.calStart : 0;
    $('calibTxt').textContent = !lm ? 'I can\'t see anyone yet. Prop the phone up sideways at about waist height, facing you, and step into the picture.'
      : f === 'full' ? 'Great, now hold still for a moment.'
      : waited > 3.5 ? 'Hold still: I\'ll follow your head and shoulders. Stepping back until your knees are in the box works even better.'
      : f === 'hips' ? 'A little further back, so your knees fit in the box too.' : 'Step back until your head to your knees fit inside the box on the camera picture.';
    if (evs.includes('calibrated')) { calibrating = false; show('calib', false); $('pip').classList.remove('big'); $('pip').classList.toggle('off', S.pip !== '1'); if (motion.cal && (motion.cal.frame === 'upper' || motion.cal.frame === 'head')) setTimeout(() => hint('Playing from your head and shoulders. Jump and bend clearly; stepping back so your knees show works best.', 5), 3500); $('calibHead').textContent = 'Stand where I can see you'; sound.cheer(); if (game.state === 'ready') startCountdown(); else if (turnPause) { resumeT = 3; $('count').textContent = '3'; $('count').classList.remove('hide'); } }
    return;
  }
  if (countdown > 0 || game.state !== 'run' || paused) return;
  for (const e of evs) { game.countMove(e); if (e === 'jump') game.jump(); else if (e === 'duck') game.duck(true); else if (e === 'left') game.left(); else if (e === 'right') game.right(); }
  if (!motion.ducking) game.release();
  if (motion.steps > lastStepCount) { game.addStep(motion.steps - lastStepCount); lastStepCount = motion.steps; }
  if (motion.present) { game.setRun(motion.run); lostT = 0; } else { game.setRun(0.6); lostT += dt; if (lostT > 1.2 && hintT <= 0) hint('I can\'t see you. Step back into the picture.', 2); }
}

// ------------------------------------------------------------------ touch and keys
let touch0 = null;
canvas.addEventListener('pointerdown', (e) => { touch0 = { x: e.clientX, y: e.clientY, t: performance.now() }; if (mode === 'demo') toMenu(); });
canvas.addEventListener('pointerup', (e) => {
  if (!touch0 || mode !== 'touch') return; const dx = e.clientX - touch0.x, dy = e.clientY - touch0.y; touch0 = null;
  const m = Math.max(Math.abs(dx), Math.abs(dy)); if (m < 24) { game.jump(); return; }
  if (Math.abs(dx) > Math.abs(dy)) dx < 0 ? game.left() : game.right(); else dy < 0 ? game.jump() : game.duck(false);
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return; const k = e.key;
  if (k === 'Escape' || k === 'p') { setPause(!paused); return; }
  if (mode !== 'touch' && mode !== 'camera') return;
  if (k === 'ArrowLeft' || k === 'a') game.left(); else if (k === 'ArrowRight' || k === 'd') game.right();
  else if (k === 'ArrowUp' || k === 'w' || k === ' ') game.jump(); else if (k === 'ArrowDown' || k === 's') game.duck(true);
});
window.addEventListener('keyup', (e) => { if (e.key === 'ArrowDown' || e.key === 's') game.release(); });

// ------------------------------------------------------------------ events from the game
const CHEERS = ['Lovely running!', 'Great rhythm!', 'Keep it up!', 'Nice form!', 'Smooth!'];
function handleEvents() {
  const p = game.p; const Z = -p.dist;
  for (const e of game.takeEvents()) {
    if (e.type === 'coin') { sound.coin(); world.burst(e.c.lane * LANE_W, e.c.y, -e.c.z, 4); if (e.streak && e.streak % 25 === 0) toast(`${e.streak} coins in a row!`); }
    else if (e.type === 'gem') { sound.gem(); world.burst(e.c.lane * LANE_W, e.c.y, -e.c.z, 10); toast('Emerald! +50'); }
    else if (e.type === 'jump') sound.jump();
    else if (e.type === 'land') { sound.land(); world.burst(p.x, 0.1, Z, 5, true); }
    else if (e.type === 'slide') sound.slide();
    else if (e.type === 'lane') sound.lane();
    else if (e.type === 'bump') sound.bump();
    else if (e.type === 'hit') { sound.hit(); shake = 0.45; tiger.roar = 1; $('hurt').style.boxShadow = 'inset 0 0 140px 50px rgba(200,20,0,.55)'; setTimeout(() => ($('hurt').style.boxShadow = ''), 260); if (game.state === 'run') toast(e.kind === 'gap' ? 'Whoa! Scrambled back up!' : 'Ouch! The tiger is gaining!'); }
    else if (e.type === 'keepRunning') { hint('Keep running on the spot, the tiger is catching up!', 2.5); sound.growl(); }
    else if (e.type === 'cleared' && mode === 'camera' && Math.random() < 0.12) toast(CHEERS[(Math.random() * CHEERS.length) | 0], 0.9);
    else if (e.type === 'over') { sound.music(false); if (e.reason === 'fell') sound.splash(); else sound.roar(); sound.over(); overT = 1.4; }
  }
}

function finish() {
  const g = game, w = g.work, camera = mode === 'camera';
  $('overTitle').textContent = g.overReason === 'fell' ? 'Splash! Into the lake.' : 'The tiger caught you!';
  const sc = g.score; const newBest = sc > S.best && mode !== 'demo';
  $('overSub').textContent = newBest ? 'A new best score!' : S.best ? `Best score ${S.best.toLocaleString()}` : '';
  $('oScore').textContent = sc.toLocaleString(); $('oDist').textContent = `${Math.floor(g.p.dist).toLocaleString()} m`; $('oCoins').textContent = g.coins + (g.gems ? ` + ${g.gems}💎` : '');
  $('oWork').classList.toggle('hide', !camera);
  if (camera) {
    const k = g.kcal(); $('oTime').textContent = fmtTime(w.activeTime); $('oJumps').textContent = w.jumps; $('oSquats').textContent = w.ducks; $('oSteps').textContent = w.steps.toLocaleString();
    $('oKcal').textContent = `About ${Math.max(1, Math.round(k))} kcal burned. This is a rough estimate; the real number depends on your body and how hard you moved.`;
    $('oCheer').textContent = w.activeTime > 240 ? 'That was a proper workout. Have some water and catch your breath before the next run.' : w.activeTime > 90 ? 'Nice work! A few runs like that make a great daily habit.' : 'A good warm up. Go at your own pace and rest whenever you like.';
    const d = S.today; d.secs += w.activeTime; d.jumps += w.jumps; d.squats += w.ducks; d.steps += w.steps; d.kcal += k; d.runs++;
  }
  if (newBest) S.best = sc; if (mode !== 'demo') S.bestCoins = Math.max(S.bestCoins, g.coins); save();
  show('over', true);
}

// ------------------------------------------------------------------ main loop
let frameN = 0, last = performance.now(), T = 0, fpsAcc = 0, fpsN = 0, fps = 60, lastScore = -1, lastPrompt = '';
const camPos = new THREE.Vector3(0, 3, 6), camLook = new THREE.Vector3(0, 1.2, -10);
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(DTMAX, (now - last) / 1000); last = now; T += dt;
  fpsAcc += dt; fpsN++; if (fpsAcc >= 1) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; autoQuality(); if (params.has('stats')) $('stats').textContent = `${fps.toFixed(0)} fps · ${pr.toFixed(2)}x · ${shadows ? 'shadows' : 'no shadows'}${tracker ? ` · tracking ${tracker.ms.toFixed(0)} ms ${tracker.delegate}` : ''} · ${renderer.info.render.calls} calls`; }
  if (mode === 'camera') cameraStep(T, dt);
  if (resumeT > 0) { // counting back in after the phone was turned
    const b4 = Math.ceil(resumeT); resumeT -= dt; const af = Math.ceil(resumeT);
    if (af !== b4) { $('count').textContent = af > 0 ? String(af) : 'Go!'; sound.beep(af <= 0); }
    if (resumeT <= 0) { resumeT = 0; paused = false; turnPause = false; sound.music(true); setTimeout(() => $('count').classList.add('hide'), 500); }
  }
  if (!paused) {
    if (countdown > 0) {
      const before = Math.ceil(countdown); countdown -= dt; const after = Math.ceil(countdown);
      if (after !== before) { $('count').textContent = after > 0 ? String(after) : 'Run!'; if (after > 0) sound.beep(false); }
      if (countdown <= 0 && game.state === 'ready') { game.start(); sound.beep(true); countdown = 0.0001; runT = 0.7; }
    }
    if (runT > 0) { runT -= dt; if (runT <= 0) { countdown = 0; $('count').classList.add('hide'); } }
    if (countdown <= 0 && game.state === 'ready' && mode !== 'camera' && mode !== 'touch' && mode !== 'demo') game.start();
    for (let rem = dt; rem > 1e-6;) { const h = Math.min(0.04, rem); rem -= h; if (bot) bot.update(h); game.step(h); } // small steps so slow frames play fair
    if (mode === 'attract' && game.state === 'over') newGame('attract');
    handleEvents();
    if (game.state === 'over' && game.overReason === 'fell') { game.p.y = Math.max(-15, game.p.y - dt * (4 + (1.4 - overT) * 14)); }
    if (overT > 0) { overT -= dt; if (overT <= 0) { if (mode === 'demo') newGame('demo'); else finish(); } }
  }
  const p = game.p, v = game.state === 'run' ? (game.curV || game.speed) : 0;
  runner.update(p, v, paused ? 0 : dt, T, game.state === 'run' ? 'run' : game.state === 'over' ? 'over' : 'idle');
  // footsteps in time with the stride
  if (game.state === 'run' && !p.air && p.slide <= 0 && !paused) { const ph = Math.floor(runner.phase / Math.PI); if (ph !== footPh) { footPh = ph; sound.foot(0.8); } }
  // the tiger: close behind when you stumble, far back when you run well
  const ch = game.chase; const wantBack = game.state === 'over' && game.overReason === 'caught' ? 0.6 : ch < 0.62 ? 1.7 + ch * 7 : 6 + (ch - 0.62) * 60;
  tigerBack += (wantBack - tigerBack) * Math.min(1, dt * 2.5); const tx = game.state === 'over' ? p.x : p.x + (p.x > 0.5 ? -1.1 : 1.1); tigerX += (tx - tigerX) * Math.min(1, dt * 3); // a little to one side so you can still see the runner
  tiger.update(tigerX, -p.dist + tigerBack, v, paused ? 0 : dt, T, tigerBack < 9);
  if (game.state === 'over' && game.overReason === 'caught') tiger.root.position.y = Math.max(0, Math.sin(Math.min(1, (1.4 - overT) / 0.5) * Math.PI) * 1.2);
  else tiger.root.position.y = 0;
  blobShadow.position.set(p.x, 0.02, -p.dist); blobShadow.scale.setScalar(Math.max(0.4, 1 - p.y * 0.2)); blobShadow.visible = !shadows && p.y > -0.5;
  // camera follows behind and above
  const fov = baseFov + Math.min(10, Math.max(0, (v - 10) * 0.55)); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix(); }
  const py = Math.max(p.y, game.state === 'over' && game.overReason === 'fell' ? p.y : 0);
  camPos.set(p.x * 0.55, 3.1 + Math.max(0, py) * 0.35 + (py < 0 ? py * 0.3 : 0), -p.dist + 5.8);
  camLook.set(p.x * 0.35, 1.25 + Math.max(0, py) * 0.3, -p.dist - 10);
  camera.position.lerp(camPos, Math.min(1, dt * 7)); if (camera.position.z < camPos.z - 3 || camera.position.z > camPos.z + 3) camera.position.copy(camPos);
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * shake * 0.5; camera.position.y += (Math.random() - 0.5) * shake * 0.5; }
  camera.lookAt(camLook);
  sun.position.set(p.x - 14, 22, -p.dist + 16); sun.target.position.set(p.x, 0, -p.dist - 4);
  world.update(game, camera, T, paused ? 0 : dt);
  sound.setWind && sound.ctx && sound.setWind(v); sound.setTempo(112 + Math.min(1, (game.speed - 9) / 16) * 26);
  hud(dt); if ((frameN = (frameN + 1) % 20) === 0) paintRotate();
  renderer.render(scene, camera);
}

function hud(dt) {
  if (mode === 'attract') return; const g = game;
  const sc = g.score; if (sc !== lastScore) { lastScore = sc; $('score').textContent = sc.toLocaleString(); $('sub').textContent = `🪙 ${g.coins}${g.gems ? ` · 💎 ${g.gems}` : ''} · ${Math.floor(g.p.dist).toLocaleString()} m`; }
  const close = g.state === 'run' && g.chase < 0.75; $('chase').classList.toggle('on', close); if (close) $('chaseBar').style.width = `${Math.round((1 - g.chase) * 100)}%`;
  // what to do next, in big letters
  let pr = ''; if (g.state === 'run' && countdown <= 0) { const a = g.nextAction(mode === 'camera' ? 1.5 : 1.0); if (a && !(a.act === 'jump' && g.p.air) && !(a.act === 'duck' && g.p.slide > 0)) pr = a.act === 'jump' ? 'JUMP!' : a.act === 'duck' ? 'DUCK!' : a.dir < 0 ? '⬅ LEAN LEFT' : 'LEAN RIGHT ➡'; }
  if (pr !== lastPrompt) { lastPrompt = pr; const el = $('prompt'); el.classList.remove('on'); if (pr) { el.textContent = pr; void el.offsetWidth; el.classList.add('on'); if (mode === 'camera') sound.cue(); } }
  if (mode === 'camera') {
    const w = g.work; $('wTime').textContent = fmtTime(w.activeTime); $('wSteps').textContent = w.steps; $('wJumps').textContent = w.jumps; $('wSquats').textContent = w.ducks; $('wKcal').textContent = Math.round(g.kcal());
    $('runBar').style.width = `${Math.round(g.run * 100)}%`; $('runLbl').textContent = !motion || !motion.present ? 'Step into the picture' : g.run > 0.7 ? 'Great pace!' : g.run > 0.3 ? 'Run a bit faster' : 'Run on the spot!';
  }
  if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').classList.remove('on'); }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
}

function autoQuality() {
  if (S.quality !== 'auto' || mode === 'attract' && T < 3) return;
  if (fps < 46) { fpsGood = 0; if (pr > 1.25) { pr = Math.max(1.25, pr - 0.25); resize(); } else if (shadows) setShadows(false); else if (pr > 1) { pr = 1; resize(); } }
  else if (fps > 57) { fpsGood++; if (fpsGood >= 4) { fpsGood = 0; const cap = Math.min(maxDpr, 2); if (pr < cap) { pr = Math.min(cap, pr + 0.25); resize(); } } }
  else fpsGood = 0;
}

if (params.get('mode') === 'demo') { show('menu', false); newGame('demo'); }
else if (params.get('mode') === 'touch') { show('menu', false); newGame('touch'); }
requestAnimationFrame(frame);
window.__rr = { scene, world, get game() { return game; }, get T() { return T; }, get countdown() { return countdown; }, get mode() { return mode; }, get fps() { return fps; }, get pr() { return pr; }, renderer, newGame, setPause, get state() { return { paused, turnPause, calibrating, resumeT, countdown }; }, get motion() { return motion; },
  stubCamera(fn) { motion = new Motion(); tracker = { detect: () => fn(performance.now() / 1000), ms: 0, delegate: 'test' }; newGame('camera'); calibrating = true; show('calib', true); } }; // for tests only
