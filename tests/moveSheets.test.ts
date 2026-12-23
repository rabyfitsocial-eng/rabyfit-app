import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { CATALOG } from '../src/lib/catalog';
import { frameAt, GROUND, joints, moveFor, poseAt, SHEET } from '../src/lib/moves';

const root = path.join(__dirname, '../..');
const ids = [...CATALOG.map((c) => c.id), 'test_single_leg'];

test('Bewegungsablauf: jede Übung hat ein Sammelbild', () => {
  const src = fs.readFileSync(path.join(root, 'src/lib/moveSheets.ts'), 'utf8');
  for (const id of ids) {
    assert.match(src, new RegExp(`^  ${id}: .*ablauf/${id}\\.webp`, 'm'), id);
    assert.ok(fs.existsSync(path.join(root, `assets/figure/ablauf/${id}.webp`)), id);
  }
});

test('Bewegungsablauf: läuft hin und zurück und bleibt im Sammelbild', () => {
  for (const id of ids) {
    const m = moveFor(id)!;
    for (let ms = 0; ms <= m.cycleMs * 2; ms += 33) {
      const f = frameAt(m, ms);
      assert.ok(Number.isInteger(f) && f >= 0 && f < SHEET.frames, `${id}: ${f}`);
    }
  }
  const squat = moveFor('bw_squat')!;
  assert.equal(frameAt(squat, 0), 0);
  assert.equal(frameAt(squat, squat.cycleMs / 2), SHEET.frames - 1);
  assert.equal(frameAt(squat, squat.cycleMs), 0);
});

test('Bewegungsablauf: Grundhaltungen bleiben im Bild und über dem Boden', () => {
  const wrong = new Set<string>();
  for (const id of ids) {
    const m = moveFor(id)!;
    for (let k = 0; k <= 20; k++)
      for (const [name, q] of Object.entries(joints(poseAt(m, (m.cycleMs * k) / 20))))
        if (!(q.y <= GROUND + 6 && q.y >= -2 && q.x >= 0 && q.x <= 200)) wrong.add(`${id}: ${name}`);
  }
  assert.deepEqual([...wrong], []);
});
