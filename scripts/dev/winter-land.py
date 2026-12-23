"""Measured land from anywhere on Earth, for the five winter places (winter-kit.py): AWS Terrain Tiles, public data
(United States: USGS; north of 60 degrees: ArcticDEM; Norway: Kartverket; Europe and Canada: their own surveys).

    python scripts/dev/winter-land.py <name> <latitude> <longitude> [<zoom>,<half width in metres> ...]

Writes $PLACE_ASSETS/land/<name>-<zoom>.npy (rows run south, columns east) and a .json with its corner and step.
"""
import io
import json
import math
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "land")
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png"


def tile(job):
    for left in range(4, -1, -1):  # so many small files: one now and then is dropped
        try:
            with urllib.request.urlopen(URL.format(*job), timeout=60) as r:
                got, source = r.read(), r.headers.get("x-amz-meta-x-imagico-tiles-sources", "")
            break
        except OSError:
            if not left:
                raise
            time.sleep(1)
    c = np.asarray(Image.open(io.BytesIO(got)).convert("RGB"), "f8")
    return c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768, source


def fetch(name, lat, lon, zoom, half):
    to = f"{ROOT}/{name}-{zoom}"
    if os.path.exists(to + ".json"):
        return
    os.makedirs(ROOT, exist_ok=True)
    n = 2**zoom
    step = 40075016.7 * math.cos(math.radians(lat)) / n / 256  # metres in one place
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    r = half / (step * 256)
    xs, ys = range(int(x - r), int(x + r) + 1), range(int(y - r), int(y + r) + 1)
    with ThreadPoolExecutor(16) as pool:
        got = list(pool.map(tile, [(zoom, i, j) for j in ys for i in xs]))
    rows = [np.concatenate([g[0] for g in got[k * len(xs) : (k + 1) * len(xs)]], 1) for k in range(len(ys))]
    np.save(to + ".npy", np.concatenate(rows).astype("f4"))
    # metres east and north of (lat, lon), at the middle of the first place
    at = {"step": step, "east": (xs[0] - x) * step * 256 + step / 2, "north": (y - ys[0]) * step * 256 - step / 2}
    json.dump({**at, "lat": lat, "lon": lon}, open(to + ".json", "w"))
    print(name, zoom, len(got), "tiles", round(step, 2), "m", sorted({s.split("/")[0] for g in got for s in g[1].split(",")})[:6], flush=True)


if __name__ == "__main__":
    where, lat, lon = sys.argv[1], *map(float, sys.argv[2:4])
    for level in sys.argv[4:] or ["14,9000", "12,45000"]:
        fetch(where, lat, lon, *map(int, level.split(",")))
