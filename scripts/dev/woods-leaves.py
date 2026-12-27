"""Where the wind may move a wood's picture: a soft mask of what is green (or gold: hue "warm"; or in blossom: "violet") and near, for plate.py.

    python scripts/dev/woods-leaves.py <day.exr> <mask.png> <near: metres> [green|warm|violet]
    PLACE_MASK=<mask.png> python scripts/dev/places/plate.py ...

It is soft on purpose: a mask with edges tears the leaves apart as they move.
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

path, to, near = sys.argv[1], sys.argv[2], float(sys.argv[3])
found = {f"{p.name()}.{k}": c.pixels for p in OpenEXR.File(path).parts for k, c in p.channels.items()}
c = next(v for k, v in found.items() if "Combined" in k)[..., :3].astype("f4")
where = np.stack([next(v for k, v in found.items() if k.endswith("Position." + a)) for a in "XYZ"], -1)
far = np.where(np.abs(where).sum(-1) < 1e-3, 1e5, np.linalg.norm(where, axis=-1))
r, g, b = np.moveaxis(c / (c.sum(-1, keepdims=True) + 1e-5), -1, 0)
kind = (sys.argv[4:] or ["green"])[0]
leaf = np.clip((r - b - 0.2) * 5, 0, 1) if kind == "warm" else np.clip((g - np.maximum(r, b)) * 14, 0, 1)
if kind == "violet":  # blossom from pink to blue, and the green about it
    leaf = np.maximum(leaf, np.clip((np.minimum(np.maximum(r, b), b * 1.25) - g - 0.03) * 10, 0, 1))
leaf = gaussian_filter(leaf * np.clip((near - far) / near * 3, 0, 1), c.shape[1] / 160)
Image.fromarray((np.clip(leaf * 1.5, 0, 1) * 255).astype("u1")).save(to)
