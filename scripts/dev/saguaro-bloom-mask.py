"""What the wind moves in the saguaro picture, as a mask for plate.py ($PLACE_MASK): white on bushes and their flowers, black on
soil, stones and cacti, and black for some dots round every cactus, so that no nodding branch drags a piece of it along.

    MAP=1 python scripts/dev/saguaro-bloom-scene.py day map.exr 1920 1200 1
    python scripts/dev/saguaro-bloom-mask.py map.exr mask.png
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

every = {f"{p.name()}.{k}": v.pixels for p in OpenEXR.File(sys.argv[1]).parts for k, v in p.channels.items()}
kind = next(v for k, v in every.items() if "Material Index" in k or "IndexMA" in k)
far = next(v for k, v in every.items() if "Position.Y" in k)
plant, cactus = np.round(kind) == 1, np.round(kind) == 2
moves = np.clip(gaussian_filter(plant.astype("f4"), 2.2) * 1.5, 0, 1) * np.clip((distance_transform_edt(~cactus) - 2) / 7, 0, 1)
moves = np.round(moves * 6) / 6 * (far < 700)  # few steps, and nothing where no eye sees it nod: a fine mask weighs as much as a picture
Image.fromarray((moves * 255).astype("u1")).save(sys.argv[2])
print("moves:", round(float(moves.mean()), 3), "cacti:", round(float(cactus.mean()), 3))
