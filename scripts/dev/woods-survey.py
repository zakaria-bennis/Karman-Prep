"""Measured land for the two open places: the Cocora valley in Colombia and the olive plain below Ostuni in Puglia, from AWS
Terrain Tiles (there NASA's SRTM, 30 m, public domain).

    python scripts/dev/woods-survey.py        into $PLACE_ASSETS/survey/

<name>.npz holds the heights in metres (rows run south, columns east), the step in metres, and the row and column of the spot.
"""
import io
import math
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

ROOT = os.path.join(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"), "survey")
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png"


def tile(job):
    for left in range(4, -1, -1):
        try:
            with urllib.request.urlopen(URL.format(*job), timeout=60) as r:
                c = np.asarray(Image.open(io.BytesIO(r.read())).convert("RGB"), "f8")
            return c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768
        except OSError:
            if not left:
                raise


def fetch(name, lat, lon, zoom, half):
    n = 2**zoom
    step = 40075016.7 * math.cos(math.radians(lat)) / n / 256
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    r = half / (step * 256)
    xs, ys = range(int(x - r), int(x + r) + 1), range(int(y - r), int(y + r) + 1)
    with ThreadPoolExecutor(12) as pool:
        got = list(pool.map(tile, [(zoom, i, j) for j in ys for i in xs]))
    land = np.concatenate([np.concatenate(got[k * len(xs) : (k + 1) * len(xs)], 1) for k in range(len(ys))])
    np.savez(f"{ROOT}/{name}.npz", land=land.astype("f4"), step=step, row=(y - ys[0]) * 256 - 0.5, col=(x - xs[0]) * 256 - 0.5)
    print(name, land.shape, round(step, 2), "m a step,", round(float(land.min())), "to", round(float(land.max())), "m")


if __name__ == "__main__":
    os.makedirs(ROOT, exist_ok=True)
    fetch("cocora", 4.6380, -75.4870, 13, 9000)
    fetch("ostuni", 40.7330, 17.5770, 12, 16000)
