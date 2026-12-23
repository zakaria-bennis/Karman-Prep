"""Measured land for the Heights family of places, from AWS Terrain Tiles (in the United States these are the US
Geological Survey's surveys, down to 3 m; public domain).

    python scripts/dev/heights-land.py <name> <latitude> <longitude> [near zoom] [near half-width, km]

Writes $PLACE_ASSETS/<name>/: near (8 km around the point at about 6 m, or as asked), far (30 km at about 13 m) and
wide (75 km at about 50 m), each a .npy of heights in metres, rows running south, and a .json with where its corner
is and how wide a step is. Prints which survey each came from.
"""
import http.client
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

ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png"


def tile(job):
    for left in range(5, -1, -1):  # so many small files: one now and then is dropped
        try:
            with urllib.request.urlopen(URL.format(*job), timeout=60) as r:
                got, source = r.read(), r.headers.get("x-amz-meta-x-imagery-sources", "?")
            c = np.asarray(Image.open(io.BytesIO(got)).convert("RGB"), "f8")
            return c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768, source
        except (OSError, http.client.HTTPException):
            if not left:
                raise
            time.sleep(1)


def fetch(name, lat, lon, layer, zoom, half):
    root, n = f"{ASSETS}/{name}", 2**zoom
    os.makedirs(root, exist_ok=True)
    step = 40075016.7 * math.cos(math.radians(lat)) / n / 256  # metres in one place
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    r = half / (step * 256)
    xs, ys = range(int(x - r), int(x + r) + 1), range(int(y - r), int(y + r) + 1)
    with ThreadPoolExecutor(16) as pool:
        got = list(pool.map(tile, [(zoom, i, j) for j in ys for i in xs]))
    rows = [np.concatenate([g[0] for g in got[k * len(xs) : (k + 1) * len(xs)]], 1) for k in range(len(ys))]
    np.save(f"{root}/{layer}.npy", np.concatenate(rows).astype("f4"))
    at = {"step": step, "east": (xs[0] - x) * step * 256 + step / 2, "north": (y - ys[0]) * step * 256 - step / 2}
    json.dump(at, open(f"{root}/{layer}.json", "w"))
    print(name, layer, len(got), "tiles", round(step, 1), "m", sorted({s.split("/")[-1][:40] for _, s in got})[:3], flush=True)


if __name__ == "__main__":
    name, lat, lon = sys.argv[1], *map(float, sys.argv[2:4])
    zoom, half = [*map(float, sys.argv[4:6]), 14, 8][:2] if len(sys.argv) != 5 else (float(sys.argv[4]), 8)
    fetch(name, lat, lon, "near", int(zoom), half * 1000)
    fetch(name, lat, lon, "far", 13, 30000)
    fetch(name, lat, lon, "wide", 11, 75000)
