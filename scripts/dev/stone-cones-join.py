"""Lays a band that was drawn again (PLACE_CROP="0 1 0.10 0.78") into the whole picture, softly at its edges, for plate.py.

    python scripts/dev/stone-cones-join.py <whole.exr> <band.exr> <bottom, 0 to 1> <out.exr>
"""
import os
import sys

import numpy as np
import OpenEXR

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

(light, where, _), (new, there, _) = camera.read(sys.argv[1]), camera.read(sys.argv[2])
rows = len(light)
end = rows - round(float(sys.argv[3]) * rows)
start = end - len(new)
gap = min(range(start - 2, start + 3), key=lambda k: np.abs(where[k + 40 : k + 60] - there[40:60]).mean())  # to the very row
print("band from row", gap, "to", gap + len(new), "of", rows)
part = slice(gap, gap + len(new))
k = np.arange(len(new))
share = np.clip(np.minimum(k, len(new) - 1 - k) / 24, 0, 1)[:, None, None].astype("f4")
light[part] = light[part] * (1 - share) + new * share
where[part] = np.where(share > 0.5, there, where[part])
channels = {"Combined": np.ascontiguousarray(light, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., i], "f4") for i, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage, "compression": OpenEXR.ZIP_COMPRESSION}, channels).write(sys.argv[4])
