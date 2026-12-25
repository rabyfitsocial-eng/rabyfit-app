"""Macht aus der BLS-Tabelle (Excel) die kleine Liste für die App: assets/lebensmittel/bls.json

Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, Karlsruhe.
DOI 10.25826/Data20251217-134202-0, Lizenz CC BY 4.0, Download: https://blsdb.de/download

Aufruf: python3 bls_zu_json.py BLS_4_0_Daten_2025_DE.xlsx ../../assets/lebensmittel/bls.json
Braucht: pip install openpyxl
"""
import json
import sys

import openpyxl

COLUMNS = {"kcal": "ENERCC ", "protein": "PROT625 ", "carbs": "CHO ", "fat": "FAT "}

rows = openpyxl.load_workbook(sys.argv[1], read_only=True).active.iter_rows(values_only=True)
head = [str(c or "") for c in next(rows)]
# Je Nährstoff gibt es drei Spalten, der Wert steht in der mit der Einheit „/100g“
at = {k: next(i for i, h in enumerate(head) if h.startswith(p) and "/100g" in h) for k, p in COLUMNS.items()}



def value(x):
    """„TR“ (Spuren) und „<LOD“/„<LOQ“ (unter der Nachweisgrenze) zählen als 0. Fehlende Werte bleiben ein Fehler."""
    return 0.0 if isinstance(x, str) and (x == "TR" or x.startswith("<LO")) else float(x)


out, skipped = [], []
for r in rows:
    if not r[0]:
        continue
    try:
        kcal, protein, carbs, fat = (value(r[at[k]]) for k in COLUMNS)
    except (TypeError, ValueError):
        skipped.append((r[0], r[1], [r[at[k]] for k in COLUMNS]))
        continue
    short = [round(kcal)] + [int(v) if v == int(v) else v for v in (round(x, 1) for x in (protein, carbs, fat))]
    out.append([r[0], " ".join(str(r[1]).split()), " ".join(str(r[2] or "").split()), *short])

with open(sys.argv[2], "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in out) + "\n]\n")
print(len(out), "Lebensmittel,", len(skipped), "ohne vollständige Werte ausgelassen")
for s in skipped[:15]:
    print("  ausgelassen:", *s)
