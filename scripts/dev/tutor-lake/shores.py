"""The shores behind the lake, as three cut-outs in one picture (r: mountains, g: hills, b: trees), taken from the places
we already have (public/places, measured land and scanned trees, credits there).
  python scripts/dev/tutor-lake/shores.py public/tutor-lake/shores.webp"""
import sys
import numpy as np
from PIL import Image, ImageFilter

WIDE, HIGH = 2048, 256


def cut(place, tall, shift=0.0, flip=False, bright=False):
    d = np.asarray(Image.open(f"public/places/{place}/depth.webp").convert("RGB")).astype(int)
    h, w, _ = d.shape
    line = int(np.median([np.argmax(d[:, x, 2] > 128) for x in range(w // 3, 2 * w // 3)]))
    if bright:  # the fine twigs are in the picture itself, not in its depths
        p = np.asarray(Image.open(f"public/places/{place}/night.webp").convert("L")).astype(float)
        k = p.shape[1] / w
        line, w = int(line * k), p.shape[1]
        up = int(w * tall)
        band = p[line - up : line]
        sky = np.median(band[: up // 6], 0)
        a = 1 - np.clip((band / np.maximum(sky, 1) - 0.30) / 0.45, 0, 1)
        a[int(up * 0.86) :] = 1
    else:
        up = int(w * tall)
        a = (d[line - up : line, :, 0] < 250).astype(float)
    if flip:
        a = a[:, ::-1]
    a = np.roll(a, int(shift * a.shape[1]), 1)
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((WIDE, HIGH), Image.LANCZOS)).copy()


# how much of the picture's width each cut-out is tall (the page's shader knows these: TALL)
far = cut("lake", 0.16)
hills = cut("island-lake", 0.20, flip=True)
hills[:129, :110] = 0  # a branch that hung into that picture
trees = cut("dawn-jetty", 0.10, bright=True)
Image.fromarray(np.stack([far, hills, trees], -1)).save(sys.argv[1], lossless=True, method=6)
