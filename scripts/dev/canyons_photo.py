"""The ground of a canyon photographed from an aeroplane, 0.3 to 1 m to a point (NAIP and orthoimagery, USDA and U.S.
Geological Survey, public domain). The sun of that day is in it, so only what lies level and lit is taken from it, and
only its fine light and dark: how bright the ground is over tens of metres comes from canyons_truth.py.

    python scripts/dev/canyons_photo.py <west> <south> <east> <north> <step>   fetches a box (UTM metres, zone 12)
"""
import math
import os
import subprocess
import sys
import time

import numpy as np
from scipy.ndimage import binary_dilation, gaussian_filter, map_coordinates, minimum_filter

ROOT = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "photo")
FROM = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage"
TILE = 1500


def tile(west, south, east, north, step, epsg=26912):
    """One picture, kept on disk, asked for again when the slow service gives up."""
    from PIL import Image

    os.makedirs(ROOT, exist_ok=True)
    kept = f"{ROOT}/{epsg}-{west:.0f}-{south:.0f}-{east:.0f}-{north:.0f}-{step}.jpg"
    size = f"{round((east - west) / step)},{round((north - south) / step)}"
    url = f"{FROM}?bbox={west},{south},{east},{north}&bboxSR={epsg}&imageSR={epsg}&size={size}&format=jpg&compressionQuality=92&f=image"
    for k in range(6):
        if os.path.exists(kept):
            break
        part = f"{kept}.part"
        subprocess.run(["curl", "-sS", "-m", "150", "-o", part, url], check=False)
        try:
            Image.open(part).load()
            os.rename(part, kept)
            print("photographed", os.path.basename(kept), flush=True)
        except (OSError, SyntaxError):
            time.sleep(5 + 10 * k)
    return np.asarray(Image.open(kept).convert("RGB"))


def mosaic(box, step):
    west, south, east, north = box
    out = np.zeros((round((north - south) / step), round((east - west) / step), 3), "u1")
    for r in range(0, out.shape[0], TILE):
        for c in range(0, out.shape[1], TILE):
            h, w = min(TILE, out.shape[0] - r), min(TILE, out.shape[1] - c)
            out[r : r + h, c : c + w] = tile(west + c * step, north - (r + h) * step, west + (c + w) * step, north - r * step, step)
    return out


class Photo:
    """`ground`: a canyons_kit.Ground, for where the camera stands and looks. `dark`: what is darker than this, over a
    few metres, is shade."""

    def __init__(self, box, step, ground, dark=0.055, even=22):
        self.box, self.step, self.ground = box, step, ground
        c = (mosaic(box, step).astype("f4") / 255) ** 2.2
        gray = c @ np.array([0.25, 0.60, 0.15], "f4")
        shade = gaussian_filter(gray, 4 / step) < dark
        shade = binary_dilation(shade, iterations=max(1, round(3 / step)))
        lit = (~shade).astype("f4")
        # the average of the lit ground around each point
        s = even / step
        weight = gaussian_filter(lit, s) + 1e-3
        around = np.stack([gaussian_filter(c[..., i] * lit, s) / weight for i in range(3)], -1)
        fine = c / np.maximum(around, 0.01)
        self.fine = np.clip(1 + (fine - 1) * lit[..., None], 0.25, 2.2).astype("f4")
        self.lit = gaussian_filter(lit, 1.5)
        green = (c[..., 1] - c[..., 0]) / np.maximum(c[..., 1] + c[..., 0], 0.02)
        # a bush is a dark point a few metres wide in lit ground, greener than what it stands on
        low = gaussian_filter(gray, 0.5 / step)
        self.bush = ((low / (gaussian_filter(gray * lit, 5 / step) / (gaussian_filter(lit, 5 / step) + 1e-3) + 1e-3) < 0.80) & (lit > 0)
                     & (gaussian_filter(green, 0.8 / step) > gaussian_filter(green, 12 / step) + 0.012)).astype("f4")
        # belts of scrub: darker than bare ground and hardly red at all; `lush`: what is truly green
        hue = gaussian_filter(c[..., 0], 1 / step) / np.maximum(gaussian_filter(c[..., 1], 1 / step), 0.004)
        self.scrub = (np.clip((1.45 - hue) / 0.22, 0, 1) * np.clip((0.16 - low) / 0.05, 0, 1) * lit).astype("f4")
        self.lush = np.clip((1.02 - hue) / 0.12, 0, 1).astype("f4")
        self.skin = c.astype("f4")
        # the river without its glitter: the darkest of the few metres around each point
        calm = np.stack([minimum_filter(c[..., i], round(3 / step)) for i in range(3)], -1)
        self.calm = np.stack([gaussian_filter(calm[..., i], 1.2 / step) for i in range(3)], -1).astype("f4")
        self.glitter = gaussian_filter(np.clip(gray - self.calm @ np.array([0.25, 0.60, 0.15], "f4") - 0.02, 0, 0.3), 1.2 / step)

    def river(self, low):
        """Where the river lies, to the metre: green, dark once its glitter is off, and only where the land is `low`
        (a yes or no for every point of the photograph)."""
        import cv2

        r, g, b = np.moveaxis(self.calm, -1, 0)
        soft = [gaussian_filter(self.skin[..., i], 2 / self.step) for i in range(3)]
        sparkling = (gaussian_filter(self.glitter, 3 / self.step) > 0.02) & (soft[0] < soft[1] * 1.12) & (soft[0] < soft[2] * 1.5)
        wet = (((g > r * 1.12) & (g > b * 1.02) & (g < 0.10)) | sparkling) & low
        wet = cv2.morphologyEx(wet.astype("u1"), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
        n, label, stats, _ = cv2.connectedComponentsWithStats(wet)
        big = np.flatnonzero(stats[1:, cv2.CC_STAT_AREA] > 20000) + 1
        return gaussian_filter(np.isin(label, big).astype("f4"), 0.8)

    def places(self):
        """x and y, seen from the camera, of every point of the photograph."""
        g = self.ground
        n = self.box[3] - (np.arange(self.lit.shape[0]) + 0.5) * self.step - g.n
        e = self.box[0] + (np.arange(self.lit.shape[1]) + 0.5) * self.step - g.e
        n, e = np.meshgrid(n, e, indexing="ij")
        s, k = math.sin(g.b), math.cos(g.b)
        return e * k - n * s, e * s + n * k

    def at(self, field, x, y, order=1, outside=0.0):
        g = self.ground
        e = g.e + y * math.sin(g.b) + x * math.cos(g.b)
        n = g.n + y * math.cos(g.b) - x * math.sin(g.b)
        where = [(self.box[3] - n) / self.step - 0.5, (e - self.box[0]) / self.step - 0.5]
        if field.ndim == 3:
            return np.stack([map_coordinates(field[..., i], where, order=order, mode="constant", cval=outside) for i in range(3)], -1)
        return map_coordinates(field, where, order=order, mode="constant", cval=outside)

    def grain(self, x, y):
        """How much lighter or darker, and what other colour, than the ground around: 1 is the same."""
        return self.at(self.fine, x, y, outside=1.0)


if __name__ == "__main__":
    west, south, east, north, step = map(float, sys.argv[1:6])
    print(mosaic((west, south, east, north), step).shape)
