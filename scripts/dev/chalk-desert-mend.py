"""Two faults of the full-size drawing of December 26, mended before plate.py packs it:
holes in two far rocks (the block each was cut from was too narrow: the inside shows, black), filled from the stone round them;
and upright bands in the sand past ninety metres, where ripples narrower than a dot beat against the dots.

    python scripts/dev/chalk-desert-mend.py <in.exr> <out.exr> <day.exr>      the holes are looked for in the day
"""
import os
import sys

import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import binary_dilation, find_objects, label

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

light, where, _ = camera.read(sys.argv[1])
day = camera.read(sys.argv[3], 0)[0]
far = np.hypot(where[..., 0], where[..., 1])
gray = day @ camera.LUMA
blur = lambda a, x, y: cv2.GaussianBlur(a, (0, 0), x, sigmaY=y)  # noqa: E731

black, count = label((gray < 0.045) & (far > 200) & (far < 5500))
for spot in find_objects(black):
    h, w = (q.stop - q.start for q in spot)
    if h < 6 or w < 5:  # narrower ones are true cracks and shade
        continue
    print("a hole", spot[1].start, spot[0].start, w, h)
    y0, x0 = max(spot[0].start - 12, 0), max(spot[1].start - 12, 0)
    cut = np.s_[y0 : spot[0].stop + 12, x0 : spot[1].stop + 12]
    gone = binary_dilation(black[cut] > 0, iterations=2)
    patch = np.stack([cv2.inpaint(light[cut][..., k].astype("f4"), gone.astype("u1"), 3, cv2.INPAINT_NS) for k in range(3)], -1)
    grain = np.random.default_rng(3).normal(1, 0.06, gone.shape)[..., None]
    light[cut] = np.where(gone[..., None], np.maximum(patch, 0) * grain, light[cut])

# sand: by its colour, in sun and in shade, and lying low
share = day / np.maximum(gray, 1e-4)[..., None]
sand = np.clip((share[..., 0] - share[..., 2] - 0.38) / 0.08, 0, 1) * (where[..., 2] < 3.5) * (far > 60) * (far < 700)
sand = cv2.erode(sand.astype("f4"), np.ones((3, 3), "u1"))
level = light @ camera.LUMA
near = blur(sand, 1.6, 1.0)
fine = level - blur(level * sand, 1.6, 1.0) / np.maximum(near, 1e-3)
wide = blur(sand, 13, 0.9)
even = blur(level * sand, 13, 0.9) / np.maximum(wide, 1e-3) + fine
# never across the edge of a shadow, where the light really changes
step = np.abs(even - level) / np.maximum(level, 1e-4)
on = sand * np.clip((far - 75) / 40, 0, 1) * np.clip((0.16 - step) / 0.08, 0, 1) * (wide > 0.1)
print("sand evened on", round(float((on > 0.5).mean()) * 100, 1), "% of the picture")
light = light * (1 + on * (even / np.maximum(level, 1e-4) - 1))[..., None]
channels = {"Combined": np.ascontiguousarray(light, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k], "f4") for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage, "compression": OpenEXR.ZIP_COMPRESSION}, channels).write(sys.argv[2])
