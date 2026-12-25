"""Develops a render as the page will, to look at a draft before it is packed.

    python scripts/dev/places/peek.py <in.exr> <out.jpg> <brightness> <1 by day | 0 in the evening>
"""

import sys

import camera
import numpy as np
from PIL import Image

path, to, bright, day = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
c = np.maximum(camera.develop(camera.read(path)[0] * bright, 0), 0)


def mix(a, b):
    return a + (b - a) * day


c = 0.18 * (c * mix(1, 1.1) / 0.18) ** mix(1.3, 1.32)
c = np.clip(c * (1 + c / 25) / (1 + 0.8 * c), 0, 1) ** (1 / 2.2)
grey = (c @ [0.2126, 0.7152, 0.0722])[..., None]
t = np.clip((np.ptp(c, axis=-1)[..., None] - 0.1) / 0.65, 0, 1)
t = t * t * (3 - 2 * t)
c = np.clip(grey + (c - grey) * (1 + mix(1.2, 1.6) * (1 - t)), 0, 1)
Image.fromarray((c * 255).astype("u1")).save(to, quality=92)
print(c.shape, "median", round(float(np.median(c)), 3))
