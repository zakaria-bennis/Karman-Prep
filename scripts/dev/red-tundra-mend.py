"""Far off, past fourteen kilometres, the drawn land has too few points up and down: a steep bluff there comes out in upright streaks.
Here they are spread into one another, sideways and by distance, as air and a lens would, before plate.py packs the picture.

    python scripts/dev/red-tundra-mend.py <in.exr> <out.exr>
"""
import os
import sys

import cv2
import numpy as np
import OpenEXR

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

light, where, _ = camera.read(sys.argv[1])
far = np.hypot(where[..., 0], where[..., 1])
on = np.clip((far - 13500) / 2500, 0, 1).astype("f4")
# only among the far land's own dots: no sky, nothing near
share = (far > 12500).astype("f4")
blur = lambda a, x, y: cv2.GaussianBlur(a, (0, 0), x, sigmaY=y)  # noqa: E731
spread = blur(light * share[..., None], 16, 2.2) / np.maximum(blur(share, 16, 2.2), 1e-3)[..., None]
grain = np.random.default_rng(4).normal(size=far.shape).astype("f4")
grain = blur(grain, 1.6, 0.9)
spread = spread * np.exp(0.10 * grain / grain.std())[..., None]
gray = spread @ camera.LUMA
spread = spread + (gray[..., None] * (1.0, 0.98, 0.95) - spread) * 0.35  # and less of the plain's red on bare rock
light = light + (spread - light) * (on * 0.88)[..., None]
channels = {"Combined": np.ascontiguousarray(light, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k], "f4") for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage, "compression": OpenEXR.ZIP_COMPRESSION}, channels).write(sys.argv[2])
