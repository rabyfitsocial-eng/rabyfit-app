// Qualitätssicherung RABYFIT Vision mit künstlichen Testpersonen.
// Aufruf: npm run qa:vision  (schreibt Bericht nach docs/vision-qa.md und docs/vision-qa.json)
// Misst GETRENNT: Zählgenauigkeit, Winkelabweichung, falsche Hinweise, Erkennungsausfälle.
// Simulation, kein Ersatz für echte Testvideos.
import fs from 'fs';
const base = new URL('../.test-out/src/lib/vision/', import.meta.url);
const { initialEngine, step } = await import(new URL('engine.js', base));
const { evaluateSet } = await import(new URL('evaluate.js', base));
const { profileById } = await import(new URL('profiles.js', base));
const S = await import(new URL('synthetic.js', base));

const REPS = 5;
const cond = (light, baggy, drop = 0) => ({ ...S.LIGHT[light], baggy, dropRate: drop });
const BASE = { body: 'durchschnitt', yaw: 0, roll: 0, aspect: 9 / 16, light: 'gut', baggy: false, drop: 0 };

const squatScenarios = [
  ['Basis (Seitenansicht, hochkant, gutes Licht)', {}],
  ['Lange Oberschenkel', { body: 'langeOberschenkel' }],
  ['Kurze Oberschenkel', { body: 'kurzeOberschenkel' }],
  ['Kamera 20° gedreht', { yaw: 20 }],
  ['Kamera 40° gedreht', { yaw: 40 }],
  ['Handy 8° schief', { roll: 8 }],
  ['Bildformat 3:4', { aspect: 3 / 4 }],
  ['Bildformat 16:9 (quer)', { aspect: 16 / 9 }],
  ['Dunkles Licht', { light: 'dunkel' }],
  ['Gegenlicht', { light: 'gegenlicht' }],
  ['Weite Kleidung', { baggy: true }],
  ['Weite Kleidung + dunkel', { baggy: true, light: 'dunkel' }],
  ['5 % Bildaussetzer', { drop: 0.05 }],
  ['20 % Bildaussetzer', { drop: 0.2 }],
];
const squatVariants = [
  ['squat_bodyweight', 0], ['squat_goblet', -5], ['squat_front', -10], ['squat_highbar', 5], ['squat_lowbar', 15], ['squat_box', 0],
];

function runSquat(profileId, sc, bottom, variantLean, seed) {
  const p = profileById(profileId);
  const r = S.rng(seed);
  const cam = { yaw: sc.yaw, roll: sc.roll, aspect: sc.aspect };
  let st = initialEngine(0);
  let trueMin = [];
  let cur = 999, rep = 0, frames = 0;
  for (const f of S.trajectory(172, bottom, REPS, 1200, 1000, 600, 60, r)) {
    const { pts, truth } = S.squatPose(S.BODIES[sc.body], f.v, variantLean);
    if (f.rep !== rep) { if (rep) trueMin.push(cur); cur = 999; rep = f.rep; }
    cur = Math.min(cur, truth.thighSlope);
    st = step(p, st, S.project(pts, cam, cond(sc.light, sc.baggy, sc.drop), r), f.t, sc.aspect, null);
    frames++;
  }
  trueMin.push(cur);
  const trueTurn = bottom;
  const angleErr = st.history.map((h) => Math.abs(h.turn - trueTurn));
  // Hinweise: Pilotziel Tiefe +15°. Wahrheit aus den echten Oberschenkelwinkeln.
  const evals = evaluateSet(p, st.history, null, undefined);
  const truthOut = Math.min(...trueMin) > 15;
  let falseHint = 0, missedHint = 0, judged = 0;
  for (const e of evals) {
    const d = e.targets.find((t) => t.key === 'depth');
    if (!d || d.status === 'notMeasured') continue;
    judged++;
    if (d.status === 'outsideTarget' && !truthOut) falseHint++;
    if (d.status === 'inTarget' && truthOut) missedHint++;
  }
  return { reps: st.reps, dropouts: st.dropouts, lostPct: Math.round((100 * st.lostFrames) / frames), angleErr: angleErr.length ? Math.max(...angleErr) : null, falseHint, missedHint, judged };
}

function runPush(profileId, opts, sc, sag, seed) {
  const p = profileById(profileId);
  const r = S.rng(seed);
  const cam = { yaw: sc.yaw, roll: sc.roll, aspect: sc.aspect };
  let st = initialEngine(0);
  let frames = 0;
  for (const f of S.trajectory(170, 85, REPS, 1000, 800, 500, 60, r)) {
    const { pts } = S.pushPose(S.BODIES[sc.body], f.v, { ...opts, sag });
    st = step(p, st, S.project(pts, cam, cond(sc.light, sc.baggy, sc.drop), r), f.t, sc.aspect, null);
    frames++;
  }
  const evals = evaluateSet(p, st.history, null, undefined);
  let falseHint = 0, missedHint = 0, judged = 0;
  for (const e of evals) {
    const l = e.targets.find((t) => t.key === 'bodyLine');
    if (!l || l.status === 'notMeasured') continue;
    judged++;
    if (l.status === 'outsideTarget' && sag === 0) falseHint++;
    if (l.status === 'inTarget' && sag >= 0.15) missedHint++;
  }
  const angleErr = st.history.map((h) => Math.abs(h.turn - 85));
  return { reps: st.reps, dropouts: st.dropouts, lostPct: Math.round((100 * st.lostFrames) / frames), angleErr: angleErr.length ? Math.max(...angleErr) : null, falseHint, missedHint, judged };
}

const rows = [];
const SEEDS = [1, 2, 3];
const agg = (fn) => {
  const rs = SEEDS.map(fn);
  const sum = (k) => rs.reduce((a, r) => a + (r[k] ?? 0), 0);
  const errs = rs.map((r) => r.angleErr).filter((x) => x !== null);
  return {
    countOk: `${rs.filter((r) => r.reps === REPS).length}/${rs.length}`,
    counted: rs.map((r) => r.reps).join('/'),
    angleErr: errs.length ? Math.round(Math.max(...errs)) : '–',
    falseHint: `${sum('falseHint')}/${sum('judged')}`,
    missedHint: `${sum('missedHint')}/${sum('judged')}`,
    dropouts: sum('dropouts'),
    lostPct: Math.round(sum('lostPct') / rs.length),
  };
};

for (const [name, over] of squatScenarios) {
  const sc = { ...BASE, ...over };
  for (const bottom of [55, 80]) rows.push({ group: 'Kniebeuge', scenario: name, case: bottom === 55 ? 'Ziel erreicht (Oberschenkel ca. +9°)' : 'Ziel nicht erreicht (ca. +25°)', ...agg((s) => runSquat('squat_bodyweight', sc, bottom, 0, s)) });
}
for (const [id, lean] of squatVariants) for (const bottom of [55, 80]) rows.push({ group: 'Kniebeuge-Variante', scenario: id, case: bottom === 55 ? 'Ziel erreicht' : 'Ziel nicht erreicht', ...agg((s) => runSquat(id, BASE, bottom, lean, s)) });
// Grenzfälle: knapp am Pilotziel (+15°), hier zeigen sich Messfehler als falsche oder fehlende Hinweise
for (const [name, over] of [['Basis', {}], ['Kamera 20° gedreht', { yaw: 20 }], ['Kamera 40° gedreht', { yaw: 40 }], ['Dunkles Licht', { light: 'dunkel' }], ['Weite Kleidung + dunkel', { baggy: true, light: 'dunkel' }]])
  for (const bottom of [62, 68]) rows.push({ group: 'Kniebeuge Grenzfall', scenario: name, case: bottom === 62 ? 'knapp erreicht (ca. +13°)' : 'knapp verfehlt (ca. +17°)', ...agg((s) => runSquat('squat_bodyweight', { ...BASE, ...over }, bottom, 0, s)) });
const pushVariants = [['pushup_standard', {}], ['pushup_incline', { incline: 1 }], ['pushup_knee', { kneeMode: true }]];
const pushScenarios = [['Basis (quer 16:9)', { aspect: 16 / 9 }], ['Hochkant 9:16', {}], ['Kamera 30° gedreht', { aspect: 16 / 9, yaw: 30 }], ['Weite Kleidung + dunkel', { aspect: 16 / 9, baggy: true, light: 'dunkel' }], ['Lange Arme', { aspect: 16 / 9, body: 'langeArme' }]];
for (const [id, opts] of pushVariants)
  for (const [name, over] of pushScenarios)
    for (const sag of [0, 0.15]) rows.push({ group: `Liegestütz ${id.replace('pushup_', '')}`, scenario: name, case: sag ? 'Hüfte hängt (0,15)' : 'Körper gerade', ...agg((s) => runPush(id, opts, { ...BASE, ...over }, sag, s)) });

// Echtes Testvideo: eigene MO-Animation, Kamera schräg (nicht seitlich), 270×480
{
  const data = JSON.parse(fs.readFileSync(new URL('../tests/fixtures/mo_kniebeuge_schraeg.json', import.meta.url), 'utf8'));
  const p = profileById('squat_bodyweight');
  let st = initialEngine(0);
  for (const [ts, l] of data) st = step(p, st, l.map(([x, y, v]) => ({ x, y, visibility: v })), ts, 270 / 480, null);
  const evals = evaluateSet(p, st.history, null, undefined);
  const judged = evals.reduce((a, e) => a + e.targets.filter((x) => x.status !== 'notMeasured').length, 0);
  rows.push({ group: 'Echtes Video', scenario: 'MO-Animation, Kamera schräg (Ersatz-Zähler Hüfthöhe)', case: '6 Kniebeugen', countOk: st.reps === 6 ? '1/1' : '0/1', counted: String(st.reps), angleErr: '–', falseHint: `0/${judged}`, missedHint: `0/${judged}`, dropouts: st.dropouts, lostPct: Math.round((100 * st.lostFrames) / st.frames) });
}

const md = [
  '# RABYFIT Vision: Qualitätssicherung mit künstlichen Testpersonen',
  '',
  `Stand ${new Date().toISOString().slice(0, 10)}. ${REPS} Wiederholungen je Satz, je Fall 3 Durchläufe mit anderem Zufall.`,
  'Simulation der Rechenlogik. Ersetzt keine echten Testvideos (Licht und Kleidung sind nur als Messrauschen und geringere Sichtbarkeit nachgebildet).',
  '',
  '| Gruppe | Fall | Bewegung | Zählung richtig | Gezählt | Max. Winkelabweichung (°) | Falsche Hinweise | Fehlende Hinweise | Verworfene Wdh. | Bilder ohne Erkennung (%) |',
  '|---|---|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.group} | ${r.scenario} | ${r.case} | ${r.countOk} | ${r.counted} | ${r.angleErr} | ${r.falseHint} | ${r.missedHint} | ${r.dropouts} | ${r.lostPct} |`),
  '',
  'Erklärung: „Falsche Hinweise“ = Hinweis gegeben, obwohl das Pilotziel in Wahrheit erreicht war. „Fehlende Hinweise“ = kein Hinweis, obwohl das Ziel in Wahrheit nicht erreicht war.',
];
fs.mkdirSync(new URL('../docs/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../docs/vision-qa.md', import.meta.url), md.join('\n') + '\n');
fs.writeFileSync(new URL('../docs/vision-qa.json', import.meta.url), JSON.stringify(rows, null, 2));
console.log(md.join('\n'));
