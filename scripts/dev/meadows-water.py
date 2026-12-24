"""Where a render shows open water, as the mask that lets it live on the page (plate.py, $PLACE_MASK): everything as smooth as a
mirror, by the render's own roughness.

    python scripts/dev/meadows-water.py <day.exr> <mask.png>
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

parts = OpenEXR.File(sys.argv[1]).parts
rough = next(v.pixels for q in parts for k, v in q.channels.items() if "Denoising Roughness" in f"{q.name()}{k}")
there = sum(np.abs(np.asarray(v.pixels, "f4")) for q in parts for k, v in q.channels.items() if "Position" in f"{q.name()}{k}")
while there.ndim > 2:
    there = there.sum(-1)
wet = ((np.asarray(rough, "f4").reshape(there.shape) < 0.30) & (there > 0) & (there < 1e6)).astype("f4")  # the sky is nowhere
Image.fromarray((np.clip(gaussian_filter(wet, 0.8), 0, 1) * 255).astype("u1")).save(sys.argv[2])
print(f"water: {wet.mean():.0%} of the picture")
