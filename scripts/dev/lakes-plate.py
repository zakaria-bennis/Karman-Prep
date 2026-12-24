"""Hands a lake's renders to places/plate.py, with its water as the mask and, by day, a photographed sky behind its land.

    python scripts/dev/lakes-plate.py <name> <folder> eye=2.7 pitch=4.6 half=33 [day=1.3] [night=0.85] [level=0] [swell=0.004]
           [stars=<latitude>:<facing>:<sidereal hour>:<moonlit>:<moon degrees right>] [dusk=1]
           [sky=<photograph>:<flip 0 or 1>:<light>:<colour kept>[:<share of its height used>]] [nightsky=the same] [glow=the same]
           [heal=<left>,<right>,<top>,<bottom>[;...]] [sparks=<top>,<bottom>] [bright=1] [dip=<degrees>: lakes_sky.DIP] [day_q=90] [night_q=94]

The folder holds day.exr and night.exr. `stars`: see camera.night_sky; `dusk=1` keeps a sunset's own colours. `level`: how
high the water stands, `swell`: how far its waves lift it. `sky`: a photograph in $PLACE_ASSETS/skies, its foot laid on the
horizon; the day must then have been rendered with a clear film. `nightsky`: a photograph of real stars in place of the
calculated ones,
`glow`: polar lights over them (lakes_sky.by_night). `heal`: dots to cover with the water beside them. `sparks`: between these rows
of the day the renderer left bright smudges on smooth far water: nothing there stays brighter than the water around it.
"""
import os
import sys

import cv2
import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f"{HERE}/places")
sys.path.insert(0, HERE)
import camera  # noqa: E402
import lakes_sky  # noqa: E402
from lakes_sky import by_night, laid  # noqa: E402

name, folder = sys.argv[1:3]
s = {"day": "1.3", "night": "0.85", "level": "0", "swell": "0.004"} | dict(a.split("=", 1) for a in sys.argv[3:])
every = {k: c.pixels for part in OpenEXR.File(f"{folder}/day.exr").parts for k, c in part.channels.items()}
high, ahead = (next(v for k, v in every.items() if k.endswith("Position." + a)) for a in "ZY")
water = (np.abs(high - float(s["level"])) < float(s["swell"])) & (ahead > 1)
Image.fromarray((gaussian_filter(water.astype("f4"), 0.8) * 255).astype("u1")).save(f"{folder}/water.png")


half, pitch = float(s["half"]), float(s["pitch"])
lakes_sky.DIP = float(s.get("dip", 0))
if s.get("sky") or s.get("heal") or s.get("sparks"):
    plain = camera.read

    def read(path, *more):
        c, where, land = plain(path, *more)
        for spot in filter(None, s.get("heal", "").split(";")):  # the water just above goes over it
            x0, x1, y0, y1 = map(int, spot.split(","))
            for a in (c, where, land):
                if a is not None:
                    a[y0:y1, x0:x1] = a[2 * y0 - y1 : y0, x0:x1][::-1]
        if s.get("sparks") and path.endswith("day.exr"):
            top, foot = map(int, s["sparks"].split(","))
            band = c[top:foot].astype("f4")
            small = cv2.resize(band, (band.shape[1] // 8, band.shape[0] // 2), interpolation=cv2.INTER_AREA)
            wide = np.sort(np.stack([np.roll(small, k, 1) for k in range(-44, 45, 4)]), 0)[7]  # what lies there without them
            wide = cv2.resize(cv2.GaussianBlur(wide, (0, 0), 9, sigmaY=1.2), (band.shape[1], band.shape[0]), interpolation=cv2.INTER_LINEAR)
            keep = np.clip((np.arange(top, foot) - top) / 6, 0, 1) * np.clip((foot - np.arange(top, foot)) / 90, 0, 1)
            c[top:foot] = band + (np.minimum(band, wide * 1.03) - band) * keep[:, None, None]
        if s.get("sky") and path.endswith("day.exr"):
            c = c + (1 - land[..., None]) * laid(land.shape, half, pitch, s["sky"]) / float(s["day"])
        return c, where, land

    camera.read = read
if s.get("nightsky"):
    s.setdefault("stars", "0:0:0")
    camera.night_sky = lambda w, h, *_: laid((h, w), half, pitch, s["nightsky"], night=True)
if s.get("glow"):
    stars_alone, stars = camera.night_sky, s["stars"]

    def with_glow(w, h, *_):
        camera.night_sky = stars_alone
        return by_night((h, w), half, pitch, stars, s["glow"])

    camera.night_sky = with_glow
os.environ |= {"PLACE_MASK": f"{folder}/water.png", "PLACE_STARS": s.get("stars", ""), "PLACE_DUSK": s.get("dusk", "")}
sys.argv = ["plate.py", name, f"{folder}/day.exr", f"{folder}/night.exr", *(s[k] for k in ("eye", "pitch", "half", "day", "night"))]
# plate.py keeps room for full bright stars, and the dark land then gets few steps of light. An evening has none, or they may be
# held a little: `bright=1` keeps the room. `day_q`, `night_q`: how finely the pictures are packed
code = open(f"{HERE}/places/plate.py").read()
for old, new in (
    ('"night", land is not None)', f'"night", {s.get("bright") == "1"})'),
    ("quality=94 if", f"quality={s.get('night_q', 94)} if"),
    ("else 90, method", f"else {s.get('day_q', 90)}, method"),
):
    assert old in code, old
    code = code.replace(old, new)
exec(compile(code, "plate.py", "exec"), {"__name__": "__main__", "__file__": f"{HERE}/places/plate.py"})
