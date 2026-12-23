"""Lays a photographed day sky behind a render made without one (heights-kit.py, shoot(..., clear=True)), at the
photograph's full sharpness and clean at every leaf. The *_puresky photographs have a painted band where their ground
was: `lift` raises the view over it.

    python scripts/dev/heights-sky.py <clear.exr> <out.exr> <sky.hdr> <pitch> <half> <turn> <lift> <level> [red,green,blue]
"""
import os
import sys

import numpy as np
import OpenEXR

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

source, out, photo = sys.argv[1:4]
pitch, half, turn, lift, level = map(float, sys.argv[4:9])
colour = tuple(map(float, sys.argv[9].split(","))) if len(sys.argv) > 9 else (1, 1, 1)
light, where, land = camera.read(source)
h, w = light.shape[:2]
land = np.ones((h, w), "f4") if land is None else land
new = light + (1 - land[..., None]) * camera.night_sky(photo, w, h, pitch, half, turn, lift, level, colour)
channels = {"Combined": np.ascontiguousarray(new, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage, "compression": OpenEXR.ZIP_COMPRESSION}, channels).write(out)
