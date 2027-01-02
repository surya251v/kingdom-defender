// MediaPipe body, hand and face tracking. Runs entirely on the device; the video never leaves it.
const LOCAL = new URL('../lib/', import.meta.url).href;
const MODELS = new URL('../models/', import.meta.url).href;
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const REMOTE_MODELS = {
  pose: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',
  hand: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task',
  face: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task',
};

export class Tracker {
  constructor() { this.players = 1; this.ready = false; this.n = 0; this.ms = 0; this.lastVT = -1; this.mode = 'balanced'; this.failed = {}; }

  async load(progress = () => {}) {
    let vision, base;
    try { vision = await import(LOCAL + 'vision_bundle.mjs'); base = LOCAL + 'wasm'; }
    catch (e) { progress('Loading tracking from the web'); vision = await import(CDN + '/vision_bundle.mjs'); base = CDN + '/wasm'; }
    this.V = vision;
    const fs = await vision.FilesetResolver.forVisionTasks(base);
    this.fs = fs;
    const make = async (Cls, file, remote, extra, label) => {
      progress(`Loading ${label}`);
      for (const delegate of ['GPU', 'CPU']) {
        for (const path of [MODELS + file, remote]) {
          try { const t = await Cls.createFromOptions(fs, { baseOptions: { modelAssetPath: path, delegate }, runningMode: 'VIDEO', ...extra }); t._delegate = delegate; t._path = path; return t; }
          catch (e) { console.warn(label, delegate, path, e); }
        }
      }
      return null;
    };
    this.pose = await make(vision.PoseLandmarker, 'pose_landmarker_lite.task', REMOTE_MODELS.pose, { numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 }, 'body tracking');
    this.hand = await make(vision.HandLandmarker, 'hand_landmarker.task', REMOTE_MODELS.hand, { numHands: 2, minHandDetectionConfidence: 0.45, minHandPresenceConfidence: 0.45, minTrackingConfidence: 0.45 }, 'hand tracking');
    this.face = await make(vision.FaceLandmarker, 'face_landmarker.task', REMOTE_MODELS.face, { numFaces: 1, outputFaceBlendshapes: true, minFaceDetectionConfidence: 0.5, minTrackingConfidence: 0.5 }, 'face tracking');
    if (!this.pose) throw new Error('Body tracking could not start on this device.');
    this.ready = true;
    return { pose: !!this.pose, hand: !!this.hand, face: !!this.face };
  }

  // one player, or two (king and queen): track that many bodies, hands and faces
  async setPlayers(n) {
    if (this.players === n) return; this.players = n;
    const opt = { pose: { numPoses: n }, hand: { numHands: 2 * n }, face: { numFaces: n } };
    for (const k of ['pose', 'hand', 'face']) { if (this[k]) { try { await this[k].setOptions(opt[k]); } catch (e) { console.warn('setOptions', k, e); } } }
  }

  async rebuild(which) {
    const V = this.V, n = this.players; const map = { pose: [V.PoseLandmarker, 'pose_landmarker_lite.task', { numPoses: n }], hand: [V.HandLandmarker, 'hand_landmarker.task', { numHands: 2 * n }], face: [V.FaceLandmarker, 'face_landmarker.task', { numFaces: n, outputFaceBlendshapes: true }] };
    const [Cls, file, extra] = map[which];
    try { this[which] = await Cls.createFromOptions(this.fs, { baseOptions: { modelAssetPath: MODELS + file, delegate: 'CPU' }, runningMode: 'VIDEO', ...extra }); this[which]._delegate = 'CPU'; }
    catch (e) { this[which] = null; }
  }

  // run the models that are due this frame; fields left undefined were not run
  detect(video, nowMs) {
    if (!this.ready || video.readyState < 2 || !video.videoWidth) return null;
    if (video.currentTime === this.lastVT) return null; this.lastVT = video.currentTime;
    const n = this.n++; const out = {}; const t0 = performance.now();
    const ts = Math.max(this.lastTs + 1 || 0, Math.round(nowMs)); this.lastTs = ts;
    const full = this.mode === 'full';
    const run = (key, fn) => { try { fn(); } catch (e) { console.warn(key, e); if (!this.failed[key]) { this.failed[key] = true; this[key] = null; this.rebuild(key); } } };
    if (this.pose && (full || n % 2 === 0)) run('pose', () => { const r = this.pose.detectForVideo(video, ts); out.poses = (r.landmarks || []).map((lm, i) => ({ img: lm, world: r.worldLandmarks[i] })); });
    if (this.hand && (full || n % 2 === 1 || !this.pose)) run('hand', () => { const r = this.hand.detectForVideo(video, ts); out.hands = (r.landmarks || []).map((lm, i) => ({ img: lm, world: r.worldLandmarks[i], label: r.handedness && r.handedness[i] && r.handedness[i][0] ? r.handedness[i][0].categoryName : '' })); });
    if (this.face && n % (full ? 2 : this.players === 2 ? 6 : 4) === 3) run('face', () => { const r = this.face.detectForVideo(video, ts); const list = (r.faceBlendshapes || []).map((fb, i) => { const b = {}; for (const c of fb.categories) b[c.categoryName] = c.score; return { blend: b, lm: r.faceLandmarks[i] }; }); out.face = list.length ? { list } : null; });
    const ms = performance.now() - t0; this.ms = this.ms * 0.9 + ms * 0.1;
    return out;
  }
}
