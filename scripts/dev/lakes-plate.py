"""Hands a lake's renders to places/plate.py, with its water as the mask.

    python scripts/dev/lakes-plate.py <name> <folder> eye=2.7 pitch=4.6 half=33 [day=1.3] [night=0.85] [level=0]
                                      [stars=<panorama>:<turn>:<lift>[:<level>]] [dusk=1]

The folder holds day.exr and night.exr. `stars`: the photographed night sky laid behind the land; `dusk=1` keeps a sunset's
own colours. `level`: how high the water stands.
"""
import os
import subprocess
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
name, folder = sys.argv[1:3]
s = {"day": "1.3", "night": "0.85", "level": "0"} | dict(a.split("=", 1) for a in sys.argv[3:])
every = {k: c.pixels for part in OpenEXR.File(f"{folder}/day.exr").parts for k, c in part.channels.items()}
high, ahead = (next(v for k, v in every.items() if k.endswith("Position." + a)) for a in "ZY")
water = (np.abs(high - float(s["level"])) < 0.004) & (ahead > 1)
Image.fromarray((gaussian_filter(water.astype("f4"), 0.8) * 255).astype("u1")).save(f"{folder}/water.png")
subprocess.run(
    [sys.executable, "-B", f"{HERE}/places/plate.py", name, f"{folder}/day.exr", f"{folder}/night.exr", *(s[k] for k in ("eye", "pitch", "half", "day", "night"))],
    env={**os.environ, "PLACE_MASK": f"{folder}/water.png", "PLACE_STARS": s.get("stars", ""), "PLACE_DUSK": s.get("dusk", "")},
    check=True,
)
