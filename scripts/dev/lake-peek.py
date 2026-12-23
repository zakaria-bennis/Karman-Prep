"""A quick look at a render of the lake, developed roughly as the site does. python lake-peek.py <in.exr> <out.jpg> [brightness]"""
import sys

import numpy as np
import OpenEXR
from PIL import Image

light = next(v.pixels for part in OpenEXR.File(sys.argv[1]).parts for k, v in part.channels.items() if "Combined" in f"{part.name()}{k}")
c = light[..., :3].astype("f4") * float(sys.argv[3] if len(sys.argv) > 3 else 1.3) * 2
c = ((c * (0.22 * c + 0.03) + 0.002) / (c * (0.22 * c + 0.3) + 0.06) - 0.0333) / 0.7951
Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype("u1")).save(sys.argv[2], quality=93)
