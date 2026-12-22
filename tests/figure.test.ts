import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG } from "../src/lib/catalog";
import { figure } from "../src/lib/figure";
import { GROUND, joints, moveFor, poseAt } from "../src/lib/moves";

test("Figur: vollständig gezeichnet und nie unter dem Boden", () => {
  const wrong = new Set<string>();
  for (const e of [...CATALOG.map((c) => c.id), "test_single_leg"]) {
    const m = moveFor(e)!;
    for (let k = 0; k <= 20; k++) {
      const p = poseAt(m, (m.cycleMs * k) / 20);
      const shapes = figure(p, m.focus, "#f00");
      assert.ok(shapes.length > 15);
      for (const s of shapes) assert.ok(!/NaN|Infinity/.test(s.d), e);
      for (const [name, q] of Object.entries(joints(p)))
        if (q.y > GROUND + 6 || q.y < -2 || q.x < 0 || q.x > 200)
          wrong.add(`${e}: ${name} ${q.x.toFixed(0)}/${q.y.toFixed(0)}`);
    }
  }
  assert.deepEqual([...wrong], []);
});
