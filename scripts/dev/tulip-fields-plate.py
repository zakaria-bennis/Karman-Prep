"""Packs the tulip fields (places/plate.py) with a mask of the water in the ditches: all that lies at the water's own height.

    python scripts/dev/tulip-fields-plate.py <day.exr> <night.exr> [day brightness] [night brightness]
"""
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "places"))
import camera  # noqa: E402

WATER, EYE, PITCH, HALF = -0.95, 42, -7.6, 25  # as in tulip-fields-scene.py
day, night, *bright = sys.argv[1:]
_, where, _ = camera.read(day)
wet = np.abs(where[..., 2] - WATER) < 0.004
mask = os.path.join(tempfile.mkdtemp(), "water.png")
Image.fromarray((wet * 255).astype("u1")).resize((1920, 1200), Image.BOX).save(mask)
print(f"water: {wet.mean() * 100:.1f}% of the picture")
subprocess.run([sys.executable, os.path.join(HERE, "places/plate.py"), "tulip-fields", day, night, *map(str, (EYE, PITCH, HALF)), *bright], check=True, env={**os.environ, "PLACE_MASK": mask, "PLACE_DUSK": "1"})
