"""Where the picture of the green headland is water, for places/plate.py's $PLACE_MASK: every point at the sea's level.

    python scripts/dev/green-headland-mask.py /tmp/day.exr /tmp/mask.png <feet, metres above the sea>
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter, median_filter, minimum_filter

source, out, feet = sys.argv[1], sys.argv[2], float(sys.argv[3])
at = {}
for part in OpenEXR.File(source).parts:
    for key, channel in part.channels.items():
        if "Position" in f"{part.name() or ''}.{key}":
            at[key[-1]] = channel.pixels.astype("f8")
level = at["Z"] + feet + (at["X"] ** 2 + at["Y"] ** 2) / 14.9e6
nothing = np.abs(at["X"]) + np.abs(at["Y"]) + np.abs(at["Z"]) < 1e-3
water = (np.abs(level) < 1.7) & ~nothing
clean = median_filter(water.astype("f4"), 5)
soft = gaussian_filter(minimum_filter(clean, 3), 1.2)  # a little inside its edge: nothing on the shore may move
Image.fromarray((np.clip(soft, 0, 1) * 255).astype("u1")).save(out)
print("water", round(float(water.mean()), 3))
