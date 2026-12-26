"""Finer measured land for the coasts: the 2 m ArcticDEM (Polar Geospatial Center, CC BY 4.0), read straight from its
public store and turned north up, for heights-kit.py's Land in place of its own `near` layer.

    uv pip install rasterio
    python scripts/dev/coasts-survey.py <name> <latitude> <longitude> <tile> [<half width, m>] [<metres to take off>]
    python scripts/dev/coasts-survey.py vestrahorn 64.2475 -14.9661 16_55_1_1 5200 65.6

ArcticDEM counts from the Earth's smooth shape: take off what the sea measures there.
"""
import json
import os
import sys

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT

name, lat, lon, tile = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
half, sea = [*map(float, sys.argv[5:]), 5200, 0][:2] if len(sys.argv) < 7 else map(float, sys.argv[5:7])
STEP = 2.0
url = f"/vsicurl/https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/arcticdem/mosaics/v4.1/2m/{tile[:5]}/{tile}_2m_v4.1_dem.tif"
n = int(2 * half / STEP)
here = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"
with rasterio.open(url) as src, WarpedVRT(src, crs=here, transform=from_origin(-half, half, STEP, STEP), width=n, height=n, resampling=rasterio.enums.Resampling.cubic) as v:
    z = v.read(1).astype("f4")
z[z < -500] = np.nan
print("missing", float(np.isnan(z).mean()), "from", float(np.nanmin(z)), "to", float(np.nanmax(z)))
root = f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/{name}"
np.save(f"{root}/fine.npy", z - sea)
json.dump({"step": STEP, "east": -half + STEP / 2, "north": half - STEP / 2}, open(f"{root}/fine.json", "w"))
