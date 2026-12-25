"""Große Trainingsbilder und kleine Vorschaubilder für die App. Schreibt assets/figure/held, assets/figure/klein und src/lib/figures.ts.
Aufruf: python3 helden.py <ordner mit id_00.png in 1100 px, schräg von vorn> <goblet_squat in 2000 px>"""
import sys
from pathlib import Path

from PIL import Image

SRC, WELCOME = Path(sys.argv[1]), Path(sys.argv[2])
ROOT = Path(__file__).resolve().parents[2]
FIG = ROOT / "assets/figure"
# Aufrechte Figuren stehen groß im Bild und werden unten angeschnitten, die übrigen passen ganz hinein
TALL = ["goblet_squat", "db_ohp", "curl", "kb_swing", "rdl_db", "walking_lunge", "bw_squat", "mb_slam"]
WIDE = ["row_db", "split_squat", "pullup", "pushup", "mob_lunge_rot", "mob_hip_flexor"]
(FIG / "held").mkdir(exist_ok=True)
(FIG / "klein").mkdir(exist_ok=True)


def cut(path, box=None):
    im = Image.open(path).convert("RGBA")
    if box:
        im = im.crop(box)
    return im.crop(im.getbbox())


held = []
for mid in TALL + WIDE:
    im = cut(SRC / f"{mid}_00.png")
    im.save(FIG / f"held/{mid}.webp", quality=80, alpha_quality=85, method=6)
    held.append(f"  {mid}: {{ source: require('../../assets/figure/held/{mid}.webp'), ratio: {im.width / im.height:.4f}, tall: {str(mid in TALL).lower()} }},")
im = cut(WELCOME)
im = im.crop((0, 0, im.width, int(im.height * 0.66)))
im.save(FIG / "held/willkommen.webp", quality=80, alpha_quality=85, method=6)
klein = []
for sheet in sorted((FIG / "ablauf").glob("*.webp")):
    s = Image.open(sheet)
    w, h = s.width // 4, s.height // 4
    im = cut(sheet, (w * 3, h * 3, w * 4, h * 4))
    im.thumbnail((180, 180))
    im.save(FIG / f"klein/{sheet.name}", quality=78, alpha_quality=80, method=6)
    klein.append(f"  {sheet.stem}: {{ source: require('../../assets/figure/klein/{sheet.name}'), ratio: {im.width / im.height:.4f} }},")
(ROOT / "src/lib/figures.ts").write_text(
    "import type { ImageSourcePropType } from 'react-native';\n\n"
    "/** Erzeugt von tools/anatomie/helden.py. Nicht von Hand ändern. ratio = Breite durch Höhe. */\n"
    "export const HEROES: Record<string, { source: ImageSourcePropType; ratio: number; tall: boolean }> = {\n" + "\n".join(held) + "\n};\n\n"
    "/** Endhaltung je Übung, klein für Listen */\n"
    "export const THUMBS: Record<string, { source: ImageSourcePropType; ratio: number }> = {\n" + "\n".join(klein) + "\n};\n"
)
