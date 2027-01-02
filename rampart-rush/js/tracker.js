// Body tracking with MediaPipe's pose model, on the device (the video never leaves the phone).
// Uses the copies already on this site (shared with Kingdom Defender), or the web if those fail.
const LOCAL = new URL('../../lib/', import.meta.url).href;
const MODEL = new URL('../../models/pose_landmarker_lite.task', import.meta.url).href;
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const REMOTE = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';

export class Tracker {
  constructor() { this.ready = false; this.ms = 0; this.lastVT = -1; this.lastTs = 0; this.delegate = ''; }
  async load(progress = () => {}) {
    let vision, base;
    progress('Loading body tracking');
    try { vision = await import(LOCAL + 'vision_bundle.mjs'); base = LOCAL + 'wasm'; }
    catch (e) { progress('Loading body tracking from the web'); vision = await import(CDN + '/vision_bundle.mjs'); base = CDN + '/wasm'; }
    const fs = await vision.FilesetResolver.forVisionTasks(base);
    for (const delegate of ['GPU', 'CPU']) for (const path of [MODEL, REMOTE]) {
      try {
        this.pose = await vision.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: path, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
        this.delegate = delegate; this.ready = true; return true;
      } catch (e) { console.warn('pose', delegate, path, e); }
    }
    throw new Error('Body tracking could not start on this device.');
  }
  // returns the landmarks of the person, null if nobody, or undefined if there was no new camera frame
  detect(video, nowMs) {
    if (!this.ready || video.readyState < 2 || !video.videoWidth) return undefined;
    if (video.currentTime === this.lastVT) return undefined; this.lastVT = video.currentTime;
    const ts = Math.max(this.lastTs + 1, Math.round(nowMs)); this.lastTs = ts; const t0 = performance.now();
    let lm = null;
    try { const r = this.pose.detectForVideo(video, ts); lm = r.landmarks && r.landmarks[0] ? r.landmarks[0] : null; } catch (e) { console.warn(e); return undefined; }
    this.ms = this.ms * 0.9 + (performance.now() - t0) * 0.1; return lm;
  }
}
