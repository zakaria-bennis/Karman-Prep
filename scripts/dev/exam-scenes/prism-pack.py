"""Packs what prism.py rendered into the scene's pictures. Run from the repository, with numpy, pillow and OpenEXR:
   python scripts/dev/exam-scenes/prism-pack.py <work folder> <night|day> <wide|small>"""
import math
import sys
from pathlib import Path

import numpy as np
import OpenEXR
from PIL import Image, ImageDraw

WORK, LIGHT, CARD = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
OUT = Path("public/exam-scenes/prism")
# the same numbers as in prism.py
EYE, AT, SIZE, TALL, TURN = math.radians(52), (3.95, -0.16), 0.40, 0.42, 8.0
ACROSS, MIDDLE = (9.0, 4.5) if CARD == "wide" else (3.52, 4.13)


def load(kind: str) -> np.ndarray:
    channels = OpenEXR.File(str(WORK / f"{LIGHT}-wide-{kind}.exr")).parts[0].channels
    whole = np.asarray(next(iter(channels.values())).pixels, np.float32)[..., :3]
    if CARD == "wide":
        return whole
    # the phone's card is a part of the wide picture, made smaller
    unit = whole.shape[1] / 9
    part = whole[:, round((MIDDLE - ACROSS / 2) * unit) : round((MIDDLE + ACROSS / 2) * unit)]
    return np.stack([np.asarray(Image.fromarray(part[..., c]).resize((732, 208), Image.Resampling.BOX)) for c in range(3)], -1)


def save(a: np.ndarray, name: str, quality: int, alpha: Image.Image | None = None, part: float = 1) -> None:
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).convert("RGB")
    if alpha:
        im.putalpha(alpha)
    if part < 1 and CARD == "wide":
        im = im.resize((round(im.width * part), round(im.height * part)), Image.Resampling.LANCZOS)
    im.save(OUT / f"{LIGHT}-{CARD}{name}.webp", quality=quality, alpha_quality=80, method=6)
    print(name or "room", im.size, (OUT / f"{LIGHT}-{CARD}{name}.webp").stat().st_size // 1024, "KB")


OUT.mkdir(parents=True, exist_ok=True)
room, sun, colors = load("room"), load("sun"), load("colors")
tall, wide = room.shape[:2]
save(np.sqrt(room / 2), "", 84, None, 0.7)
flat = sun.mean(-1)
soft = Image.fromarray(flat).resize((wide * 6 // tall, 6), Image.Resampling.BOX)
wash = np.asarray(soft.resize((wide, tall), Image.Resampling.BICUBIC))
save(np.repeat(((flat / wash - 1) * 1.6 + 0.5)[..., None], 3, -1), "-relief", 60, None, 0.8)


def seen(x: float, y: float, z: float) -> tuple[float, float]:
    """Where a point over the table stands in the picture."""
    up = y * math.sin(EYE) + z * math.cos(EYE)
    return ((x - MIDDLE) / ACROSS + 0.5) * wide, tall / 2 - up / ACROSS * wide


points = [
    seen(AT[0] + SIZE * math.cos(math.radians(a + TURN)), AT[1] + SIZE * math.sin(math.radians(a + TURN)), z)
    for a in (-117, 3, 123)
    for z in (0, TALL)
]
# the outline of the glass: the hull of its six corners
hull: list[tuple[float, float]] = []
at = min(points)
while at not in hull:
    hull.append(at)
    to = points[0] if points[0] != at else points[1]
    for q in points:
        if (to[0] - at[0]) * (q[1] - at[1]) - (to[1] - at[1]) * (q[0] - at[0]) < 0:
            to = q
    at = to
big = Image.new("L", (wide * 4, tall * 4))
ImageDraw.Draw(big).polygon([(x * 4, y * 4) for x, y in hull], fill=255)
mask = big.resize((wide, tall), Image.Resampling.BOX)
x0 = ((3.5 - MIDDLE) / ACROSS + 0.5) * wide
box = (round(x0), 0, round(x0 + wide / ACROSS), tall)
crop = colors[:, box[0] : box[2]]
save(np.sqrt(crop / 1.2), "-glass", 88, mask.crop(box))
