import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { CATALOG } from '../src/lib/catalog';
import { FIGURE_IDS } from '../src/lib/figure';
import { GROUND, joints, moveFor, poseAt } from '../src/lib/moves';

const root = path.join(__dirname, '../..');
const ids = [...CATALOG.map((c) => c.id), 'test_single_leg'];

test('Trainingsfiguren: MO und NIA haben zu jeder Übung dieselben Bilder und Videos', () => {
  const src = fs.readFileSync(path.join(root, 'src/lib/figures.ts'), 'utf8');
  const files = [...src.matchAll(/require\('\.\.\/\.\.\/(assets\/figure\/[^']+)'\)/g)].map((m) => m[1]);
  for (const f of files) assert.ok(fs.existsSync(path.join(root, f)), f);
  const [mo, nia] = FIGURE_IDS.map((f) => files.filter((x) => x.startsWith(`assets/figure/${f}/`)).map((x) => x.split('/').slice(3).join('/')));
  assert.deepEqual(mo, nia);
  assert.equal(mo.length + nia.length, files.length);
  for (const id of ids)
    for (const f of [`ablauf/${id}.mp4`, `klein/${id}.webp`, ...['front', 'side', 'back'].map((v) => `ansicht/${id}-${v}.webp`)]) assert.ok(mo.includes(f), f);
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
