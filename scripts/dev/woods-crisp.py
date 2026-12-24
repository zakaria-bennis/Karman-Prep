"""Two things to do to a render before places/plate.py, so that its leaves stay leaves.

    python scripts/dev/woods-crisp.py /tmp/day.exr <the brightness plate.py will be given> [how much sharper, 0]

1. White is held to what the page can show. A gap of sky in a dark wood may be a hundred times brighter than the leaves, and
   plate.py writes its pictures as shares of the brightest light: with the sky left as it is, the leaves had 20 steps out of
   255, and packing them rubbed every vein away. The page shows all light over 3 as white anyway.
2. If asked: the finest detail is brought out a little, as every camera does. No more than a good lens shows.
"""
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

LUMA = np.array([0.2126, 0.7152, 0.0722], "f4")
WHOLE, WHITE = 1.4, 3.0  # what is below the first is left alone, and nothing goes over the second

path, gain = sys.argv[1], float(sys.argv[2])
much = float(sys.argv[3]) if len(sys.argv) > 3 else 0
file = OpenEXR.File(path)
for part in file.parts:
    for name, channel in part.channels.items():
        if "Combined" not in name or channel.pixels.ndim < 3:
            continue
        p = channel.pixels
        light = p[..., :3].astype("f4") * gain
        most = light.max(-1)
        over = np.maximum(most - WHOLE, 0) / (WHITE - WHOLE)
        held = np.where(most > WHOLE, WHOLE + (WHITE - WHOLE) * (1 - np.exp(-over)), most)
        light *= (held / np.maximum(most, 1e-6))[..., None] / gain
        if much:
            fine = np.log(np.maximum(light @ LUMA, 0) + 1e-5)
            edge = np.clip(sum(k * (fine - gaussian_filter(fine, s)) for s, k in ((0.9, 1.0), (2.2, 0.45))), -0.5, 0.35)
            light *= np.exp(much * edge)[..., None]
        p[..., :3] = light
file.write(path)
