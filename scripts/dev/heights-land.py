"""Measured land for the Heights family of places, from AWS Terrain Tiles (in the United States these are the US
Geological Survey's surveys, down to 3 m; public domain).

    python scripts/dev/heights-land.py <name> <latitude> <longitude> [near zoom] [near half-width, km]

Writes $PLACE_ASSETS/<name>/: near (8 km around the point at about 6 m, or as asked), far (30 km at about 13 m) and
wide (75 km at about 50 m), each a .npy of heights in metres, rows running south, and a .json with where its corner
is and how wide a step is. Prints which survey each came from.

    python scripts/dev/heights-land.py <name> <latitude> <longitude> fine <project>/<zone> <west> <east> <south> <north>

One more layer, fine.npy at 1 m, between those metres from the point, out of the US Geological Survey's own laser
surveys (public domain; for instance CA_YosemiteNP_2019_D19/11), or `arctic/0`: 2 m, from ArcticDEM (Polar
Geospatial Center, CC BY 4.0: it needs a credit; its heights are some metres off the others'). Needs rasterio, and reads only what it uses.

    python scripts/dev/heights-land.py <name> <latitude> <longitude> photo <metres a dot> <west> <east> <south> <north>

The same ground photographed from the air, photo.png (red, green, blue) and photo-ir.png, for its true colours and to
find its trees and snow (public domain; credit "NAIP and orthoimagery, USDA and U.S. Geological Survey"). Slow: one
piece at a time, each kept in $PLACE_ASSETS/<name>/pieces.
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
    arctic, step = project == "arctic", 2 if project == "arctic" else 1
    corners = transform(here, "EPSG:3413" if arctic else f"EPSG:269{int(zone):02d}", [west, west, east, east], [south, north, south, north])
    x0, x1, y0, y1 = min(corners[0]), max(corners[0]), min(corners[1]), max(corners[1])
    if arctic:  # tiles of 50 km: row, column, then which quarter
        spots = {(int((y + 4e6) // 5e4), int((x + 4e6) // 5e4)) for x in (x0, x1) for y in (y0, y1)}
        root = "https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/arcticdem/mosaics/v4.1/2m"
        urls = [f"{root}/{r // 2 + 1:02d}_{c // 2 + 1:02d}/{r // 2 + 1:02d}_{c // 2 + 1:02d}_{c % 2 + 1}_{r % 2 + 1}_2m_v4.1_dem.tif" for r, c in sorted(spots)]
    else:  # tiles of 10 km, named for their north side
        root = f"https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{project}/TIFF"
        urls = [f"{root}/USGS_1M_{zone}_x{x}y{y}_{project}.tif" for x in range(int(x0 // 1e4), int(x1 // 1e4) + 1) for y in range(int(y0 // 1e4) + 1, int(y1 // 1e4) + 2)]
    whole = np.full((int((north - south) / step), int((east - west) / step)), np.nan, "f4")
    for url in urls:
        try:
            with rasterio.open("/vsicurl/" + url) as src, WarpedVRT(src, crs=here, transform=from_origin(west, north, step, step), width=whole.shape[1], height=whole.shape[0], resampling=Resampling.cubic, nodata=-9999) as v:
                z = v.read(1)
        except rasterio.errors.RasterioIOError as e:
            print("no", url.split("/")[-1], str(e)[:80])
            continue
        whole = np.where(np.isnan(whole) & (z > -500), z, whole)
        print(url.split("/")[-1], flush=True)
    print(name, "fine", whole.shape, "missing", float(np.isnan(whole).mean()))
    root = f"{ASSETS}/{name}"
    np.save(f"{root}/fine.npy", whole)
    json.dump({"step": step, "east": west + step / 2, "north": north - step / 2}, open(f"{root}/fine.json", "w"))


def photo(name, lat, lon, step, west, east, south, north):
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.warp import reproject, transform

    here = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"
    xs, ys = transform(here, "EPSG:3857", [west, west, east, east], [south, north, south, north])
    piece = 1500 * step / math.cos(math.radians(lat))
    whole = np.zeros((4, round((north - south) / step), round((east - west) / step)), "u1")
    pieces = f"{ASSETS}/{name}/pieces"
    os.makedirs(pieces, exist_ok=True)
    todo = [(math.floor(min(xs) / piece) + i, math.floor(min(ys) / piece) + j) for i in range(math.ceil((max(xs) - min(xs)) / piece) + 1) for j in range(math.ceil((max(ys) - min(ys)) / piece) + 1)]
    for i, j in [(i, j) for i, j in todo if i * piece < max(xs) and j * piece < max(ys)]:
        file = f"{pieces}/{step:g}_{i}_{j}.tif"
        box = f"{i * piece},{j * piece},{(i + 1) * piece},{(j + 1) * piece}"
        url = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage"
        for k in range(40):
            if os.path.exists(file):
                break
            try:
                with urllib.request.urlopen(f"{url}?bbox={box}&bboxSR=3857&imageSR=3857&size=1500,1500&bandIds=0,1,2,3&format=tiff&f=image", timeout=180) as r:
                    got = r.read()
                if got[:2] in (b"II", b"MM"):
                    open(file, "wb").write(got)
                else:
                    print(got[:120])
            except (OSError, http.client.HTTPException) as e:
                print("again:", str(e)[:80], flush=True)
                time.sleep(min(60, 5 + 5 * k))
        with rasterio.open(file) as src:
            part = np.zeros_like(whole)
            reproject(src.read(), part, src_transform=src.transform, src_crs="EPSG:3857", dst_transform=from_origin(west, north, step, step), dst_crs=here, resampling=Resampling.average)
        whole = np.where(whole.any(0), whole, part)
        print(name, "photo", i, j, flush=True)
    Image.fromarray(whole[:3].transpose(1, 2, 0)).save(f"{ASSETS}/{name}/photo.png")
    Image.fromarray(whole[3]).save(f"{ASSETS}/{name}/photo-ir.png")
    json.dump({"west": west, "east": east, "south": south, "north": north}, open(f"{ASSETS}/{name}/photo.json", "w"))


if __name__ == "__main__":
    name, lat, lon = sys.argv[1], *map(float, sys.argv[2:4])
    if sys.argv[4:5] == ["fine"]:
        survey(name, lat, lon, *sys.argv[5].split("/"), *map(float, sys.argv[6:10]))
        raise SystemExit
    if sys.argv[4:5] == ["photo"]:
        photo(name, lat, lon, *map(float, sys.argv[5:10]))
        raise SystemExit
    zoom, half = [*map(float, sys.argv[4:6]), 14, 8][:2] if len(sys.argv) != 5 else (float(sys.argv[4]), 8)
    fetch(name, lat, lon, "near", int(zoom), half * 1000)
    fetch(name, lat, lon, "far", 13, 30000)
    fetch(name, lat, lon, "wide", 11, 75000)
