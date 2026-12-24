"""Measured land from anywhere on Earth, for the five winter places (winter-kit.py): AWS Terrain Tiles, public data
(United States: USGS; north of 60 degrees: ArcticDEM; Norway: Kartverket; Europe and Canada: their own surveys).

    python scripts/dev/winter-land.py <name> <latitude> <longitude> [<zoom>,<half width in metres> ...]
    python scripts/dev/winter-land.py <name> <latitude> <longitude> trees,<UTM zone>,<half width>,<step>
    python scripts/dev/winter-land.py <name> <latitude> <longitude> <survey>,<its metres>,<half width>,<step>[,<sea>] ...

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


PGC = "https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/"
USGS = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/"


def polar(kind, res, box):
    """The files of a polar survey that cover a box in its own map: tiles of 100 km, at 2 m cut in four."""
    path, edge = {"rema": ("rema/mosaics/v2.0", 3e6), "arctic": ("arcticdem/mosaics/v4.1", 4e6)}[kind]
    half = 50000 if res == 2 else 100000
    found = []
    for x in range(int((box[0] + edge) // half), int((box[2] + edge) // half) + 1):
        for y in range(int((box[1] + edge) // half), int((box[3] + edge) // half) + 1):
            n = 100000 // half
            tile = f"{y // n + 1:02d}_{x // n + 1:02d}"
            part = f"_{y % n + 1}_{x % n + 1}" if n == 2 else ""
            found.append(f"{PGC}{path}/{res}m/{tile}/{tile}{part}_{res}m_{path[-4:]}_dem.tif")
    return found


def survey(name, lat, lon, kind, res, half, step, sea=0.0):
    """A finer survey, laid on the same grid as the tiles: "rema" (Antarctica) and "arctic" (north of 60 degrees), 2, 10
    or 32 m, Polar Geospatial Center, CC BY 4.0; or a USGS 1 m laser survey by its project, "<zone>:<project>[+<project>]".
    The polar ones count from the ellipsoid: `sea` is where the sea stands in them, and is taken off."""
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MAX_RETRY="4")
    import rasterio
    from rasterio.crs import CRS
    from rasterio.transform import from_origin
    from rasterio.warp import Resampling, reproject, transform_bounds

    to = f"{ROOT}/{name}-{100 - round(step)}"  # finer pieces lie over wider ones: a higher number is finer
    if os.path.exists(to + ".json"):
        return
    os.makedirs(ROOT, exist_ok=True)
    n = int(2 * half / step)
    flat = CRS.from_proj4(f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m")
    here = from_origin(-half, half, step, step)
    if kind in ("rema", "arctic"):
        box = transform_bounds(flat, CRS.from_epsg({"rema": 3031, "arctic": 3413}[kind]), -half, -half, half, half)
        files = polar(kind, res, box)
    else:
        zone, projects = kind.split(":")
        west, south, east, north = transform_bounds(flat, CRS.from_epsg(26900 + int(zone)), -half, -half, half, half)
        files = [
            f"{USGS}{project}/TIFF/{word}x{x}y{y}_{project}.tif"
            for x in range(int(west // 10000), int(east // 10000) + 1)
            for y in range(int(south // 10000) + 1, int(north // 10000) + 2)
            for project in projects.split("+")
            for word in (f"USGS_1M_{zone}_", "USGS_one_meter_")  # older projects are named the other way
        ]
    out = np.full((n, n), np.nan, "f4")
    for url in files:
        try:
            with rasterio.open("/vsicurl/" + url) as d:
                piece = np.full((n, n), np.nan, "f4")
                ways = {"dst_transform": here, "dst_crs": flat, "dst_nodata": np.nan, "resampling": Resampling.average if step > d.res[0] * 1.5 else Resampling.bilinear}
                # read only the part of it that is needed
                w = transform_bounds(flat, d.crs, -half, -half, half, half)
                win = d.window(*w).intersection(rasterio.windows.Window(0, 0, d.width, d.height)).round_offsets().round_lengths()
                reproject(d.read(1, window=win).astype("f4"), piece, src_transform=d.window_transform(win), src_crs=d.crs, src_nodata=d.nodata, **ways)
                out = np.where(np.isnan(out), piece, out)
                print("  +", url.rsplit("/", 1)[1], flush=True)
        except (rasterio.errors.RasterioIOError, rasterio.errors.WindowError) as e:
            if "404" not in str(e):
                print("  -", url.rsplit("/", 1)[1], str(e)[:60], flush=True)
    out -= sea
    np.save(to + ".npy", out)
    json.dump({"step": step, "east": -half + step / 2, "north": half - step / 2, "lat": lat, "lon": lon}, open(to + ".json", "w"))
    print(name, step, "m", f"{np.isnan(out).mean():.1%} empty", round(float(np.nanmin(out))), round(float(np.nanmax(out))), flush=True)


NAIP = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={},{},{},{}&bboxSR={}&imageSR={}&size={},{}&format=tiff&bandIds=0,1,2,3&f=image"


def trees(name, lat, lon, zone, half, step):
    """Where trees stand in the United States, seen from the air (NAIP and orthoimagery, USDA and U.S. Geological Survey,
    public domain): leaves throw back infrared, rock and dry grass do not. <name>-trees.npy, on the survey's own grid:
    how green each spot is, and how bright, both 0 to 255."""
    import rasterio
    from rasterio.crs import CRS
    from rasterio.transform import from_origin
    from rasterio.warp import Resampling, reproject, transform

    to, epsg, side = f"{ROOT}/{name}-trees", 26900 + zone, 1500
    if os.path.exists(to + ".npy"):
        return
    os.makedirs(ROOT + "/photo", exist_ok=True)
    n = int(2 * half / step)
    flat = CRS.from_proj4(f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m")
    (e,), (m,) = transform(flat, CRS.from_epsg(epsg), [0.0], [0.0])
    wide, out = side * step, np.zeros((2, n, n), "f4")
    first = lambda v: math.floor((v - half * 1.04) / wide)  # noqa: E731
    for i in range(first(e), math.floor((e + half * 1.04) / wide) + 1):
        for j in range(first(m), math.floor((m + half * 1.04) / wide) + 1):
            kept = f"{ROOT}/photo/{zone}-{step}-{i}-{j}.tif"
            for left in range(5, -1, -1):  # slow, and it gives up now and then
                if os.path.exists(kept):
                    break
                try:
                    with urllib.request.urlopen(NAIP.format(i * wide, j * wide, (i + 1) * wide, (j + 1) * wide, epsg, epsg, side, side), timeout=120) as r:
                        got = r.read()
                    if got[:2] in (b"II", b"MM"):
                        open(kept, "wb").write(got)
                except OSError as wrong:
                    print("  again", i, j, wrong, flush=True)
                    time.sleep(3)
            if not os.path.exists(kept):
                print("  no picture of", i, j, flush=True)
                continue
            with rasterio.open(kept) as d:
                c = d.read().astype("f4")
            both = np.stack([np.clip((c[3] - c[0]) / np.maximum(c[3] + c[0], 1), 0, 1) * 255, c[:3].mean(0)]) + 0.5
            for k in (0, 1):
                part = np.zeros((n, n), "f4")
                reproject(both[k], part, src_transform=from_origin(i * wide, (j + 1) * wide, step, step), src_crs=CRS.from_epsg(epsg), dst_transform=from_origin(-half, half, step, step), dst_crs=flat, dst_nodata=0, resampling=Resampling.bilinear)
                out[k] = np.where(part > 0, part, out[k])
            print("  +", i, j, both.mean((1, 2)).round(), flush=True)
    np.save(to + ".npy", np.clip(out, 0, 255).astype("u1"))
    json.dump({"step": step, "east": -half + step / 2, "north": half - step / 2, "lat": lat, "lon": lon}, open(f"{ROOT}/photo/{name}-trees.json", "w"))


if __name__ == "__main__":
    where, lat, lon = sys.argv[1], *map(float, sys.argv[2:4])
    for level in sys.argv[4:] or ["14,9000", "12,45000"]:
        if level.replace(",", "").isdigit():
            fetch(where, lat, lon, *map(int, level.split(",")))
        elif level.startswith("trees"):
            zone, half, step = level.split(",")[1:]
            trees(where, lat, lon, int(zone), float(half), float(step))
        else:  # rema,2,6000,2   arctic,2,5000,2   11:CA_YosemiteNP_2019_D19,1,5000,2
            kind, *numbers = level.split(",")
            survey(where, lat, lon, kind, *map(int, numbers[:3]), *map(float, numbers[3:]))
