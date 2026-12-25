"""Makes a wood's pictures small enough to serve (2.5 MB a place, still pictures included), after plate.py:

    python scripts/dev/woods-pack.py <name> [quality] [near] [edges.exr]

`near`, in metres: nearer than this, the distance kept is that of whatever lies behind (the mask says how much of
each dot a near tree covers), so that mist can lie behind a twig thinner than a dot.
The two lights are saved again at `quality`; the distances keep their full depth where the eye can tell (edges), and
the mask is kept in 16 steps. Nothing visible is lost: compare with place-look.mjs.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

name, quality = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 84
folder = f"public/places/{name}"
for light in ("day", "night"):
    path = f"{folder}/{light}.webp"
    Image.open(path).convert("RGB").save(path, quality=quality, method=6)
path = f"{folder}/depth.webp"
d = np.array(Image.open(path).convert("RGB"))
near = float(sys.argv[3]) if len(sys.argv) > 3 else 0
if near:
    close = d[..., 0] < 255 * np.log(near / 2) / np.log(30000)  # plate.py's scale: 2 m to 60 km
    close = gaussian_filter(close.astype("f4"), 1.0) > 0.02
    # filled in from round about, from the nearest first, with no edge anywhere
    sky = d[..., 0] == 255
    low = np.arange(len(sky)) > np.where(sky.mean(1) > 0.3)[0].max()
    seen = ~close & ~(sky & low[:, None])  # no sky low down
    behind, sure = np.zeros(close.shape, "f4"), np.zeros(close.shape, "f4")
    for size in (2, 6, 18, 54, 160):
        weight = gaussian_filter(seen.astype("f4"), size)
        value = gaussian_filter(np.where(seen, d[..., 0], 0).astype("f4"), size) / np.maximum(weight, 1e-6)
        share = np.clip(weight * 8, 0, 1) * (1 - sure)
        behind, sure = behind + value * share, sure + share
    d[..., 0] = np.where(close, behind / np.maximum(sure, 1e-6), d[..., 0])
if len(sys.argv) > 4:  # the distance as an average over each dot (woods-kit.py), so that nothing drawn by it is stepped
    import OpenEXR

    found = {k: c.pixels for p in OpenEXR.File(sys.argv[4]).parts for k, c in p.channels.items()}
    mean = next(v for k, v in found.items() if "Mist" in k) * 250.0
    d[..., 0] = np.where(mean > 245, d[..., 0], np.log(np.maximum(mean, 2) / 2) / np.log(30000) * 255 + 0.5)
d[..., 0] = d[..., 0] // 2 * 2 + (d[..., 0] == 255)
d[..., 1] = d[..., 1] // 2 * 2 + (d[..., 1] == 255)
d[..., 2] = np.round(d[..., 2] / 17.0) * 17
Image.fromarray(d).save(path, lossless=True, quality=100, method=6)
print({f: os.path.getsize(f"{folder}/{f}") // 1000 for f in sorted(os.listdir(folder))}, "KB")
