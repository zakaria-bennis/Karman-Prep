"""Hands a desert's two renders to places/plate.py, which develops them as a camera would.

    PLACE_SKY="<day sky.hdr>:<turn>:<lift>:<level>" PLACE_STARS="<latitude>:<facing>:<hour>[:<moonlit>[:<moon>]]" \\
    python scripts/dev/deserts-plate.py <name> <folder with <name>-day.exr and <name>-night.exr> <eye> <pitch> <half> <day> <night> [open]

Both are rendered with a clear film. By day a photographed sky is laid behind the land: from the 16k photograph the clouds
are as sharp as the rock, which no sky inside the render can be. By night plate.py lays the real stars there. `open` (0 to
1) opens the day's deep shade, as one does with a photograph taken against the light; below 0 it deepens it.
"""
import os
import subprocess
import sys

import cv2
import numpy as np
import OpenEXR
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f"{HERE}/places")
import camera  # noqa: E402


def photographed(photo, width, height, pitch, half, turn, lift, level):
    """The same view into a photographed sky. `turn`: which way it faces, in degrees; `lift`: how far above its own
    horizon the view's stands; `level`: how bright its middle is."""
    p = cv2.imread(photo, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1].astype("f4")
    t = np.tan(np.radians(half))
    x, z = np.meshgrid(np.linspace(-t, t, width), np.linspace(t * height / width, -t * height / width, height))
    a = np.radians(pitch + lift)
    y, z = np.cos(a) - np.sin(a) * z, np.sin(a) + np.cos(a) * z
    lon, lat = np.arctan2(x, y) + np.radians(turn), np.arctan2(z, np.hypot(x, y))
    h, w = p.shape[:2]
    across, down = ((lon / np.pi / 2 + 0.5) % 1 * w - 0.5).astype("f4"), ((0.5 - lat / np.pi) * h - 0.5).astype("f4")
    c = np.maximum(cv2.remap(p, across, down, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP), 0)
    return c * level / np.median(c @ camera.LUMA)


name, folder = sys.argv[1:3]
eye, pitch, half, by_day, by_night = map(float, sys.argv[3:8])
shade = float(sys.argv[8]) if len(sys.argv) > 8 else 0

c, where, land = camera.read(f"{folder}/{name}-day.exr")
far = np.linalg.norm(where, axis=-1, keepdims=True)
where = where * np.minimum(1, 50000 / np.maximum(far, 1))  # farther land would count as sky
if shade:
    gray = (c @ camera.LUMA)[..., None]
    level = 0.16 / by_day / (gray + 0.004)
    c = c * (np.clip(level, 1, 8) ** shade if shade > 0 else np.clip(level, 0.6, 5) ** shade)
if land is not None:
    photo, turn, lift, level = os.environ["PLACE_SKY"].split(":")
    h, w = land.shape
    sky = photographed(photo, w, h, pitch, half, float(turn), float(lift), float(level) / by_day)
    c = c + (1 - land[..., None]) * sky
channels = {"Combined": np.ascontiguousarray(c, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(f"{folder}/both-day.exr")
day, night = f"{folder}/both-day.exr", f"{folder}/{name}-night.exr"
subprocess.run([sys.executable, f"{HERE}/places/plate.py", name, day, night, *map(str, (eye, pitch, half, by_day, by_night))], check=True)
# a place may weigh 4 MB with its four still pictures, and one visit load 2.6: thick brush and flowers need storing more
# tightly, from the picture as it was, never from one already squeezed
for light, best, room in (("day", 88, 780_000), ("night", 91, 780_000), ("day-small", 86, 440_000), ("night-small", 88, 440_000)):
    kept = f"public/places/{name}/{light}.webp"
    room *= float(os.environ.get("PLACE_ROOM", 1))  # below 1 for a picture full of flowers
    if os.path.getsize(kept) > room:
        whole = Image.open(kept).convert("RGB")
        for quality in range(best, 60, -4):
            whole.save(kept, quality=quality, method=6)
            if os.path.getsize(kept) <= room:
                break
        print(light, "at quality", quality, os.path.getsize(kept) // 1000, "KB")
