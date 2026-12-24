"""The true colours of a canyon, seen from above by Sentinel-2 at 10 m (contains modified Copernicus Sentinel data, free
to use), with the sunlight of that moment taken out so that ours can fall on it. In UTM metres, like the surveys of
canyons_kit.py. The idea and the way to the pictures are scripts/dev/meadows-truth.py's."""
import json
import math
import os
import urllib.request

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "truth")
SCENES = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/"


class Seen:
    """`scene`: "12/S/VF/2023/7/S2A_12SVF_20230716_0_L2A"; `box`: west, south, east, north; `ground`: a canyons_kit.Ground,
    which says where the light of that moment fell."""

    def __init__(self, scene, box, ground, step=10):
        self.box, self.step, self.ground = [round(v / step) * step for v in box], step, ground
        west, south, east, north = self.box
        kept = f"{ROOT}/{scene.split('/')[-1]}-{'_'.join(map(str, self.box))}.npz"
        if not os.path.exists(kept):
            self.fetch(scene, kept)
        got = np.load(kept)
        c, leaf = got["rgb"].astype("f4") / 65535, got["leaf"]
        n, e = np.meshgrid(np.arange(north - step / 2, south, -step), np.arange(west + step / 2, east, step), indexing="ij")
        s, k = math.sin(ground.b), math.cos(ground.b)
        y, x = (e - ground.e) * s + (n - ground.n) * k, (e - ground.e) * k - (n - ground.n) * s
        z = gaussian_filter(ground(x, y), 0.7)
        gy, gx = np.gradient(z, step)
        a, h = np.radians(got["sun"])
        lit = (-gx * math.sin(a) * math.cos(h) + gy * math.cos(a) * math.cos(h) + math.sin(h)) / np.sqrt(1 + gx**2 + gy**2)
        sky = np.array([0.09, 0.12, 0.18])  # what reaches the shade is blue
        light = np.maximum(gaussian_filter(lit, 0.7), 0)[..., None] * (1 - sky) + sky
        c = c * np.clip(math.sin(h) / light, 0.7, 1.5)
        self.rgb = np.clip(c, 0.004, 0.9).astype("f4")
        self.leaf = leaf.astype("f4")
        self.wide = np.stack([gaussian_filter(self.rgb[..., i], 5) for i in range(3)], -1)

    def fetch(self, scene, kept):
        import rasterio
        from rasterio.windows import from_bounds

        os.makedirs(ROOT, exist_ok=True)
        os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
        about = json.load(urllib.request.urlopen(f"{SCENES}{scene}/{scene.split('/')[-1]}.json", timeout=60))["properties"]
        bands = []
        for band in ("B04", "B03", "B02", "B08"):
            with rasterio.open(f"/vsicurl/{SCENES}{scene}/{band}.tif") as d:
                bands.append(d.read(1, window=from_bounds(*self.box, d.transform), boundless=True, fill_value=0).astype("f4") * 1e-4)
        c = np.clip(np.stack(bands, -1), 0, 1)
        leaf = (c[..., 3] - c[..., 0]) / np.maximum(c[..., 3] + c[..., 0], 0.02)
        np.savez(kept, rgb=(c[..., :3] * 65535).astype("u2"), leaf=leaf.astype("f2"), sun=[about["view:sun_azimuth"], about["view:sun_elevation"]])
        print("seen from above", scene.split("/")[-1], c.shape, flush=True)

    def _at(self, field, x, y, order=1):
        g = self.ground
        e = g.e + y * math.sin(g.b) + x * math.cos(g.b)
        n = g.n + y * math.cos(g.b) - x * math.sin(g.b)
        at = [(self.box[3] - n) / self.step - 0.5, (e - self.box[0]) / self.step - 0.5]
        return map_coordinates(field, at, order=order, mode="nearest")

    def colour(self, x, y, wide=False):
        """How much of red, green and blue the ground throws back; `wide`: the average of the hundred metres around."""
        field = self.wide if wide else self.rgb
        return np.stack([self._at(field[..., i], x, y) for i in range(3)], -1)

    def ground_colour(self, x, y, much=0.66, rich=1.2):
        """`colour` as a camera on the ground meets it: without the air between, which pales what a satellite sees."""
        c = np.maximum(self.colour(x, y) - np.array([0.002, 0.006, 0.007]), 0.004) * much
        gray = c.mean(-1, keepdims=True)
        return np.maximum((gray + (c - gray) * rich) * np.array([1, 0.88, 0.93]), 0.004)

    def water(self, x, y):
        """A river's own colour: the white glare of the moment taken off, its greens and its weed beds left."""
        c = self.colour(x, y)
        return np.maximum(c - np.maximum(c[..., 2:] - 0.016, 0) - 0.010, 0.0015)

    def leafy(self, x, y):
        """0 bare, 0.3 thin scrub, 0.5 and more grass and trees."""
        return self._at(self.leaf, x, y)
