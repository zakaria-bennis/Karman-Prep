"""Another hour from the same picture: soft light has no side, so a gray day let down and tinted is that wood at dusk.

    python scripts/dev/woods-hour.py /tmp/day.exr /tmp/night.exr <red> <green> <blue> [how much of its colour it keeps, 1]
"""
import sys

import numpy as np
import OpenEXR

taken, out, *tint = sys.argv[1:6]
keeps = float(sys.argv[6]) if len(sys.argv) > 6 else 1
file = OpenEXR.File(taken)
for part in file.parts:
    for name, channel in part.channels.items():
        if channel.pixels.ndim == 3 and ("Combined" in name or "Noisy" in name):
            light = channel.pixels[..., :3].astype("f4") * np.array(tint, "f4")
            gray = (light @ np.array([0.2126, 0.7152, 0.0722], "f4"))[..., None]
            channel.pixels[..., :3] = np.maximum(gray + (light - gray) * keeps, 0)
file.write(out)
