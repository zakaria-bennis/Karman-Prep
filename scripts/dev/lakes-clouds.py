"""Lets the photographed clouds of a lake sail on (places/sky.py): beside the picture's own piece of the photograph comes
another piece of it, turned the other way, the two melted into each other, and then the first again.

    python scripts/dev/lakes-clouds.py <name> <light> pitch=3 half=32 sky=<as for lakes-plate.py>      after lakes-plate.py
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from lakes_sky import laid, smooth  # noqa: E402

name, light = sys.argv[1:3]
s = dict(a.split("=", 1) for a in sys.argv[3:])
half, pitch = float(s["half"]), float(s["pitch"])
photo, flip, bright, kept, used = (*s["sky"].split(":"), "1")[:5]
MELT = 20.0  # degrees

W, H = 8192, 4096
right, up = np.meshgrid((np.arange(W) + 0.5) / W * 360 - 180, 90 - (np.arange(H // 2) + 0.5) / H * 180)


def shown(spec, right):
    """The photograph as light at these angles, as the picture's camera sees it."""
    sky = laid((1600, 2560), half, pitch, spec, night=light == "night").astype("f4")
    a, r, t = np.radians(pitch), np.radians, np.tan(np.radians(half))
    x, y, z = np.sin(r(right)) * np.cos(r(up)), np.cos(r(right)) * np.cos(r(up)), np.sin(r(up))
    ahead, high = np.maximum(y * np.cos(a) + z * np.sin(a), 0.05), z * np.cos(a) - y * np.sin(a)
    column = np.clip((x / ahead / t + 1) / 2 * 2560 - 0.5, 0, 2559)
    row = np.clip((0.5 - high / ahead / t * 0.8) * 1600 - 0.5, 0, 1599)
    return cv2.remap(sky, column.astype("f4"), row.astype("f4"), cv2.INTER_LINEAR)


own = shown(s["sky"], np.clip(right, -half, half))
other = f"{photo}:{1 - int(flip)}:{bright}:{kept}:{min(1.0, float(used) * 1.25):.2f}"
beside = shown(other, np.clip((right - 2 * half) * half / (half + MELT), -half, half))
beside *= own.mean((0, 1)) / beside.mean((0, 1))
mix = smooth(half - MELT * 0.15, half + MELT * 0.85, right)[..., None].astype("f4")
seen = own * (1 - mix) + beside * mix
whole = np.concatenate([seen, np.repeat(seen[-1:], H - H // 2, 0)])
sky = f"photo_{photo}_{name}"
folder = f"{os.path.realpath(os.environ['PLACE_ASSETS'])}/8k/{sky}"
os.makedirs(folder, exist_ok=True)
cv2.imwrite(f"{folder}/{sky}.hdr", whole[..., ::-1])
subprocess.run([sys.executable, f"{HERE}/places/sky.py", name, sky, light, "--span", f"{min(half * 4, 180):.0f}"], check=True)
# the strip is endless, so it can sail either way: with the wind on our water (lib/places/lake/water.ts), which comes from the left
file = f"{HERE}/../../public/places/{name}/plate.json"
with open(file) as f:
    info = json.load(f)
info["clouds"][light]["way"] = -1
with open(file, "w") as f:
    json.dump(info, f)
