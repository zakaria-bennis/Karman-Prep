"""The lake's land as numbers (for lake-scene.py): the east face of the Teton range, measured (US Geological Survey
3D Elevation Program, 1/3 arc-second, public domain), with the valley in front of it flooded and two low points of
land reaching into the water. x is along the shore, `ahead` is away from the camera, heights are above the lake."""
import os

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
URL = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n44w111/USGS_13_n44w111.tif"
LEVEL, TALL = 2122.0, 1.12  # the lake above the sea; the range stands an eighth taller than it does
ALONG, BACK = 16200.0, 1700.0  # where on the range the camera stands, and how far in front of it


def measured():
    kept = f"{ASSETS}/teton.npy"
    if not os.path.exists(kept):
        import rasterio
        from rasterio.windows import from_bounds

        with rasterio.open("/vsicurl/" + URL) as d:
            np.save(kept, d.read(1, window=from_bounds(-111.0, 43.45, -110.5, 44.0, d.transform)).astype("f4"))
    return np.load(kept)


DEM = measured()
MY, MX = 111120 / 10800, 111320 * np.cos(np.radians(43.8)) / 10800
START, END = np.array([2600 * MX, 3600 * MY]), np.array([3160 * MX, 600 * MY])
NORTH = (END - START) / np.hypot(*(END - START))
WEST = np.array([NORTH[1], -NORTH[0]])
CELL = 8.0
XS, AS = np.arange(-9500, 9500, CELL), np.arange(300, 12500, CELL)


def soft(shape, sizes, seed):
    r, total = np.random.default_rng(seed), 0
    for k, s in enumerate(sizes):
        n = gaussian_filter(r.normal(size=shape), s)
        total = total + n / n.std() * 0.6**k
    return total / total.std()


def build():
    x, ahead = np.meshgrid(XS, AS)
    s, d = ALONG + x, ahead - BACK
    e, n = START[0] + s * NORTH[0] + d * WEST[0], START[1] + s * NORTH[1] + d * WEST[1]
    z = (map_coordinates(DEM, [n / MY, e / MX], order=3, mode="nearest") - LEVEL) * TALL
    rough = soft(x.shape, (60, 26, 11, 5), 4)
    sink = np.clip((BACK + 900 + 160 * rough - ahead) / 900, 0, 1)
    z -= sink * sink * 260
    z = np.where(z < 0, np.maximum(z * 0.7, -30), z)
    for at, off, long, wide, tall in ((-560, 860, 430, 62, 13), (2850, 1180, 640, 85, 18), (-3900, 1300, 700, 90, 20)):
        away = x - at
        bump = np.exp(-np.abs(away / long) ** 2.4 - ((ahead - off - 0.16 * away - 22 * rough) / wide) ** 2)
        z = np.maximum(z, -30 + (30 + tall) * np.clip(bump * 1.6, 0, 1) ** 0.6 + rough * 2.2 * (bump > 0.05))
    gy, gx = np.gradient(z, CELL)
    slant = np.degrees(np.arctan(np.hypot(gx, gy)))
    hollow = np.clip((gaussian_filter(z, 6) - z) / 26, -1, 1)
    small = np.clip((gaussian_filter(z, 2) - z) / 7, -1, 1)
    # snow lies where it is not too steep, deeper in gullies and higher up; trees keep below it and off the slides
    snow = 0.5 + (50 - slant) / 55 + 0.36 * hollow + 0.34 * small + np.clip((z - 950) / 1500, -0.8, 0.25)
    patchy = soft(x.shape, (22, 9, 4), 9)
    wood = 0.55 + (43 - slant) / 26 + (470 - z) / 300 - 0.9 * np.clip(hollow, 0, 1) + patchy * 0.22
    wood = np.where(z < 1.2, 0, np.minimum(wood, 0.55 + (z - 1) / 3))
    return z, snow + 0.05 * patchy, np.clip(wood, 0, 1.2), slant


Z, SNOW, WOOD, SLANT = build()


def at(field, x, ahead, order=1):
    return map_coordinates(field, [(ahead - AS[0]) / CELL, (x - XS[0]) / CELL], order=order, mode="nearest")
