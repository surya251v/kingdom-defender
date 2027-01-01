// Touch, mouse and keyboard control, for playing without a camera (and inside pages that block it).
import { v3, vnorm } from './pose.js';

export class VirtualBody {
  constructor(opts = {}) {
    this.o = { swordHand: 'R', ...opts };
    this.present = true; this.events = []; this.guard = false;
    this.face = { vis: true, fierce: 0, mood: 'calm', jaw: 0, smile: 0, brow: 0, browUp: 0, wide: 0, puff: 0 };
    this.bow = { state: 'idle', power: 0, aim: v3(0, 0, -1), bowHand: 'L' };
    this.root = { crouch: 0, lateral: 0, run: 0, turn: 0 };
    this.keys = {}; this.ptr = null; this.aim = { x: 0.6, y: 0.35 };
    this.rig = { upL: v3(-0.2, -1, -0.3), foL: v3(0, -0.6, -1), upR: v3(0.3, -0.7, -0.6), foR: v3(0.1, 0.2, -1), spine: v3(0, 1, 0), shoulders: v3(1, 0, 0), headF: v3(0, 0, -1), thL: null, thR: null, shL: null, shR: null, stickL: v3(0, 1, -0.3), stickR: v3(0, 0.7, -0.7) };
    this.lean = 0; this.crouchT = 0; this.furyT = 0;
  }
  take() { const e = this.events; this.events = []; return e; }
  push(type, d = {}) { this.events.push({ type, ...d }); }
  // pointer in 0..1 screen coordinates moves the sword arm
  point(x, y) {
    this.aim = { x, y };
  }
  update(dt) {
    const K = this.keys;
    const S = this.o.swordHand; const sx = S === 'R' ? 1 : -1;
    const ax = (this.aim.x - 0.5) * 2, ay = (0.62 - this.aim.y) * 2.2;
    const arm = vnorm(v3(ax * 0.9, ay - 0.35, -0.75));
    const stick = vnorm(v3(ax * 0.7, 0.5 + ay * 0.6, -0.7));
    if (S === 'R') { this.rig.upR = vnorm(v3(arm.x * 0.6 + 0.15, arm.y * 0.7 - 0.35, arm.z)); this.rig.foR = arm; this.rig.stickR = stick; }
    else { this.rig.upL = vnorm(v3(arm.x * 0.6 - 0.15, arm.y * 0.7 - 0.35, arm.z)); this.rig.foL = arm; this.rig.stickL = stick; }
    void sx;
    const lat = (K.ArrowLeft || K.a ? -1 : 0) + (K.ArrowRight || K.d ? 1 : 0) + (this.touchLat || 0);
    this.lean += ((lat * 1.5) - this.lean) * Math.min(1, dt * 8);
    this.root.lateral = this.lean;
    this.root.run = (K.ArrowUp || K.w || this.touchRun) ? 1 : 0;
    this.root.turn = (K.q ? 1 : 0) - (K.e ? 1 : 0);
    const cr = K.ArrowDown || K.s || this.touchDuck; this.root.crouch += ((cr ? 1 : 0) - this.root.crouch) * Math.min(1, dt * 12);
    this.guard = !!(K.g || this.touchGuard);
    this.furyT = Math.max(0, this.furyT - dt); this.face.fierce = this.furyT > 0 ? 0.8 : 0; this.face.mood = this.furyT > 0 ? 'fierce' : 'calm';
  }
  key(k, down) {
    this.keys[k] = down; if (!down) return;
    const map = { ' ': 'jump', r: 'roar', h: 'smile', c: 'conch', t: 'surprise', v: 'command' };
    if (map[k]) this.push(map[k]);
    if (k === 'f') this.knife();
    if (k === 'x') this.furyT = 6;
  }
  knife() { this.push('knife', { dir: vnorm(v3((this.aim.x - 0.5) * 1.6, 0.08, -1)), hand: this.o.swordHand === 'R' ? 'L' : 'R' }); }
  arrowAt(dir) { this.push('arrow', { power: 0.85, aim: dir, hand: this.o.swordHand === 'R' ? 'L' : 'R' }); }
}
