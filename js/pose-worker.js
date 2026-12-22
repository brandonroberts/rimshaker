// Finds the player's arms in camera frames, off the main thread. Frames stay on the device.
// Pinned to 0.10.21: later releases of this library send usage metrics to Google.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const HASH = 'sha384-A/2x2Mlj/TM6zLB+wP/d6np+vtmdMNZ9YDl8IeaDNMkVNC6I5qCOXwqiD9NXh0TX';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const KEEP = [0, 11, 12, 13, 14, 15, 16, 23, 24]; // nose, then shoulders, elbows, wrists, hips (left, right)
var exports = {}, module = { exports };
let pose = null;

async function load() {
  // The CDN labels this file with a type that workers will not run directly, so fetch it, check it and run the copy.
  const code = await fetch(LIB + '/vision_bundle.cjs', { integrity: HASH }).then(r => r.blob()), url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  importScripts(url); URL.revokeObjectURL(url); const V = Object.keys(module.exports).length ? module.exports : exports;
  const files = await V.FilesetResolver.forVisionTasks(LIB + '/wasm');
  pose = await V.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 });
  pose.detectForVideo(new ImageData(64, 64), 1); // warm up before the player is waiting on it
  postMessage({ ready: true });
}
load().catch(e => postMessage({ error: String(e && e.message || e) }));

onmessage = ({ data: f }) => {
  let pts = null;
  try { const r = pose.detectForVideo(new ImageData(new Uint8ClampedArray(f.buf), f.w, f.h), f.now).landmarks[0]; if (r) pts = KEEP.map(i => ({ x: r[i].x * f.w, y: r[i].y * f.h, v: r[i].visibility ?? 1 })); } catch (e) { postMessage({ error: String(e && e.message || e) }); return; }
  postMessage({ pts, t: f.t, w: f.w, h: f.h, buf: f.buf }, [f.buf]);
};
