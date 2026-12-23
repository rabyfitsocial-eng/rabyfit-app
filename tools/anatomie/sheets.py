"""Fasst die Einzelbilder je Übung zu einem Sammelbild zusammen und schreibt src/lib/moveSheets.ts.
Aufruf: python3 sheets.py <ordner mit id_00.png ...>"""
import sys
from pathlib import Path

from PIL import Image

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/figure/ablauf"
OUT.mkdir(parents=True, exist_ok=True)
COLS, N = 4, 16
rows = []
for first in sorted(SRC.glob("*_00.png")):
    mid = first.name[:-7]
    w, h = Image.open(first).size
    sheet = Image.new("RGBA", (w * COLS, h * (N // COLS)))
    for i in range(N):
        sheet.paste(Image.open(SRC / f"{mid}_{i:02d}.png").convert("RGBA"), ((i % COLS) * w, i // COLS * h))
    sheet.save(OUT / f"{mid}.webp", quality=72, alpha_quality=80, method=5)
    rows.append(f"  {mid}: {{ source: require('../../assets/figure/ablauf/{mid}.webp'), w: {w}, h: {h} }},")
(ROOT / "src/lib/moveSheets.ts").write_text(
    "import type { ImageSourcePropType } from 'react-native';\n\n"
    "/** Erzeugt von tools/anatomie/sheets.py. Nicht von Hand ändern. w und h: Größe eines Felds. */\n"
    "export const MOVE_SHEETS: Record<string, { source: ImageSourcePropType; w: number; h: number }> = {\n" + "\n".join(rows) + "\n};\n"
)
print(len(rows), "Abläufe")
