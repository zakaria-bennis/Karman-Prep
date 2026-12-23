"""Hands a desert's two renders to places/plate.py, which develops them as a camera would.

    PLACE_SKY="<day sky.hdr>:<turn>:<lift>:<level>" PLACE_STARS="<night sky.hdr>:<turn>:<lift>" \\
    python scripts/dev/deserts-plate.py <name> <folder with <name>-day.exr and <name>-night.exr> <eye> <pitch> <half> <day> <night> [open]

Both are rendered with a clear film, and a photographed sky is laid behind each: from the 16k photograph the clouds and
stars are as sharp as the land, which no sky inside the render can be. `open` (0 to 1) opens the day's deep shade, as one
does with a photograph taken against the light.
"""
import os
import subprocess
import sys

import numpy as np
import OpenEXR

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f"{HERE}/places")
import camera  # noqa: E402

name, folder = sys.argv[1:3]
eye, pitch, half, by_day, by_night = map(float, sys.argv[3:8])
shade = float(sys.argv[8]) if len(sys.argv) > 8 else 0

c, where, land = camera.read(f"{folder}/{name}-day.exr")
far = np.linalg.norm(where, axis=-1, keepdims=True)
where = where * np.minimum(1, 50000 / np.maximum(far, 1))  # farther land would count as sky
if shade:
    gray = (c @ camera.LUMA)[..., None]
    c = c * np.clip(0.16 / by_day / (gray + 0.004), 1, 8) ** shade
if land is not None:
    photo, turn, lift, level = os.environ["PLACE_SKY"].split(":")
    h, w = land.shape
    sky = camera.night_sky(photo, w, h, pitch, half, float(turn), float(lift), float(level) / by_day, (1, 1, 1))
    c = c + (1 - land[..., None]) * sky
channels = {"Combined": np.ascontiguousarray(c, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(f"{folder}/both-day.exr")
day, night = f"{folder}/both-day.exr", f"{folder}/{name}-night.exr"
subprocess.run([sys.executable, f"{HERE}/places/plate.py", name, day, night, *map(str, (eye, pitch, half, by_day, by_night))], check=True)
