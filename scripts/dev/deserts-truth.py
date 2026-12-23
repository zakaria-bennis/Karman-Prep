"""The true colours of the American deserts, photographed from above by the satellite Sentinel-2 at ten metres (free to
use: "contains modified Copernicus Sentinel data 2022"), on the same map grid as the laser surveys of deserts-kit.py.

    seen = Seen("dunes")
    seen.colour(land, x, y)     how much of red, green and blue light the ground throws back; x right, y ahead
    seen.leafy(land, x, y)      how green it is, by infrared: about 0.1 bare, 0.3 dry brush, 0.6 woods
"""
import importlib
import os

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

desert = importlib.import_module("deserts-kit")
SCENE = "/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/{}/{}.tif"
# scenes on a clear day with a high sun; west, south, east, north in UTM metres; where the sun stood then, and how high
PLACES = {
    "red-buttes": (["12/S/WG/2022/6/S2A_12SWG_20220608_0_L2A"], 572000, 4088000, 592000, 4112000, 131, 70),
    "dunes": (["13/S/DB/2022/6/S2A_13SDB_20220615_0_L2A"], 444000, 4177000, 460000, 4196000, 134, 71),
    "white-sands": (["13/S/CS/2022/6/S2B_13SCS_20220607_0_L2A"], 340000, 3612000, 384000, 3652000, 119, 71),
    "red-arches": (["12/S/WH/2022/6/S2A_12SWH_20220621_0_L2A", "12/S/XH/2022/6/S2A_12SXH_20220608_0_L2A"], 594000, 4236000, 640000, 4272000, 135, 70),
}


class Seen:
    def __init__(self, name):
        scenes, west, south, east, north, sun, high = PLACES[name]
        self.west, self.north = west, north
        kept = f"{desert.ASSETS}/land/seen-{name}.npz"
        if not os.path.exists(kept):
            import rasterio
            from rasterio.warp import Resampling, reproject
            from rasterio.transform import from_origin

            os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
            shape = ((north - south) // 10, (east - west) // 10)
            c = np.zeros((*shape, 4), "f4")
            for scene in scenes:
                for k, band in enumerate(("B04", "B03", "B02", "B08")):
                    part = np.zeros(shape, "f4")
                    with rasterio.open(SCENE.format(scene, band)) as d:
                        reproject(rasterio.band(d, 1), part, src_nodata=0, dst_nodata=0, dst_transform=from_origin(west, north, 10, 10), dst_crs=d.crs, resampling=Resampling.bilinear)
                    c[..., k] = np.where(c[..., k] == 0, part * 1e-4, c[..., k])
            np.savez_compressed(kept, c=c.astype("f2"))
        c = np.load(kept)["c"].astype("f4")
        self.green = (c[..., 3] - c[..., 0]) / np.maximum(c[..., 3] + c[..., 0], 0.02)
        rgb = c[..., :3]
        # the light of that day comes out again, so that ours can fall on it
        z, zw, zn, step = desert.survey(name)
        rows, cols = np.mgrid[0 : len(rgb), 0 : rgb.shape[1]]
        z = map_coordinates(np.nan_to_num(gaussian_filter(np.nan_to_num(z, nan=float(np.nanmin(z))), 6 / step)), [(zn - north + rows * 10 + 5) / step - 0.5, (west - zw + cols * 10 + 5) / step - 0.5], order=1, mode="constant", cval=np.nan)
        gy, gx = np.gradient(z, 10.0)
        s, h = np.radians(sun), np.radians(high)
        lit = (-gx * np.sin(s) * np.cos(h) + gy * np.cos(s) * np.cos(h) + np.sin(h)) / np.sqrt(1 + gx**2 + gy**2)
        lit = np.where(np.isfinite(lit), lit, np.sin(h))  # beyond the survey it stays as it was
        self.rgb = np.clip(rgb * np.clip(np.sin(h) / np.maximum(lit, 0.12), 0.7, 2.2)[..., None], 0.005, 0.95)

    def _at(self, field, land, x, y):
        e, n = land.spot(np.asarray(x, "f8"), np.asarray(y, "f8"))
        return map_coordinates(field, [(self.north - n) / 10 - 0.5, (e - self.west) / 10 - 0.5], order=1, mode="nearest")

    def colour(self, land, x, y):
        return np.stack([self._at(self.rgb[..., k], land, x, y) for k in range(3)], -1)

    def leafy(self, land, x, y):
        return self._at(self.green, land, x, y)
