"""Measured land for the open-land family (scripts/dev/meadows-kit.py): AWS Terrain Tiles, for any spot on Earth.

    python scripts/dev/meadows-land.py <lat> <lon> [eye] [zoom] [half in km]      a look all the way round, as
                                                                                  /tmp/land.jpg or $LAND_LOOK
"""
import io
import math
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, spline_filter

ROOT = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "land")
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png"


def tile(job):
    for left in range(4, -1, -1):  # so many small files: one now and then is dropped
        try:
            with urllib.request.urlopen(URL.format(*job), timeout=60) as r:
                got = r.read()
            break
        except OSError:
            if not left:
                raise
            time.sleep(1)
    c = np.asarray(Image.open(io.BytesIO(got)).convert("RGB"), "f8")
    return c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768


class Land:
    """Heights around a spot, in metres: x right, y ahead (the bearing, degrees from north), 0 where you stand."""

    def __init__(self, lat, lon, bearing=0.0, zoom=13, half=12000, soft=0.8, tall=1.0):
        n = 2**zoom
        self.step = 40075016.7 * math.cos(math.radians(lat)) / n / 256
        x = (lon + 180) / 360 * n
        y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
        r = half / (self.step * 256)
        xs, ys = range(int(x - r), int(x + r) + 1), range(int(y - r), int(y + r) + 1)
        kept = f"{ROOT}/{lat}_{lon}_{zoom}_{half}.npy"
        if not os.path.exists(kept):
            os.makedirs(ROOT, exist_ok=True)
            with ThreadPoolExecutor(24) as pool:
                got = list(pool.map(tile, [(zoom, i, j) for j in ys for i in xs]))
            np.save(kept, np.concatenate([np.concatenate(got[k * len(xs) : (k + 1) * len(xs)], 1) for k in range(len(ys))]).astype("f4"))
        self.z = gaussian_filter(np.load(kept), soft) * tall
        self.curves = spline_filter(self.z, 3, output="f4")  # once: every look-up would do it again
        self.row, self.col = (y - ys[0]) * 256 - 0.5, (x - xs[0]) * 256 - 0.5
        self.turn = math.radians(bearing)
        self.sea = float(map_coordinates(self.z, [[self.row], [self.col]], order=3)[0])

    def __call__(self, x, y, order=3):
        s, c = math.sin(self.turn), math.cos(self.turn)
        x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
        east, north = s * y + c * x, c * y - s * x
        at = [self.row - north / self.step, self.col + east / self.step]
        return map_coordinates(self.curves if order == 3 else self.z, at, order=order, mode="nearest", prefilter=False) - self.sea


def around(land, eye, sun=250, sun_high=25, low=-12, high=22, wide=1800, reach=None):
    """The view all the way round from the spot, north in the middle, lit from `sun` (a bearing)."""
    az = np.radians(np.linspace(-180, 180, wide, endpoint=False))
    far = np.geomspace(15, reach or 11500, 700)
    d, a = np.meshgrid(far, az, indexing="ij")
    land.turn = 0
    e, n = d * np.sin(a), d * np.cos(a)
    z = land(e, n, 1)
    q = 12.0
    gx, gy = (land(e + q, n, 1) - land(e - q, n, 1)) / 2 / q, (land(e, n + q, 1) - land(e, n - q, 1)) / 2 / q
    s, h = math.radians(sun), math.radians(sun_high)
    lit = np.clip((-gx * math.sin(s) * math.cos(h) - gy * math.cos(s) * math.cos(h) + math.sin(h)) / np.sqrt(1 + gx**2 + gy**2), 0, 1)
    steep = np.degrees(np.arctan(np.hypot(gx, gy)))
    base = np.where(steep[..., None] > 34, [0.55, 0.53, 0.5], [0.25, 0.42, 0.14])
    c = base * (0.25 + 1.0 * lit[..., None])
    air = 1 - np.exp(-d / 16000)[..., None]
    c = c * (1 - air) + np.array([0.6, 0.7, 0.82]) * air
    up = np.degrees(np.arctan2(z - eye, d))
    rows = int((high - low) * wide / 360)
    out = np.tile(np.array([0.7, 0.8, 0.92]), (rows, wide, 1))
    top = np.full(wide, -90.0)
    row = np.arange(rows)[:, None]
    for k in range(len(far)):
        now = np.maximum(top, up[k])
        r0, r1 = (high - now) / (high - low) * rows, (high - top) / (high - low) * rows
        out = np.where(((row >= r0) & (row < r1))[..., None], c[k][None], out)
        top = now
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype("u1"))


if __name__ == "__main__":
    from PIL import ImageDraw

    v = [float(a) for a in sys.argv[1:]] + [2, 13, 12][max(len(sys.argv) - 3, 0) :]
    im = around(Land(v[0], v[1], zoom=int(v[3]), half=v[4] * 1000), v[2], reach=v[4] * 960)
    for b in range(-180, 180, 15):
        ImageDraw.Draw(im).text(((b + 180) * 5, 2), str(b % 360), fill=(200, 0, 0))
    im.save(os.environ.get("LAND_LOOK", "/tmp/land.jpg"))
