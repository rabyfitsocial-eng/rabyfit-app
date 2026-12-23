"""Macht aus den Renderbildern die App-Bilder und die Tipp-Karte (src/lib/bodyMapHits.ts).
Aufruf: python3 assets.py <ordner mit H_*.png und M_*.png>"""
import json, sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parents[2]
FIG = ROOT / "assets/figure"
MAP = FIG / "karte"
MAP.mkdir(parents=True, exist_ok=True)

for n, out in (("back", "ruecken"), ("torso", "oberkoerper"), ("legs", "beine")):
    Image.open(SRC / f"H_{n}.png").convert("RGBA").save(FIG / f"anatomie-{out}.webp", quality=82, method=6)

W, H = 480, 1056  # Körperkarte
GW, GH = 40, 88  # Tipp-Raster
MIN_CELLS = 6  # kleinere Reste am Rand sind keine wählbare Fläche
ts = []
used = {}
for view in ("front", "back"):
    img = Image.open(SRC / f"M_{view}.png").convert("RGBA")
    ids = np.load(SRC / f"M_{view}.png.npy")
    names = json.load(open(SRC / f"M_{view}.png.json"))
    small = img.resize((W, H), Image.LANCZOS)
    a = np.asarray(small).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3:]
    small.save(MAP / f"{view}.webp", quality=84, method=6)
    lum = (rgb @ np.array([0.45, 0.4, 0.15], np.float32))[..., None]
    muted = lum * np.array([0.86, 0.77, 0.70], np.float32) * 0.8 + 10
    Image.fromarray(np.concatenate([np.clip(muted, 0, 255), al], 2).astype(np.uint8)).save(MAP / f"{view}-ruhig.webp", quality=80, method=6)
    ch, cw = ids.shape[0] // GH, ids.shape[1] // GW
    cells = ids[: GH * ch, : GW * cw].reshape(GH, ch, GW, cw).transpose(0, 2, 1, 3).reshape(GH, GW, -1)
    counts = np.stack([(cells == g).sum(2) for g in range(len(names))], 2)
    grid = np.where(counts.max(2) * 4 > cells.shape[2], counts.argmax(2), -1)
    used[view] = [g for g in range(len(names)) if (grid == g).sum() >= MIN_CELLS and (view != "front" or names[g] not in ("calves", "hamstrings", "triceps", "gluteals")) and (view != "back" or names[g] not in ("abdominals", "biceps", "quadriceps", "hip_flexors"))]
    bright = np.clip(rgb * np.array([1.38, 1.22, 1.15], np.float32) + 8, 0, 255)
    for g in used[view]:
        m = Image.fromarray(((ids == g) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(2)).resize((W, H), Image.LANCZOS)
        ma = np.asarray(m).astype(np.float32)[..., None] / 255 * al
        px = np.where(ma > 0, bright, 0)
        Image.fromarray(np.concatenate([px, ma], 2).astype(np.uint8)).save(MAP / f"{view}-{names[g]}.webp", quality=80, method=6)
    rows = ["".join(chr(97 + g) if g in used[view] else "." for g in r) for r in grid]
    ts.append((view, [names[g] for g in used[view]], {chr(97 + g): names[g] for g in used[view]}, rows))

out = ["/** Erzeugt von tools/anatomie/assets.py. Nicht von Hand ändern. Ein Buchstabe je Feld: welcher Muskel dort liegt. */"]
out.append("export const HIT_KEYS: Record<string, string> = {")
for k, v in sorted({**ts[0][2], **ts[1][2]}.items()):
    out.append(f"  {k}: '{v}',")
out.append("};\n\nexport const HIT_ROWS = {")
for view, _, _, rows in ts:
    out.append(f"  {view}: [")
    out += [f"    '{r}'," for r in rows]
    out.append("  ],")
out.append("};\n")
(ROOT / "src/lib/bodyMapHits.ts").write_text("\n".join(out))
print({k: [t for t in v] for k, v in ((t[0], t[1]) for t in ts)})
