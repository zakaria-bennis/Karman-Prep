"""Measured land for the Heights family of places, from AWS Terrain Tiles (in the United States these are the US
Geological Survey's surveys, down to 3 m; public domain).

    python scripts/dev/heights-land.py <name> <latitude> <longitude> [near zoom] [near half-width, km]

Writes $PLACE_ASSETS/<name>/: near (8 km around the point at about 6 m, or as asked), far (30 km at about 13 m) and
wide (75 km at about 50 m), each a .npy of heights in metres, rows running south, and a .json with where its corner
is and how wide a step is. Prints which survey each came from.

    python scripts/dev/heights-land.py <name> <latitude> <longitude> fine <project>/<zone> <west> <east> <south> <north>

One more layer, fine.npy at 1 m, between those metres from the point, out of the US Geological Survey's own laser
surveys (public domain; for instance CA_YosemiteNP_2019_D19/11). Needs rasterio, and reads only what it uses.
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


def survey(name, lat, lon, project, zone, west, east, south, north):
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.vrt import WarpedVRT
    from rasterio.warp import transform

    here = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"
    corners = transform(here, f"EPSG:269{zone}", [west, west, east, east], [south, north, south, north])
    whole = np.full((int(north - south), int(east - west)), np.nan, "f4")
    for x in range(int(min(corners[0]) // 10000), int(max(corners[0]) // 10000) + 1):
        for y in range(int(min(corners[1]) // 10000) + 1, int(max(corners[1]) // 10000) + 2):  # named for its north side
            url = f"/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{project}/TIFF/USGS_1M_{zone}_x{x}y{y}_{project}.tif"
            try:
                with rasterio.open(url) as src, WarpedVRT(src, crs=here, transform=from_origin(west, north, 1, 1), width=whole.shape[1], height=whole.shape[0], resampling=Resampling.cubic, nodata=-9999) as v:
                    z = v.read(1)
            except rasterio.errors.RasterioIOError as e:
                print("no", x, y, str(e)[:80])
                continue
            whole = np.where(np.isnan(whole) & (z > -500), z, whole)
            print(x, y, "read", flush=True)
    print(name, "fine", whole.shape, "missing", float(np.isnan(whole).mean()))
    root = f"{ASSETS}/{name}"
    np.save(f"{root}/fine.npy", whole)
    json.dump({"step": 1.0, "east": west + 0.5, "north": north - 0.5}, open(f"{root}/fine.json", "w"))


if __name__ == "__main__":
    name, lat, lon = sys.argv[1], *map(float, sys.argv[2:4])
    if sys.argv[4:5] == ["fine"]:
        survey(name, lat, lon, *sys.argv[5].split("/"), *map(float, sys.argv[6:10]))
        raise SystemExit
    zoom, half = [*map(float, sys.argv[4:6]), 14, 8][:2] if len(sys.argv) != 5 else (float(sys.argv[4]), 8)
    fetch(name, lat, lon, "near", int(zoom), half * 1000)
    fetch(name, lat, lon, "far", 13, 30000)
    fetch(name, lat, lon, "wide", 11, 75000)
