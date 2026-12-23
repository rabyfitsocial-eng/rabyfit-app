/**
 * HTML-Seite für die Kamera-Analyse in einer WebView (läuft so auch in Expo Go).
 * Die Körperpunkte erkennt MediaPipe Pose Landmarker direkt auf dem Handy.
 * Es wird kein Bild und kein Video gespeichert oder verschickt. Geladen werden nur die
 * Programmdateien (jsDelivr) und das Modell (Google), danach liegen sie im Cache.
 */
import type { VisionKind } from "./rules";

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
  /** Farben für „im Zielbereich“ und „Hinweis“ */
  okColor?: string;
  hintColor?: string;
  /** Übung: bestimmt, welche Körperlinien und Messpunkte gezeichnet werden */
  kind?: VisionKind;
  /** Beispiel statt Kamera: Video und vorab erkannte Punkte (gleiches Format wie die Meldung „pose“) */
  demo?: { video: string; frames: PoseFrame[] };
};

/** [x, y, Sichtbarkeit] je Punkt, Bildkoordinaten 0..1 */
export type PosePoint = [number, number, number];
/** a: Seitenverhältnis des Bildes, m: Körperlänge links und rechts in ungefähren Metern */
export type PoseFrame = { ts: number; a: number; m: [number, number]; lms: PosePoint[] | null };

/** Je Übung und Körperseite: Linien (mit Namen für die Einfärbung) und nummerierte Messpunkte wie in der Anzeige */
const SKELETON = {
  squat: {
    left: { lines: [["trunk", 11, 23], ["thigh", 23, 25], ["shin", 25, 27], ["foot", 29, 31]], tags: [[1, 25, 25, ""], [2, 11, 23, "trunk"], [3, 23, 25, "thigh"]] },
    right: { lines: [["trunk", 12, 24], ["thigh", 24, 26], ["shin", 26, 28], ["foot", 30, 32]], tags: [[1, 26, 26, ""], [2, 12, 24, "trunk"], [3, 24, 26, "thigh"]] },
  },
  pushup: {
    left: { lines: [["arm", 11, 13], ["arm", 13, 15], ["trunk", 11, 23], ["trunk", 23, 27]], tags: [[1, 13, 13, "arm"], [2, 23, 23, "trunk"]] },
    right: { lines: [["arm", 12, 14], ["arm", 14, 16], ["trunk", 12, 24], ["trunk", 24, 28]], tags: [[1, 14, 14, "arm"], [2, 24, 24, "trunk"]] },
  },
  press: {
    left: { lines: [["arm", 11, 13], ["arm", 13, 15], ["trunk", 11, 23]], tags: [[1, 11, 13, "arm"], [2, 11, 23, "trunk"], [3, 13, 15, "arm"]] },
    right: { lines: [["arm", 12, 14], ["arm", 14, 16], ["trunk", 12, 24]], tags: [[1, 12, 14, "arm"], [2, 12, 24, "trunk"], [3, 14, 16, "arm"]] },
  },
} as const;

export function cameraHtml(o: CameraPageOptions = {}) {
  const base = o.base ?? MEDIAPIPE_BASE;
  const model = o.model ?? POSE_MODEL_URL;
  const line = o.lineColor ?? "#D98A55";
  const point = o.pointColor ?? "#EFE6D8";
  const bg = o.background ?? "#17100C";
  const ok = o.okColor ?? "#8FA867";
  const hint = o.hintColor ?? "#E2A33C";
  // "<" maskieren, damit Daten das Skript nicht beenden können
  const json = (x: unknown) => JSON.stringify(x ?? null).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;background:${bg};overflow:hidden}#wrap{position:fixed;inset:0}video,canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.mirror{transform:scaleX(-1)}</style></head>
<body><div id="wrap"><video id="v" playsinline muted autoplay></video><canvas id="c"></canvas></div>
<script type="module">
const send = (m) => { const s = JSON.stringify(m); if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s); else window.parent && window.parent.postMessage(s, '*'); };
const SKELETON = ${json(SKELETON[o.kind ?? "squat"])}, DEMO = ${json(o.demo)};
// Beim Schulterdrücken zählt der Weg der Hand, sonst der Weg der Schulter
const PRESS = ${o.kind === 'press'};
const COLORS = { ok: '${ok}', hint: '${hint}' };
const v = document.getElementById('v'), c = document.getElementById('c'), ctx = c.getContext('2d');
let facing = 'user', stream = null, landmarker = null, last = -1, lastSent = 0, marks = {}, side = null, trail = [], home = null;
const mirrored = () => !DEMO && facing === 'user';
// Nur das Video spiegeln. Die Zeichnung rechnet die Spiegelung selbst, sonst stünden die Zahlen verkehrt herum.
function setMirror() { v.classList.toggle('mirror', mirrored()); }
async function startCamera() {
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  v.srcObject = stream; await v.play(); setMirror(); trail = []; home = null;
}
// Befehle der App: { switch: true } Kamera wechseln, { marks: { trunk: 'hint' } } Linien einfärben
window.visionCmd = async (m) => {
  if (m && m.marks) marks = m.marks;
  if (m && m.switch && !DEMO) { facing = facing === 'user' ? 'environment' : 'user'; try { await startCamera(); } catch (e) { send({ t: 'error', msg: String(e && e.message || e) }); } }
};
if (!window.ReactNativeWebView) window.addEventListener('message', (e) => { if (e.source === window.parent && e.data && e.data.vision) window.visionCmd(e.data.vision); });
function draw(lms, now) {
  const D = devicePixelRatio, W = Math.round(c.clientWidth * D), H = Math.round(c.clientHeight * D);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  ctx.clearRect(0, 0, W, H);
  if (!lms) { trail = []; return; }
  // object-fit: contain nachbilden
  const vw = v.videoWidth || 480, vh = v.videoHeight || 640, s = Math.min(W / vw, H / vh), ox = (W - vw * s) / 2, oy = (H - vh * s) / 2;
  const at = (p) => [ox + (mirrored() ? 1 - p.x : p.x) * vw * s, oy + p.y * vh * s];
  const vis = (i) => lms[i].visibility ?? 1, seen = (i) => vis(i) > 0.5;
  const sum = (k) => SKELETON[k].lines.reduce((a, l) => a + vis(l[1]) + vis(l[2]), 0);
  const d = sum('left') - sum('right') + (side === 'left' ? 0.8 : side === 'right' ? -0.8 : 0);
  side = d >= 0 ? 'left' : 'right';
  const K = SKELETON[side], sh = side === 'left' ? 11 : 12;
  ctx.lineCap = 'round';
  const pt = PRESS ? sh + 4 : sh;
  // Weg des Messpunkts in den letzten 2,5 Sekunden und senkrechte Hilfslinie durch die Startposition
  if (seen(sh) && seen(pt)) {
    trail.push({ t: now, x: lms[pt].x, y: lms[pt].y });
    trail = trail.filter(p => now - p.t < 2500);
    if (!home || lms[sh].y < home.y) home = { x: lms[sh].x, y: lms[sh].y };
    else if (lms[sh].y < home.y + 0.02) home = { x: home.x + 0.05 * (lms[sh].x - home.x), y: home.y + 0.02 * (lms[sh].y - home.y) };
    const [hx] = at(home);
    ctx.strokeStyle = 'rgba(239,230,216,.55)'; ctx.lineWidth = 2 * D; ctx.setLineDash([0.1, 7 * D]);
    ctx.beginPath(); ctx.moveTo(hx, oy + vh * s * 0.06); ctx.lineTo(hx, oy + vh * s * 0.94); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(239,230,216,.45)'; ctx.lineWidth = 1.5 * D; ctx.beginPath();
    trail.forEach((p, i) => { const [x, y] = at(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    let drawn = -1e9;
    ctx.fillStyle = '${point}';
    for (const p of trail) { if (p.t - drawn < 140) continue; drawn = p.t; const [x, y] = at(p); ctx.globalAlpha = 0.25 + 0.65 * (1 - (now - p.t) / 2500); ctx.beginPath(); ctx.arc(x, y, 2.6 * D, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  const joints = new Set();
  for (const [name, a, b] of K.lines) {
    if (!seen(a) || !seen(b)) continue;
    joints.add(a); joints.add(b);
    const [x1, y1] = at(lms[a]), [x2, y2] = at(lms[b]);
    for (const [col, w] of [['rgba(23,16,12,.55)', 8], [COLORS[marks[name]] || '${line}', 4.5]]) { ctx.strokeStyle = col; ctx.lineWidth = w * D; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  }
  for (const i of joints) { const [x, y] = at(lms[i]); ctx.beginPath(); ctx.arc(x, y, 5 * D, 0, 7); ctx.fillStyle = '${bg}'; ctx.fill(); ctx.strokeStyle = '${point}'; ctx.lineWidth = 2.2 * D; ctx.stroke(); }
  // Nummern neben dem Körper, auf der Seite mit mehr Platz
  const mid = K.lines.reduce((a, l) => a + at(lms[l[1]])[0] + at(lms[l[2]])[0], 0) / (2 * K.lines.length), dir = mid < W / 2 ? 1 : -1;
  ctx.font = '700 ' + 13 * D + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [n, a, b, name] of K.tags) {
    if (!seen(a) || !seen(b)) continue;
    const [x1, y1] = at(lms[a]), [x2, y2] = at(lms[b]), x = (x1 + x2) / 2, y = (y1 + y2) / 2;
    // Bei flachen Linien steht die Nummer darüber, sonst daneben
    const flat = Math.abs(x2 - x1) > Math.abs(y2 - y1);
    const tx = flat ? x : Math.max(16 * D, Math.min(W - 16 * D, x + dir * 46 * D)), ty = flat ? y - 34 * D : y;
    const col = COLORS[marks[name]] || '${line}';
    ctx.strokeStyle = col; ctx.lineWidth = 1.5 * D; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(tx, ty, 11 * D, 0, 7); ctx.fill();
    ctx.fillStyle = '${bg}'; ctx.fillText(n, tx, ty + 0.5 * D);
  }
}
const CHAINS = PRESS ? [[11, 23], [12, 24]] : [[11, 23, 25, 27], [12, 24, 26, 28]];
function loop() {
  if (landmarker && v.readyState >= 2 && v.currentTime !== last) {
    last = v.currentTime;
    const now = performance.now();
    const r = landmarker.detectForVideo(v, now);
    const lms = r.landmarks && r.landmarks[0], w = r.worldLandmarks && r.worldLandmarks[0];
    draw(lms, now);
    if (now - lastSent > 60) {
      lastSent = now;
      // Körperlänge in ungefähren Metern, für den Maßstab. z ist zu ungenau und bleibt draußen.
      const m = w ? CHAINS.map(k => +k.slice(1).reduce((a, i, n) => a + Math.hypot(w[i].x - w[k[n]].x, w[i].y - w[k[n]].y), 0).toFixed(3)) : [0, 0];
      send({ t: 'pose', ts: now, a: v.videoWidth / v.videoHeight, m, lms: lms ? lms.map(p => [+p.x.toFixed(4), +p.y.toFixed(4), +(p.visibility ?? 1).toFixed(2)]) : null });
    }
  }
  requestAnimationFrame(loop);
}
function playDemo() {
  let k = -1;
  const tick = () => {
    const now = v.currentTime * 1000;
    let j = k;
    while (j + 1 < DEMO.frames.length && DEMO.frames[j + 1].ts <= now) {
      j++;
      send({ t: 'pose', ...DEMO.frames[j] });
    }
    if (j >= 0 && (j !== k || v.ended)) { const f = DEMO.frames[j]; k = j; draw(f.lms && f.lms.map(([x, y, q]) => ({ x, y, visibility: q })), f.ts); }
    if (v.ended) { send({ t: 'ended' }); return; }
    requestAnimationFrame(tick);
  };
  tick();
}
(async () => {
  try {
    send({ t: 'status', s: 'camera' });
    if (DEMO) { v.src = DEMO.video; await v.play(); send({ t: 'status', s: 'ready' }); playDemo(); return; }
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
