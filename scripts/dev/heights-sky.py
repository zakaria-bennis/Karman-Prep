"""Lays a photographed day sky behind a render made without one (heights-kit.py, shoot(..., clear=True)), at the
photograph's full sharpness and clean at every leaf. The *_puresky photographs have a painted band where their ground
was: `lift` raises the view over it.

    python scripts/dev/heights-sky.py <clear.exr> <out.exr> <sky.hdr> <pitch> <half> <turn> <lift> <level> [red,green,blue] [sharpen, 1]
"""
import os
import sys

import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402


def sky(photo, width, height, pitch, half, turn, lift, level, colour):
    """The same view into a photographed sky. `turn`: which way it faces, in degrees; `level`: how bright its middle is."""
    kept = photo + ".npy"  # read once, then only the part in view: whole, it takes four gigabytes
    if not os.path.exists(kept):
        np.save(kept, np.minimum(cv2.imread(photo, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR), 6e4)[..., ::-1].astype("f2"))
    p = np.load(kept, mmap_mode="r")
    t = np.tan(np.radians(half))
    x, z = np.meshgrid(np.linspace(-t, t, width), np.linspace(t * height / width, -t * height / width, height))
    a = np.radians(pitch + lift)
    y, z = np.cos(a) - np.sin(a) * z, np.sin(a) + np.cos(a) * z
    lon, lat = np.arctan2(x, y) + np.radians(turn), np.arctan2(z, np.hypot(x, y))
    high, wide = p.shape[:2]
    across = ((lon / np.pi / 2 + 0.5) % 1 * wide - 0.5).astype("f4")
    down = ((0.5 - lat / np.pi) * high - 0.5).astype("f4")
    first, start = max(int(down.min()) - 3, 0), int(across.reshape(-1)[0]) - 3
    across = (across - start) % wide
    columns = np.arange(start, start + int(across.max()) + 4) % wide
    c = np.asarray(p[first : int(down.max()) + 4][:, columns], "f4")
    c = np.maximum(cv2.remap(c, across, down - first, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), 0)
    if level < 0.25:  # a dusk was photographed with little light: its noise would come out in blotches of colour
        bright = c @ camera.LUMA
        c = cv2.GaussianBlur(c, (0, 0), 14 * width / 2560) / np.maximum(cv2.GaussianBlur(bright, (0, 0), 14 * width / 2560), 1e-6)[..., None]
        c = c * cv2.GaussianBlur(bright, (0, 0), 2.5 * width / 2560)[..., None]
    return c * level / np.median(c @ camera.LUMA) * np.array(colour, "f4")


source, out, photo = sys.argv[1:4]
pitch, half, turn, lift, level = map(float, sys.argv[4:9])
colour = tuple(map(float, sys.argv[9].split(","))) if len(sys.argv) > 9 else (1, 1, 1)
sharpen = float(sys.argv[10]) if len(sys.argv) > 10 else 1  # less at dusk, when snow and rock are close in tone
light, where, land = camera.read(source)
# what every camera does to its own pictures: the finest differences drawn a little stronger, never into a halo
fine = np.log(np.maximum(light @ camera.LUMA, 1e-4))
crisp = np.clip(0.75 * (fine - gaussian_filter(fine, 1.1)) + 0.30 * (fine - gaussian_filter(fine, 3.0)), -0.32, 0.32)
if land is not None:
    crisp *= land > 0.99
light = light * np.exp(crisp * sharpen)[..., None]
h, w = light.shape[:2]
land = np.ones((h, w), "f4") if land is None else land
new = light + (1 - land[..., None]) * sky(photo, w, h, pitch, half, turn, lift, level, colour)
if os.environ.get("LACE"):  # "<eye>:<start>:<depth>" of the render's own mist: where a dot is half leaf and half what lies behind, the way between
    eye, start, depth = map(float, os.environ["LACE"].split(":"))
    mist = next(c.pixels for part in OpenEXR.File(source).parts for key, c in part.channels.items() if "Mist" in f"{part.name() or ''}.{key}")
    way, on = where - [0, 0, eye], np.abs(where).sum(-1) > 1e-3
    long = np.maximum(np.linalg.norm(way, axis=-1), 1e-3)
    new_ = np.where(on & (mist < 0.98), start + depth * np.clip(mist.astype("f8"), 0, 1) ** 2, long)
    where = np.where(on[..., None], way * (new_ / long)[..., None] + [0, 0, eye], where).astype("f4")
channels = {"Combined": np.ascontiguousarray(new, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage, "compression": OpenEXR.ZIP_COMPRESSION}, channels).write(out)
