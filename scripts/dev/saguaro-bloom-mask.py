"""What the wind moves in the saguaro picture, as a mask for plate.py ($PLACE_MASK): white on bushes and their flowers, black on
soil, stones and cacti, and black for some dots round every cactus, so that no nodding branch drags a piece of it along.

    MAP=1 python scripts/dev/saguaro-bloom-scene.py day map.exr 1920 1200 1
    python scripts/dev/saguaro-bloom-mask.py map.exr mask.png

After packing, the part of the mask above the horizon, where nothing sways, takes something else: how much of every dot is open sky, in the evening
(the upper four bits) and by day (the lower four), as the drawings know it. With it the moving clouds reach every spine and bud (`scene.ts`, `edged`).

    python scripts/dev/saguaro-bloom-mask.py sky public/places/saguaro-bloom saguaro-bloom-day.exr saguaro-bloom-night.exr
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

if sys.argv[1] == "sky":
    import json

    folder, *drawn = sys.argv[2:]
    info = json.load(open(f"{folder}/plate.json"))
    depth = np.array(Image.open(f"{folder}/depth.webp").convert("RGB"))
    h, w = depth.shape[:2]
    free = []
    for path in drawn:
        both = next(v.pixels for p in OpenEXR.File(path).parts for k, v in p.channels.items() if "Combined" in f"{p.name()}.{k}")
        free.append(np.asarray(Image.fromarray(1 - np.clip(both[..., 3], 0, 1).astype("f4")).resize((w, h), Image.BOX)))
    day, night = (np.round(np.clip(a, 0, 1) * 15).astype("u1") for a in free)
    up = (1 - (np.arange(h) + 0.5) / h * 2) * np.tan(np.radians(info["half"])) * info["height"] / info["width"]
    above = np.sin(np.radians(info["pitch"])) + np.cos(np.radians(info["pitch"])) * up > 0
    depth[above, :, 2] = (night * 16 + day)[above]
    Image.fromarray(depth).save(f"{folder}/depth.webp", lossless=True, quality=100, method=6)
    sys.exit(print("edge dots:", int(((day % 15 > 0) | (night % 15 > 0))[above].sum())))
every = {f"{p.name()}.{k}": v.pixels for p in OpenEXR.File(sys.argv[1]).parts for k, v in p.channels.items()}
kind = next(v for k, v in every.items() if "Material Index" in k or "IndexMA" in k)
far = next(v for k, v in every.items() if "Position.Y" in k)
plant, cactus = np.round(kind) == 1, np.round(kind) == 2
moves = np.clip(gaussian_filter(plant.astype("f4"), 2.2) * 1.5, 0, 1) * np.clip((distance_transform_edt(~cactus) - 2) / 7, 0, 1)
moves = np.round(moves * 6) / 6 * (far < 700)  # few steps, and nothing where no eye sees it nod: a fine mask weighs as much as a picture
Image.fromarray((moves * 255).astype("u1")).save(sys.argv[2])
print("moves:", round(float(moves.mean()), 3), "cacti:", round(float(cactus.mean()), 3))
