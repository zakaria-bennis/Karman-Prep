"""Past six kilometres the drawn slopes have too few points up and down, and their plots come out in slanting strokes, like a brush. Here they are
evened out along the hill, as so much air and a lens would, before places/plate.py packs the picture. The trees that stand there stay crisp.

    python scripts/dev/vineyards-mend.py <in.exr> <mask.png> <out.exr>       (the mask: vineyards-scene.py mask)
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
bare = (cv2.imread(sys.argv[2], 0) < 40) & (far > 5200)
blur = lambda a, x, y: cv2.GaussianBlur(a, (0, 0), x, sigmaY=y)  # noqa: E731
share = bare.astype("f4")
spread = blur(light * share[..., None], 26, 2.6) / np.maximum(blur(share, 26, 2.6), 1e-3)[..., None]
r = np.random.default_rng(4)
fine, rows = blur(r.normal(size=far.shape).astype("f4"), 1.3, 0.8), blur(r.normal(size=far.shape).astype("f4"), 9, 0.9)
spread *= np.exp(0.10 * fine / fine.std() + 0.09 * rows / rows.std())[..., None]
spread += ((spread @ camera.LUMA)[..., None] - spread) * 0.22
on = blur(np.clip((far - 5600) / 1400, 0, 1).astype("f4") * share, 0.7, 0.7) * share * 0.78
light = light + (spread - light) * on[..., None]
channels = {"Combined": np.ascontiguousarray(light, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k], "f4") for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage, "compression": OpenEXR.ZIP_COMPRESSION}, channels).write(sys.argv[3])
