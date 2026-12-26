"""Where the lake lies in the picture of the blue crater, white on black, for PLACE_MASK of places/plate.py.

    python scripts/dev/blue-crater-mask.py <day.exr> <mask.png>
"""

import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import binary_opening, gaussian_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

where = camera.read(sys.argv[1])[1]
seen = np.abs(where).sum(-1) > 1e-3
# the water is level: the ground beside it rises at once
wet = seen & (np.abs(where[..., 2]) < 0.10) & (where[..., 1] < 1152)
wet = ~binary_opening(~binary_opening(wet, np.ones((3, 3))), np.ones((5, 5)))
Image.fromarray((gaussian_filter(wet.astype("f4"), 0.7) * 255).astype("u1")).save(sys.argv[2])
print("water", round(float(wet.mean()), 3))
