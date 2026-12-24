"""What every camera does to its picture, and a renderer does not: brings the finest detail out a little.

    python scripts/dev/woods-crisp.py /tmp/day.exr [how much, 0.55]      (once, before places/plate.py)
"""
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

path, much = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 0.55
file = OpenEXR.File(path)
for part in file.parts:
    for name, channel in part.channels.items():
        if "Combined" not in name or channel.pixels.ndim < 3:
            continue
        p = channel.pixels
        fine = np.log(np.maximum(p[..., :3].astype("f4") @ np.array([0.2126, 0.7152, 0.0722], "f4"), 0) + 1e-5)
        edge = np.clip(sum(k * (fine - gaussian_filter(fine, s)) for s, k in ((0.9, 1.0), (2.2, 0.45))), -0.5, 0.35)
        p[..., :3] = p[..., :3] * np.exp(much * edge)[..., None]
file.write(path)
