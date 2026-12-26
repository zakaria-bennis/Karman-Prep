"""Small maps of photographed skies, to see where the bright part of each stands before a lamp is placed there.

    python scripts/dev/places/skylook.py <out folder> <sky> [<sky> ...]        the skies lie in $PLACE_ASSETS (assets.py)

Prints the brightest point as shares of the width and the height (0.5 wide: the middle; 0.5 high: the horizon).
"""
import glob
import os
import sys

import bpy
import numpy as np
from PIL import Image

ROOT = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
W, H = 1440, 720
for sky in sys.argv[2:]:
    picture = bpy.data.images.load(glob.glob(f"{ROOT}/{sky}/*.hdr")[0])
    picture.scale(W, H)
    p = np.empty(W * H * 4, "f4")
    picture.pixels.foreach_get(p)
    p = p.reshape(H, W, 4)[::-1, :, :3]
    y, x = np.unravel_index(p.sum(-1).argmax(), (H, W))
    print(sky, "brightest at", round(x / W, 3), "wide,", round(y / H, 3), "high; median light", np.median(p, (0, 1)).round(3))
    seen = np.clip(p / np.percentile(p[200:360], 97), 0, 1) ** (1 / 2.2)
    Image.fromarray((seen[:400] * 255).astype("u1")).save(os.path.join(sys.argv[1], f"{sky}.jpg"), quality=90)
    bpy.data.images.remove(picture)
