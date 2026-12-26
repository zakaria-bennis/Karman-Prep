"""Makes the vineyards' map of distances a third as heavy, right after places/plate.py: from this high no one sees that a vine is nearer than the
ground beside it, but written down dot for dot it weighs a megabyte. Distances on land are evened out over five dots, what grows and what lies
still over nine; the skyline, the river and its banks stay as they are.

    python scripts/dev/vineyards-depth.py public/places/vineyards
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

file = sys.argv[1] + "/depth.webp"
was = np.asarray(Image.open(file).convert("RGB"))
far, soft, mask = (was[..., k].copy() for k in range(3))
sky, wet = far >= 253, mask > 170
edge = cv2.dilate((sky | wet).astype("u1"), np.ones((9, 9), "u1")) > 0
even = cv2.medianBlur(cv2.medianBlur(far, 5), 5)
far = np.where(edge, far, even)
land = np.where(wet, 0, mask).astype("f4")
share = cv2.blur((~wet).astype("f4"), (15, 15)) + 1e-3
grown = np.where(cv2.blur(land, (15, 15)) / share > 45, 115, 0).astype("u1")
mask = np.where(wet, mask, cv2.medianBlur(grown, 9))
Image.fromarray(np.stack([far, soft, mask], -1).astype("u1")).save(file, lossless=True, method=6)
print("depth.webp", os.path.getsize(file) // 1000, "KB; changed by", np.abs(far.astype(int) - was[..., 0]).mean().round(2), "steps on average")
