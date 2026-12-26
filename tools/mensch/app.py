"""Macht aus den Renderbildern von MO und NIA alles, was die App braucht, und schreibt src/lib/figures.ts und src/lib/bodyMapHits.ts.

Aufruf: python3 app.py <ordner> <zeiten.json> [ffmpeg]
<ordner> enthält je Figur (mo, nia):
  v_<figur>/<id>_00..29.png     Ablauf, 30 Bilder von der Start- bis zur Endhaltung
  an_<figur>/<ansicht>/<id>_00.png und _01.png   Start und Ende von vorn (vorne), der Seite (seite) und hinten (hinten)
  held_<figur>/<id>_00.png      große Trainingsbilder, dazu willkommen_00.png und ruhe_00.png (ruhiger Stand von vorn)
  k_<figur>/M_front.png, M_back.png mit .npy, .json und _farbig.png
zeiten.json kommt aus zeiten.js: Dauer einer Wiederholung je Übung und ob sie gehalten wird."""
import json
import math
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC, TIMES = Path(sys.argv[1]), json.load(open(sys.argv[2]))
FFMPEG = sys.argv[3] if len(sys.argv) > 3 else "ffmpeg"
ROOT = Path(__file__).resolve().parents[2]
FIG = ROOT / "assets/figure"
FIGURES = ("mo", "nia")
VIEWS = {"front": "vorne", "side": "seite", "back": "hinten"}
STAGE = (0x2A, 0x20, 0x1A)  # gleiche Farbe wie STAGE in src/theme/colors.ts
VW, VH, FPS, N = 648, 540, 30, 30
# Aufrechte Figuren stehen groß im Bild und werden unten angeschnitten, die übrigen passen ganz hinein
TALL = ["goblet_squat", "db_ohp", "curl", "kb_swing", "rdl_db", "walking_lunge", "bw_squat", "mb_slam"]
WIDE = ["row_db", "split_squat", "pullup", "pushup", "mob_lunge_rot", "mob_hip_flexor"]
MW, MH, GW, GH = 480, 1056, 40, 88  # Körperkarte und Tipp-Raster
MIN_CELLS = 6  # kleinere Reste am Rand sind keine wählbare Fläche
HIDDEN = {"front": ("calves", "hamstrings", "triceps", "gluteals"), "back": ("abdominals", "biceps", "quadriceps", "hip_flexors")}


def cut(path):
    im = Image.open(path).convert("RGBA")
    return im.crop(im.getbbox())


def save(im, path, quality=80):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, quality=quality, alpha_quality=85, method=6)


def progress(ms, t):
    """Wie progressAt in src/lib/moves.ts"""
    p = (ms % t["ms"]) / t["ms"]
    if t["hold"]:
        return 0.5 + 0.5 * math.sin(p * 2 * math.pi)
    x = p * 2 if p < 0.5 else (1 - p) * 2
    return 0.5 - 0.5 * math.cos(math.pi * x)


def fit(size, w, h):
    k = min(w / size[0], h / size[1])
    return max(1, round(size[0] * k)), max(1, round(size[1] * k))


def video(fig, mid):
    out = FIG / fig / f"ablauf/{mid}.mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    frames = []
    for i in range(N):
        im = Image.open(SRC / f"v_{fig}/{mid}_{i:02d}.png").convert("RGBA")
        im = im.resize(fit(im.size, VW - 36, VH - 28), Image.LANCZOS)
        page = Image.new("RGB", (VW, VH), STAGE)
        page.paste(im, ((VW - im.width) // 2, VH - 14 - im.height), im)
        frames.append(page.tobytes())
    t = TIMES[mid]
    count = round(t["ms"] / 1000 * FPS)
    cmd = [FFMPEG, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{VW}x{VH}", "-r", str(FPS), "-i", "-", "-an",
           "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
           "-c:v", "libx264", "-profile:v", "main", "-preset", "veryslow", "-crf", "25", "-g", str(count), "-movflags", "+faststart", "-map_metadata", "-1", str(out)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for k in range(count):
        p.stdin.write(frames[round(progress(k / count * t["ms"], t) * (N - 1))])
    p.stdin.close()
    assert p.wait() == 0, mid


def views(fig, mid):
    """Je Ansicht ein Bild: links Start, rechts Ende, im selben Maßstab"""
    for key, name in VIEWS.items():
        ims = [Image.open(SRC / f"an_{fig}/{name}/{mid}_0{i}.png").convert("RGBA") for i in (0, 1)]
        boxes = [im.getbbox() for im in ims]
        ims = [im.crop((b[0], 0, b[2], im.height)) for im, b in zip(ims, boxes)]
        k = min(1, 300 / ims[0].height, 270 / max(im.width for im in ims))
        page = Image.new("RGBA", (VW, 324))
        for i, im in enumerate(ims):
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            page.paste(im, (VW * (1 + 2 * i) // 4 - im.width // 2, 312 - im.height), im)
        save(page, FIG / fig / f"ansicht/{mid}-{key}.webp", 74)


def body_map(fig):
    rows, keys, muscles = {}, {}, {}
    for view in ("front", "back"):
        base = SRC / f"k_{fig}/M_{view}.png"
        small = Image.open(base).convert("RGBA").resize((MW, MH), Image.LANCZOS)
        ids, names = np.load(f"{base}.npy"), json.load(open(f"{base}.json"))
        a = np.asarray(small).astype(np.float32)
        rgb, al = a[..., :3], a[..., 3:]
        out = FIG / fig / "karte"
        save(small, out / f"{view}.webp", 84)
        lum = (rgb @ np.array([0.45, 0.4, 0.15], np.float32))[..., None]
        calm = np.clip(lum * np.array([0.86, 0.77, 0.70], np.float32) * 0.8 + 10, 0, 255)
        save(Image.fromarray(np.concatenate([calm, al], 2).astype(np.uint8)), out / f"{view}-ruhig.webp")
        ch, cw = ids.shape[0] // GH, ids.shape[1] // GW
        cells = ids[: GH * ch, : GW * cw].reshape(GH, ch, GW, cw).transpose(0, 2, 1, 3).reshape(GH, GW, -1)
        counts = np.stack([(cells == g).sum(2) for g in range(len(names))], 2)
        grid = np.where(counts.max(2) * 4 > cells.shape[2], counts.argmax(2), -1)
        used = [g for g in range(len(names)) if (grid == g).sum() >= MIN_CELLS and names[g] not in HIDDEN[view]]
        hot = np.asarray(Image.open(f"{str(base)[:-4]}_farbig.png").convert("RGBA").resize((MW, MH), Image.LANCZOS)).astype(np.float32)[..., :3]
        for g in used:
            m = Image.fromarray(((ids == g) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(5)).resize((MW, MH), Image.LANCZOS)
            ma = np.asarray(m).astype(np.float32)[..., None] / 255 * al
            save(Image.fromarray(np.concatenate([np.where(ma > 0, hot, 0), ma], 2).astype(np.uint8)), out / f"{view}-{names[g]}.webp")
        keys.update({chr(97 + g): names[g] for g in used})
        rows[view] = ["".join(chr(97 + g) if g in used else "." for g in r) for r in grid]
        muscles[view] = [names[g] for g in used]
    return rows, keys, muscles


req = lambda p: f"require('../../assets/figure/{p}')"
ids = sorted(TIMES)
body, hits, keys = [], [], {}
for fig in FIGURES:
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(lambda i: (video(fig, i), views(fig, i)), ids))
    body.append(f"  {fig}: {{")
    im = cut(SRC / f"held_{fig}/willkommen_00.png")
    im = im.crop((0, 0, im.width, int(im.height * 0.66)))
    save(im, FIG / fig / "held/willkommen.webp")
    body.append(f"    welcome: {{ source: {req(f'{fig}/held/willkommen.webp')}, ratio: {im.width / im.height:.4f} }},")
    im = cut(SRC / f"held_{fig}/ruhe_00.png")
    im.thumbnail((900, 900), Image.LANCZOS)
    save(im, FIG / fig / "held/stehend.webp", 84)
    body.append(f"    standing: {{ source: {req(f'{fig}/held/stehend.webp')}, ratio: {im.width / im.height:.4f} }},")
    body.append("    heroes: {")
    for mid in TALL + WIDE:
        im = cut(SRC / f"held_{fig}/{mid}_00.png")
        save(im, FIG / fig / f"held/{mid}.webp")
        body.append(f"      {mid}: {{ source: {req(f'{fig}/held/{mid}.webp')}, ratio: {im.width / im.height:.4f}, tall: {str(mid in TALL).lower()} }},")
    body.append("    },\n    thumbs: {")
    for mid in ids:
        im = cut(SRC / f"v_{fig}/{mid}_{N - 1}.png")
        im.thumbnail((240, 240), Image.LANCZOS)
        save(im, FIG / fig / f"klein/{mid}.webp", 78)
        body.append(f"      {mid}: {{ source: {req(f'{fig}/klein/{mid}.webp')}, ratio: {im.width / im.height:.4f} }},")
    body.append("    },\n    moves: {")
    for mid in ids:
        body.append(f"      {mid}: {{ video: {req(f'{fig}/ablauf/{mid}.mp4')}, " + ", ".join(f"{v}: {req(f'{fig}/ansicht/{mid}-{v}.webp')}" for v in VIEWS) + " },")
    body.append("    },\n    body: {")
    rows, k, muscles = body_map(fig)
    keys.update(k)
    hits.append(f"  {fig}: {{")
    for view in ("front", "back"):
        body.append(f"      {view}: {{\n        color: {req(f'{fig}/karte/{view}.webp')},\n        calm: {req(f'{fig}/karte/{view}-ruhig.webp')},\n        muscles: {{")
        body += [f"          {m}: {req(f'{fig}/karte/{view}-{m}.webp')}," for m in muscles[view]] + ["        },\n      },"]
        hits += [f"    {view}: ["] + [f"      '{r}'," for r in rows[view]] + ["    ],"]
    hits.append("  },")
    body.append("    },\n  },")

(ROOT / "src/lib/figures.ts").write_text(
    "import type { ImageSourcePropType } from 'react-native';\n\nimport type { BodyView } from './bodyMap';\nimport type { Figure } from './figure';\n\n"
    "type Picture = { source: ImageSourcePropType; /** Breite durch Höhe */ ratio: number };\n"
    "/** video: eine Wiederholung als Schleife. front, side, back: links Start, rechts Ende. */\n"
    "export type MoveMedia = { video: number; front: ImageSourcePropType; side: ImageSourcePropType; back: ImageSourcePropType };\n"
    "export type FigureMedia = {\n  welcome: Picture;\n  standing: Picture;\n  /** Große Trainingsbilder. tall: steht aufrecht und wird unten angeschnitten */\n  heroes: Record<string, Picture & { tall: boolean }>;\n"
    "  /** Endhaltung je Übung, klein für Listen */\n  thumbs: Record<string, Picture>;\n  moves: Record<string, MoveMedia>;\n"
    "  body: Record<BodyView, { color: ImageSourcePropType; calm: ImageSourcePropType; muscles: Record<string, ImageSourcePropType> }>;\n};\n\n"
    "/** Erzeugt von tools/mensch/app.py. Nicht von Hand ändern. */\nexport const FIGURES: Record<Figure, FigureMedia> = {\n" + "\n".join(body) + "\n};\n")
(ROOT / "src/lib/bodyMapHits.ts").write_text(
    "/** Erzeugt von tools/mensch/app.py. Nicht von Hand ändern. Ein Buchstabe je Feld: welcher Muskel dort liegt. */\nexport const HIT_KEYS: Record<string, string> = {\n"
    + "\n".join(f"  {k}: '{v}'," for k, v in sorted(keys.items())) + "\n};\n\nexport const HIT_ROWS = {\n" + "\n".join(hits) + "\n};\n")
