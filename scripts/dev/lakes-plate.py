"""Hands a lake's renders to places/plate.py, with its water as the mask and, by day, a photographed sky behind its land.

    python scripts/dev/lakes-plate.py <name> <folder> eye=2.7 pitch=4.6 half=33 [day=1.3] [night=0.85] [level=0] [swell=0.004]
           [stars=<latitude>:<facing>:<sidereal hour>:<moonlit>:<moon degrees right>] [dusk=1]
           [sky=<photograph>:<flip 0 or 1>:<light>:<colour kept>[:<share of its height used>]] [nightsky=the same]

The folder holds day.exr and night.exr. `stars`: see camera.night_sky; `dusk=1` keeps a sunset's own colours. `level`: how
high the water stands, `swell`: how far its waves lift it. `sky`: a photograph in $PLACE_ASSETS/skies, its foot laid on the
horizon; the day must then have been rendered with a clear film. `nightsky`: a photograph of real stars in place of the
calculated ones.
"""
import os
import runpy
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f"{HERE}/places")
import camera  # noqa: E402

name, folder = sys.argv[1:3]
s = {"day": "1.3", "night": "0.85", "level": "0", "swell": "0.004"} | dict(a.split("=", 1) for a in sys.argv[3:])
every = {k: c.pixels for part in OpenEXR.File(f"{folder}/day.exr").parts for k, c in part.channels.items()}
high, ahead = (next(v for k, v in every.items() if k.endswith("Position." + a)) for a in "ZY")
water = (np.abs(high - float(s["level"])) < float(s["swell"])) & (ahead > 1)
Image.fromarray((gaussian_filter(water.astype("f4"), 0.8) * 255).astype("u1")).save(f"{folder}/water.png")


def laid(shape, photo, flip, light, keep, used=1.0, curve=1.18):
    """The sky as light, filling the picture from its top down to the horizon. What plate.ts does to light at the very end
    (`curve`: 1.18 by day, 1.3 by night) is undone here first, so that the sky comes out as it was photographed."""
    half, pitch = np.radians(float(s["half"])), np.radians(float(s["pitch"]))
    h, w = shape
    foot = int(np.clip(h / 2 + np.tan(pitch) / np.tan(half) * w / 2, h * 0.2, h)) + 8
    im = Image.open(f"{os.environ['PLACE_ASSETS']}/skies/{photo}.jpg").convert("RGB")
    im = im.crop((0, 0, im.width, int(im.height * float(used))))
    k = max(w / im.width, foot / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    left = (im.width - w) // 2
    c = (np.asarray(im.crop((left, im.height - foot, left + w, im.height)), "f4") / 255) ** 2.2 * 0.97
    b = 1 - 0.8 * c
    c = 0.18 * ((np.sqrt(b * b + 0.16 * c) - b) * 12.5 / 0.18) ** (1 / curve)
    c = c[:, ::-1] if int(flip) else c
    gray = (c @ camera.LUMA)[..., None]
    c = np.maximum(gray + (c - gray) * float(keep), 0) * float(light)
    return np.concatenate([c, np.repeat(c[-1:], h - foot, 0)]) if foot < h else c


if s.get("sky"):
    plain = camera.read

    def read(path, *more):
        c, where, land = plain(path, *more)
        if path.endswith("day.exr"):
            c = c + (1 - land[..., None]) * laid(land.shape, *s["sky"].split(":")) / float(s["day"])
        return c, where, land

    camera.read = read
if s.get("nightsky"):
    s.setdefault("stars", "0:0:0")
    camera.night_sky = lambda w, h, *_: laid((h, w), *s["nightsky"].split(":"), curve=1.3)
os.environ |= {"PLACE_MASK": f"{folder}/water.png", "PLACE_STARS": s.get("stars", ""), "PLACE_DUSK": s.get("dusk", "")}
sys.argv = ["plate.py", name, f"{folder}/day.exr", f"{folder}/night.exr", *(s[k] for k in ("eye", "pitch", "half", "day", "night"))]
runpy.run_path(f"{HERE}/places/plate.py", run_name="__main__")
