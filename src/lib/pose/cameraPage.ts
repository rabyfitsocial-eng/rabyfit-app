/**
 * HTML-Seite für die Kamera-Analyse in einer WebView (läuft so auch in Expo Go).
 * Die Körperpunkte erkennt MediaPipe Pose Landmarker direkt auf dem Handy.
 * Es wird kein Bild und kein Video gespeichert oder verschickt. Geladen werden nur die
 * Programmdateien (jsDelivr) und das Modell (Google), danach liegen sie im Cache.
 */
export const MEDIAPIPE_VERSION = "1.5.0";
export const MEDIAPIPE_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
export const POSE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

export type CameraPageOptions = {
  base?: string;
  model?: string;
  /** Linienfarbe (Markenfarbe Orange) und Punktfarbe (Creme) */
  lineColor?: string;
  pointColor?: string;
  background?: string;
};

/** Verbindungen, die als Linien gezeichnet werden (Körperseiten, Schultern, Hüfte) */
const LINES = [
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [23, 25],
  [25, 27],
  [27, 29],
  [29, 31],
  [27, 31],
  [24, 26],
  [26, 28],
  [28, 30],
  [30, 32],
  [28, 32],
];
const POINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];

export function cameraHtml(o: CameraPageOptions = {}) {
  const base = o.base ?? MEDIAPIPE_BASE;
  const model = o.model ?? POSE_MODEL_URL;
  const line = o.lineColor ?? "#FF6A1A";
  const point = o.pointColor ?? "#FBF1E2";
  const bg = o.background ?? "#24150E";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;background:${bg};overflow:hidden}#wrap{position:fixed;inset:0}video,canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.mirror{transform:scaleX(-1)}</style></head>
<body><div id="wrap"><video id="v" playsinline muted autoplay></video><canvas id="c"></canvas></div>
<script type="module">
const send = (m) => { const s = JSON.stringify(m); if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s); else window.parent && window.parent.postMessage(s, '*'); };
const LINES = ${JSON.stringify(LINES)}, POINTS = ${JSON.stringify(POINTS)};
const v = document.getElementById('v'), c = document.getElementById('c'), ctx = c.getContext('2d');
let facing = 'user', stream = null, landmarker = null, last = -1, lastSent = 0;
function setMirror() { [v, c].forEach(e => e.classList.toggle('mirror', facing === 'user')); }
async function startCamera() {
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  v.srcObject = stream; await v.play(); setMirror();
}
window.switchCamera = async () => { facing = facing === 'user' ? 'environment' : 'user'; try { await startCamera(); } catch (e) { send({ t: 'error', msg: String(e && e.message || e) }); } };
function draw(lms) {
  const W = c.width = c.clientWidth * devicePixelRatio, H = c.height = c.clientHeight * devicePixelRatio;
  ctx.clearRect(0, 0, W, H);
  if (!lms) return;
  // object-fit: cover nachbilden
  const vw = v.videoWidth || 640, vh = v.videoHeight || 480, s = Math.max(W / vw, H / vh), ox = (W - vw * s) / 2, oy = (H - vh * s) / 2;
  const P = (i) => [ox + lms[i].x * vw * s, oy + lms[i].y * vh * s];
  const ok = (i) => (lms[i].visibility ?? 1) > 0.5;
  ctx.lineWidth = 5 * devicePixelRatio; ctx.lineCap = 'round'; ctx.strokeStyle = '${line}';
  for (const [a, b] of LINES) { if (!ok(a) || !ok(b)) continue; const [x1, y1] = P(a), [x2, y2] = P(b); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  ctx.fillStyle = '${point}';
  for (const i of POINTS) { if (!ok(i)) continue; const [x, y] = P(i); ctx.beginPath(); ctx.arc(x, y, 6 * devicePixelRatio, 0, 7); ctx.fill(); }
}
function loop() {
  if (landmarker && v.readyState >= 2 && v.currentTime !== last) {
    last = v.currentTime;
    const now = performance.now();
    const r = landmarker.detectForVideo(v, now);
    const lms = r.landmarks && r.landmarks[0];
    draw(lms);
    if (now - lastSent > 60) {
      lastSent = now;
      send({ t: 'pose', ts: now, w: v.videoWidth || 0, h: v.videoHeight || 0, lms: lms ? lms.map(p => [+p.x.toFixed(4), +p.y.toFixed(4), +(p.visibility ?? 1).toFixed(2)]) : null });
    }
  }
  requestAnimationFrame(loop);
}
(async () => {
  try {
    send({ t: 'status', s: 'camera' });
    await startCamera();
    send({ t: 'status', s: 'model' });
    const { FilesetResolver, PoseLandmarker } = await import('${base}/vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks('${base}/wasm');
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: '${model}', delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    try { landmarker = await PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { landmarker = await PoseLandmarker.createFromOptions(files, opts('CPU')); }
    send({ t: 'status', s: 'ready' });
    loop();
  } catch (e) { send({ t: 'error', msg: String(e && e.message || e) }); }
})();
</script></body></html>`;
}
