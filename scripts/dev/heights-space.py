"""A piece of the Earth as Sentinel-2 photographed it from space, 10 m to a dot (free to use: "contains modified
Copernicus Sentinel data"), for places seen from above: which is water, which is sand, which is leaf.

    python scripts/dev/heights-space.py <name> <scene, as 19/L/BG/2024/8/S2A_19LBG_20240816_0_L2A> <east> <north> <half, km>

`east` and `north`: the middle, in the scene's own metres (UTM). Writes $PLACE_ASSETS/<name>/space.npy (rows running
south; red, green, blue, infrared, short infrared, 0 to 1, as much light as the ground throws back) and space.json.
"""
import json
import os
import sys

import numpy as np
import rasterio
from rasterio.windows import from_bounds

ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
FILE = "/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/{}/{}.tif"

name, scene = sys.argv[1:3]
east, north, half = float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]) * 1000
os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
bands, size = [], int(half / 5)
for band in ("B04", "B03", "B02", "B08", "B11"):  # the last is short infrared, 20 m: water swallows all of it, muddy or not
    with rasterio.open(FILE.format(scene, band)) as d:
        box = from_bounds(east - half, north - half, east + half, north + half, d.transform)
        bands.append(d.read(1, window=box, boundless=True, out_shape=(size, size)).astype("f4"))
c = np.stack(bands, -1)
c = np.clip(c / 10000, 0, 1)
os.makedirs(f"{ASSETS}/{name}", exist_ok=True)
np.save(f"{ASSETS}/{name}/space.npy", c)
json.dump({"half": half, "scene": scene, "east": east, "north": north}, open(f"{ASSETS}/{name}/space.json", "w"))
print(name, c.shape, [round(float(v), 3) for v in np.percentile(c, [2, 50, 98])])
