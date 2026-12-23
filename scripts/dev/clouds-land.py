"""The measured mountains under the sea of clouds: Mount Shuksan and Mount Baker in the North Cascades, from AWS
Terrain Tiles (here the US Geological Survey's 10 m survey, public domain).

    python scripts/dev/clouds-land.py        into $PLACE_ASSETS/clouds/

near.npy covers 24 km around the summit of Shuksan at about 6 m, far.npy 60 km at 13 m, wide.npy 130 km at 50 m;
they run south as rows and east as columns. A small .json beside each says where its corner is and how wide a step is.
"""
import io
import json
import math
import os
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

LAT, LON = 48.8309, -121.6030  # the summit of Shuksan: the middle of all three
ROOT = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "clouds")
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png"


def tile(job):
    for left in range(4, -1, -1):  # so many small files: one now and then is dropped
        try:
            with urllib.request.urlopen(URL.format(*job), timeout=60) as r:
                got = r.read()
            break
        except OSError:
            if not left:
                raise
            time.sleep(1)
    c = np.asarray(Image.open(io.BytesIO(got)).convert("RGB"), "f8")
    return c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768


def fetch(name, zoom, half):
    n = 2**zoom
    step = 40075016.7 * math.cos(math.radians(LAT)) / n / 256  # metres in one place
    x = (LON + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(LAT))) / math.pi) / 2 * n
    r = half / (step * 256)
    xs, ys = range(int(x - r), int(x + r) + 1), range(int(y - r), int(y + r) + 1)
    with ThreadPoolExecutor(16) as pool:
        got = list(pool.map(tile, [(zoom, i, j) for j in ys for i in xs]))
    rows = [np.concatenate(got[k * len(xs) : (k + 1) * len(xs)], 1) for k in range(len(ys))]
    np.save(f"{ROOT}/{name}.npy", np.concatenate(rows).astype("f4"))
    # metres east and north of the summit, at the middle of the first place
    json.dump({"step": step, "east": (xs[0] - x) * step * 256 + step / 2, "north": (y - ys[0]) * step * 256 - step / 2}, open(f"{ROOT}/{name}.json", "w"))
    print(name, len(got), "tiles", round(step, 2), "m")


os.makedirs(ROOT, exist_ok=True)
fetch("near", 14, 12000)
fetch("far", 13, 30000)
fetch("wide", 11, 65000)
