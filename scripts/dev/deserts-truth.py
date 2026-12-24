"""The true colours of the American deserts, photographed from above by the satellite Sentinel-2 at ten metres (free to
use: "contains modified Copernicus Sentinel data 2022"), on the same map grid as the laser surveys of deserts-kit.py;
and, nearer by, from an aeroplane, sharp to a metre or two (NAIP: USDA and U.S. Geological Survey, public domain).

    python scripts/dev/deserts-truth.py <place> ...     fetches the photographs from the air (slow: one tile at a time)
    seen = Seen("dunes")
    seen.colour(land, x, y)     how much of red, green and blue light the ground throws back; x right, y ahead
    seen.leafy(land, x, y)      how green it is, by infrared: about 0.1 bare, 0.3 dry brush, 0.6 woods
"""
import importlib
import io
import os
import sys
import time
import urllib.request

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
    "hot-spring": (["12/T/WQ/2022/8/S2B_12TWQ_20220808_0_L2A"], 506000, 4924000, 522000, 4936000, 154, 59),
    "poppies": (["11/S/LU/2019/4/S2A_11SLU_20190414_0_L2A"], 364000, 3830000, 380000, 3852000, 143, 60),  # the great bloom
}

AERIAL = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={0},{1},{2},{3}&bboxSR={4}&imageSR={4}&size={5},{5}&format=jpg&f=image"
# west, south, east, north in UTM metres, the zone, metres in a dot
FLOWN = {
    "red-buttes": (579000, 4095400, 583200, 4098600, 26912, 1.4),
    "red-arches": (597900, 4245300, 606900, 4254300, 26912, 2.0),
    "dunes": (450000, 4182600, 457500, 4192200, 26913, 2.5),
    "hot-spring": (512200, 4929600, 513600, 4931000, 26912, 0.5),
    "poppies": (367600, 3836000, 375000, 3841800, 26911, 1.5),
}


def flown(name):
    """The photograph from the air as numbers from 0 to 1 (light, not screen values); fetched once."""
    from PIL import Image

    west, south, east, north, grid, dot = FLOWN[name]
    side = 1400
    wide, folder = side * dot, f"{desert.ASSETS}/land/air-{name}"
    os.makedirs(folder, exist_ok=True)
    rows, cols = int(np.ceil((north - south) / wide)), int(np.ceil((east - west) / wide))
    out = np.zeros((rows * side, cols * side, 3), "u1")
    for i in range(rows):
        for j in range(cols):
            kept = f"{folder}/{i}-{j}.jpg"
            for again in range(12):
                if os.path.exists(kept):
                    break
                a, d = west + j * wide, north - i * wide
                try:
                    ask = urllib.request.Request(AERIAL.format(a, d - wide, a + wide, d, grid, side), headers={"User-Agent": "asset-fetch/1.0"})
                    got = urllib.request.urlopen(ask, timeout=150).read()
                    Image.open(io.BytesIO(got)).load()
                    with open(kept, "wb") as f:
                        f.write(got)
                    print(name, i, j, len(got) // 1000, "KB", flush=True)
                except Exception as e:  # the service often says no: ask again
                    print(name, i, j, "again:", str(e)[:80], flush=True)
                    time.sleep(8 * (again + 1))
            out[i * side : (i + 1) * side, j * side : (j + 1) * side] = np.asarray(Image.open(kept).convert("RGB"))
    return (out.astype("f4") / 255) ** 2.2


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

        self.near = self.sharper(name) if name in FLOWN else None

    def sharper(self, name):
        """The satellite's true colours with the aeroplane's detail: every forty metres it is the first, below that the
        second, its baked in shadows softened."""
        west, _, _, north, _, dot = FLOWN[name]
        kept = f"{desert.ASSETS}/land/near-{name}.npy"
        if not os.path.exists(kept):
            air = flown(name) + 0.004
            rows, cols = np.mgrid[0 : len(air), 0 : air.shape[1]].astype("f4") * dot + dot / 2
            where = [(self.north - north + rows) / 10 - 0.5, (west - self.west + cols) / 10 - 0.5]
            for k in range(3):
                own = map_coordinates(self.rgb[..., k], where, order=1, mode="nearest")
                fine = np.clip(air[..., k] / gaussian_filter(air[..., k], 22 / dot), 0.25, 2.6)
                air[..., k] = np.clip(gaussian_filter(own, 9 / dot) * np.where(fine < 1, fine**0.72, fine**0.9), 0.004, 0.95)
            np.save(kept, air.astype("f2"))
        return np.load(kept), west, north, dot

    def _at(self, field, land, x, y):
        e, n = land.spot(np.asarray(x, "f8"), np.asarray(y, "f8"))
        return map_coordinates(field, [(self.north - n) / 10 - 0.5, (e - self.west) / 10 - 0.5], order=1, mode="nearest")

    def colour(self, land, x, y):
        c = np.stack([self._at(self.rgb[..., k], land, x, y) for k in range(3)], -1)
        if self.near:
            air, west, north, dot = self.near
            e, n = land.spot(np.asarray(x, "f8"), np.asarray(y, "f8"))
            row, col = (north - n) / dot - 0.5, (e - west) / dot - 0.5
            edge = np.clip(np.minimum.reduce([row, len(air) - row, col, air.shape[1] - col]) * dot / 150, 0, 1)[..., None]
            fine = np.stack([map_coordinates(air[..., k].astype("f4"), [row, col], order=1, mode="nearest") for k in range(3)], -1)
            c = c + (fine - c) * edge
        return c

    def leafy(self, land, x, y):
        return self._at(self.green, land, x, y)


if __name__ == "__main__":
    for place in sys.argv[1:]:
        flown(place)
