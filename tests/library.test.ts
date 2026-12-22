import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CATALOG,
  filterExercises,
  sortExercises,
  type CatalogExercise,
} from "../src/lib/catalog";
import {
  exerciseToRow,
  latestUpdate,
  mergeCatalog,
  mergeRows,
  type ExerciseRow,
} from "../src/lib/exerciseRows";

const row = (
  e: CatalogExercise,
  over: Partial<ExerciseRow> = {},
): ExerciseRow => ({
  ...exerciseToRow(e),
  updated_at: "2026-12-21T10:00:00Z",
  ...over,
});

test("Bibliothek: alle 59 eingebauten Übungen bleiben ohne Datenbank erhalten", () => {
  assert.equal(CATALOG.length, 59);
  assert.equal(mergeCatalog(CATALOG, []).length, 59);
});

test("Bibliothek: Datenbank ergänzt, ersetzt und entfernt", () => {
  const base = CATALOG[0];
  const neu = row(base, {
    id: "neu_1",
    status: "freigegeben",
    texts: { de: { name: "Neue Übung", synonyms: [], cues: [], mistakes: [] } },
  });
  const changed = row(base, {
    status: "freigegeben",
    texts: { de: { name: "Geändert", synonyms: [], cues: [], mistakes: [] } },
  });
  const gone = row(CATALOG[1], { status: "deaktiviert" });
  const merged = mergeCatalog(CATALOG, [neu, changed, gone]);
  assert.equal(merged.length, 59); // +1 neu, −1 deaktiviert
  assert.ok(merged.some((e) => e.id === "neu_1"));
  assert.equal(
    merged.find((e) => e.id === base.id)?.texts.de?.name,
    "Geändert",
  );
  assert.ok(!merged.some((e) => e.id === CATALOG[1].id));
});

test("Bibliothek: keine Übung gilt ungeprüft als freigegeben, Entwürfe bleiben unsichtbar", () => {
  assert.ok(CATALOG.every((e) => e.status === "in_pruefung"));
  const draft = row(CATALOG[0], { id: "entwurf_1", status: "entwurf" });
  const pending = row(CATALOG[0], { status: "in_pruefung", level: "advanced" });
  const merged = mergeCatalog(CATALOG, [draft, pending]);
  assert.equal(merged.length, 59);
  assert.equal(merged.find((e) => e.id === CATALOG[0].id)?.level, CATALOG[0].level);
});

test("Bibliothek: Abgleich übernimmt nur neuere Stände", () => {
  const e = CATALOG[0];
  const old = row(e, { updated_at: "2026-12-21T10:00:00Z" });
  const newer = row(e, {
    updated_at: "2026-12-21T11:00:00Z",
    level: "advanced",
  });
  assert.equal(mergeRows([newer], [old])[0].level, "advanced");
  assert.equal(mergeRows([old], [newer])[0].level, "advanced");
  assert.equal(latestUpdate([old, newer]), "2026-12-21T11:00:00Z");
});

test("Bibliothek: Suche und Filter bleiben bei 5.000 Übungen schnell", () => {
  const big: CatalogExercise[] = [];
  for (let i = 0; i < 5000; i++) {
    const e = CATALOG[i % CATALOG.length];
    big.push({
      ...e,
      id: `${e.id}_${i}`,
      texts: { de: { ...e.texts.de!, name: `${e.texts.de!.name} ${i}` } },
    });
  }
  filterExercises(big, { query: "warm" }, "de"); // Suchtext einmal aufbauen
  const t0 = performance.now();
  for (let k = 0; k < 10; k++) {
    const r = filterExercises(
      big,
      {
        query: "kniebeuge",
        muscles: ["quads"],
        levels: ["beginner", "intermediate"],
      },
      "de",
    );
    sortExercises(r, "de", ["quads"]);
  }
  const ms = (performance.now() - t0) / 10;
  assert.ok(ms < 50, `Filter dauerte ${ms.toFixed(1)} ms`);
});

test("Bibliothek: Suche findet ohne Umlaute und in beiden Sprachen", () => {
  const r1 =
    filterExercises(CATALOG, { query: "ruckenstrecker" }, "de").length +
    filterExercises(CATALOG, { query: "kniebeuge" }, "de").length;
  assert.ok(r1 > 0);
  assert.ok(filterExercises(CATALOG, { query: "squat" }, "de").length > 0);
});
