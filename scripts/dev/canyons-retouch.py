"""Takes a spoiled spot (a torn edge of a scan) out of a finished render by laying good rock from the same picture over
it, feathered, its brightness matched. Before scripts/dev/canyons-grade.py.

    python scripts/dev/canyons-retouch.py <render.exr> <mended.exr> x0,y0,x1,y1,dx,dy ...

Each spot is a box in dots; the rock comes from the box moved by dx,dy. The cenote, at 1920 by 1200, day and night:
    266,540,445,637,390,28 1774,316,1804,374,-38,0 1794,374,1834,434,34,0
"""
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

EDGE = 16
file = OpenEXR.File(sys.argv[1])
layers = [c for p in file.parts for k, c in p.channels.items() if "Combined" in k or "Denoising Albedo" in k]
for spot in sys.argv[3:]:
    x0, y0, x1, y1, dx, dy = map(int, spot.split(","))
    rows, cols = slice(y0 - EDGE, y1 + EDGE), slice(x0 - EDGE, x1 + EDGE)
    y, x = np.mgrid[rows, cols]
    inside = ((y > y0) & (y < y1) & (x > x0) & (x < x1)).astype("f4")
    much = np.clip(gaussian_filter(inside, 5) * 1.15 - 0.05, 0, 1)[..., None]
    rim = much[..., 0] < 0.5
    for layer in layers:
        old = layer.pixels[rows, cols, :3].astype("f4")
        new = layer.pixels[y0 - EDGE + dy : y1 + EDGE + dy, x0 - EDGE + dx : x1 + EDGE + dx, :3].astype("f4")
        new = new * (np.median(old[rim], 0) / np.maximum(np.median(new[rim], 0), 1e-4))
        layer.pixels[rows, cols, :3] = (old + (new - old) * much).astype(layer.pixels.dtype)
file.write(sys.argv[2])
