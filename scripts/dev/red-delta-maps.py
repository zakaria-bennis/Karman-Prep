"""The maps red-delta-scene.py is drawn from, beside the satellite's own picture (heights-space.py betsiboka ...):
the coast 130 km round it at 40 m (far.npy), the height of the land (Copernicus DEM, 30 m, high.npy), and which way the river
runs in every arm (flow.npy: east, north and speed, on the 40 m squares of the near picture), solved as water that enters
upstream and leaves through the bay.

    python scripts/dev/heights-space.py betsiboka 38/L/PH/2024/3/S2A_38LPH_20240318_0_L2A 651000 8240000 16
    python scripts/dev/red-delta-maps.py
"""
import json
import os

import cv2
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
root = f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/betsiboka"
FILE = "/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/38/L/{0}/2024/3/S2A_38L{0}_20240318_0_L2A/{1}.tif"
DEM = "/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S{0}_00_E0{1}_00_DEM/Copernicus_DSM_COG_10_S{0}_00_E0{1}_00_DEM.tif"


def onto(files, west, north, step, cols, rows):
    """Pictures in any projection laid on one grid of UTM 38 south, the first that knows a dot first."""
    out = np.zeros((rows, cols), "f4")
    for f in files:
        try:
            with rasterio.open(f) as d, WarpedVRT(d, crs="EPSG:32738", transform=from_origin(west, north, step, step), width=cols, height=rows, resampling=Resampling.average) as v:
                a = v.read(1).astype("f4")
        except rasterio.errors.RasterioIOError as e:
            print("not there:", f.split("/")[-2], str(e)[:80])
            continue
        out = np.where(out == 0, np.where(np.isfinite(a) & (a > -100), a, 0), out)
    return out


west, north = 545000, 8300000
far = np.stack([onto([FILE.format(t, b) for t in ("PH", "NH")], west, north, 40, 3000, 2375) for b in ("B04", "B03", "B02", "B08", "B11")], -1) / 10000
np.save(f"{root}/far.npy", far.clip(0, 1))
json.dump({"west": west, "north": north, "step": 40}, open(f"{root}/far.json", "w"))
high = onto([DEM.format(s, e) for s in (16, 17) for e in (45, 46)], 620000, 8280000, 30, 1700, 1900)
np.save(f"{root}/high.npy", high)
json.dump({"west": 620000, "north": 8280000, "step": 30}, open(f"{root}/high.json", "w"))
print("far", far.shape, "known", round(float((far[..., 1] > 0).mean()), 2), "high", np.percentile(high, [5, 50, 95, 100]))

# ---- the current
seen, at = np.load(f"{root}/space.npy"), json.load(open(f"{root}/space.json"))
g, s = seen[..., 1], seen[..., 4]
wet = cv2.resize(((g - s) / (g + s + 1e-3) > 0).astype("f4"), None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA) > 0.45
_, spots = cv2.connectedComponents(wet.astype("u1"), connectivity=4)
wet = spots == np.bincount(spots[wet]).argmax()  # the river and the bay, no pond
n, rows, cols = int(wet.sum()), *wet.shape
index = np.full(wet.shape, -1)
index[wet] = np.arange(n)
y, x = np.nonzero(wet)
fixed = np.full(n, np.nan)
fixed[(x > cols - 3) & (y > rows * 0.6)] = 1.0  # it comes in at the east
fixed[(y < 3)] = 0.0  # and leaves with the bay in the north
i, j, v, own, right = [], [], [], np.zeros(n), np.zeros(n)
for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
    yy, xx = y + dy, x + dx
    ok = (yy >= 0) & (yy < rows) & (xx >= 0) & (xx < cols)
    other = np.where(ok, index[yy.clip(0, rows - 1), xx.clip(0, cols - 1)], -1)
    ok = other >= 0
    own += ok
    i.append(np.flatnonzero(ok)), j.append(other[ok]), v.append(-np.ones(ok.sum()))
i, j, v = map(np.concatenate, (i, j, v))
free = np.isnan(fixed)
keep = free[i]
i, j, v = np.r_[i[keep], np.arange(n)], np.r_[j[keep], np.arange(n)], np.r_[v[keep], np.where(free, own, 1)]
right[~free] = fixed[~free]
p = np.zeros(wet.shape)
p[wet] = spsolve(coo_matrix((v, (i, j)), shape=(n, n)).tocsc(), right)
w = wet.astype("f4")


def slope(axis):
    """Downhill in the pressure, only between two squares that are both water."""
    a, b, wa, wb = np.roll(p, 1, axis), np.roll(p, -1, axis), np.roll(w, 1, axis), np.roll(w, -1, axis)
    return np.where(w > 0, (np.where(wa > 0, a, p) - np.where(wb > 0, b, p)) / np.maximum(wa + wb, 1), 0)


e, s_ = slope(1), slope(0)
blur = lambda q: cv2.GaussianBlur(q.astype("f4"), (0, 0), 1.2) / np.maximum(cv2.GaussianBlur(w, (0, 0), 1.2), 0.05)  # noqa: E731
e, up = blur(e), -blur(s_)
speed = np.hypot(e, up)
flow = np.stack([e / (speed + 1e-12), up / (speed + 1e-12), speed / np.percentile(speed[wet], 90)], -1).astype("f4")
np.save(f"{root}/flow.npy", flow)
print("flow", flow.shape, "water squares", n, np.percentile(flow[wet][:, 2], [5, 50, 95]))
