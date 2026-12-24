"""The land of the white beach: the real shape of Hill Inlet at Whitehaven Beach, Whitsunday Island, seen from the end
of its northern ridge (terrain tiles, from SRTM), with the sandbanks of its mouth worked out here: no map has them, and
every tide moves them.
"""
import io
import math
import os
import urllib.request

import numpy as np
from PIL import Image
from scipy.ndimage import binary_closing, binary_opening, distance_transform_edt, gaussian_filter, label, map_coordinates, spline_filter

URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/{}/{}.png"
X0, Y0, ACROSS, DOWN = 14971, 9130, 7, 7  # the tiles
EAST, SOUTH, BEARING = 755.0, 875.0, 150.0  # where the camera stands, in the tiles' own points, and where it looks
WEST_, EAST_, NEAR_, FAR_, CELL = -900.0, 900.0, 60.0, 2700.0, 1.5  # the piece with sandbanks, metres from the camera


def tiles(folder):
    kept = f"{folder}/white-beach-land.npy"
    if not os.path.exists(kept):
        rows = []
        for j in range(DOWN):
            row = []
            for i in range(ACROSS):
                got = urllib.request.urlopen(URL.format(X0 + i, Y0 + j), timeout=60).read()
                c = np.asarray(Image.open(io.BytesIO(got)).convert("RGB"), "f4")
                row.append(c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768)
            rows.append(np.hstack(row))
        np.save(kept, np.vstack(rows))
    return np.load(kept)


def noise(shape, size, seed, wide=1.0):
    n = gaussian_filter(np.random.default_rng(seed).normal(size=shape), (size, size * wide))
    return n / n.std()


class Inlet:
    def __init__(self, folder):
        h = tiles(folder)
        self.step = 40075016.7 * math.cos(math.radians(-20.262)) / 2**14 / 256
        # the maps are ragged at the water: keep the solid land, and drop their specks
        land = binary_opening(binary_closing(h > 4.5, iterations=2), iterations=2)
        parts, count = label(land)
        size = np.bincount(parts.ravel())
        land &= size[parts] > 500
        self.shore = gaussian_filter(distance_transform_edt(land) - distance_transform_edt(~land), 1.6).astype("f4") * self.step
        self.high = gaussian_filter(np.where(h > -5, h, 0), 1.0).astype("f4")
        nx, ny = int((EAST_ - WEST_) / CELL), int((FAR_ - NEAR_) / CELL)
        self.banks_ = self.banks(*np.meshgrid(WEST_ + np.arange(nx) * CELL, NEAR_ + np.arange(ny) * CELL))
        self.banks_ = spline_filter(self.banks_, 3).astype("f4")

    def read(self, grid, x, y, order=1):
        t = math.radians(BEARING)
        east, north = x * math.cos(t) + y * math.sin(t), y * math.cos(t) - x * math.sin(t)
        return map_coordinates(grid, [SOUTH - north / self.step, EAST + east / self.step], order=order, mode="nearest")

    def banks(self, x, y):
        """How high the sand of the inlet's mouth stands: 0 is the water. Tongues of sand drawn out and folded by the
        tide, steep on one side and long on the other, and the channels between them."""
        shape = x.shape
        small = lambda size, seed, wide=1.0: np.asarray(Image.fromarray(noise((shape[0] // 4 + 1, shape[1] // 4 + 1), size / CELL / 4, seed, wide).astype("f4")).resize(shape[::-1], Image.BICUBIC))
        # the tide's own bends: the pattern is laid out straight, then carried along them
        a, b = small(150, 3), small(150, 4)
        c, d = small(46, 5), small(46, 6)
        u = x + 120 * a + 26 * c
        v = y + 150 * b + 30 * d
        lean = 0.62
        s, t = u * math.cos(lean) + v * math.sin(lean), v * math.cos(lean) - u * math.sin(lean)
        phase = s / 150 + 0.35 * np.sin(t / 210) + 0.25 * a
        saw = phase - np.floor(phase)
        tongue = np.where(saw < 0.80, saw / 0.80, (1 - saw) / 0.20)  # a long back and a steep front
        tongue = tongue * tongue * (3 - 2 * tongue)
        phase = s / 47 + 0.5 * np.sin(t / 95) + 0.5 * c
        saw = phase - np.floor(phase)
        fine = np.where(saw < 0.75, saw / 0.75, (1 - saw) / 0.25)
        fine = fine * fine * (3 - 2 * fine)
        z = -1.25 + 1.35 * tongue + 0.32 * (fine - 0.5) + 0.42 * small(110, 7) + 0.16 * small(30, 8)
        z = gaussian_filter(z, 1.6)
        # and the ridges the ebb leaves on them, a few metres apart, plain in one place and washed out in the next
        phase = s / 19 + 0.8 * np.sin(t / 40) + 1.1 * c + 0.6 * d + 1.5 * small(30, 13) + 0.5 * small(14, 14)
        z = z + 0.045 * np.sin(math.tau * phase) * np.clip(0.8 * small(42, 9) + 0.3 * small(14, 15), 0, 1.3)
        phase = s / 7.5 + 0.7 * np.sin(t / 19) + 2.3 * c + 1.3 * d + 1.6 * small(13, 16)
        z = z + 0.022 * np.sin(math.tau * phase) * np.clip(0.9 * small(24, 10), 0, 1.5)
        z = gaussian_filter(z, 2.2)  # the tide leaves no teeth
        z = np.where(z > 0, z * 1.9, z)  # what stands dry was heaped up by the last high tide
        return z + 0.035 * noise(shape, 2.6 / CELL, 11) + 0.05 * noise(shape, 7 / CELL, 12)

    def ground(self, x, y):
        """Height of land, sand and sea bed at any place."""
        shape = np.shape(x)
        x, y = np.ravel(x), np.ravel(y)
        back = self.read(self.shore, x, y)  # metres inland, below 0 out in the water
        hill = np.maximum(self.read(self.high, x, y, 1), 0)
        out = -back
        banks = map_coordinates(self.banks_, [(y - NEAR_) / CELL, (x - WEST_) / CELL], order=3, mode="nearest", prefilter=False)
        # sandbanks fill the mouth; towards the open sea (left, and near on the left) the bed falls away
        open_ = np.clip((-x - 0.20 * y - 40) / 330, 0, 1)
        open_ = np.maximum(open_, np.clip((y - 2500) / 200, 0, 1))
        falls = -0.3 - 9 * (1 - np.exp(-np.maximum(out - 25, 0) / 330))
        bed = np.where(banks > -9, banks, 0) * (1 - open_) + (falls + 0.5 * banks) * open_
        beach = 0.055 * (32 + back)  # the rim of dry sand along every shore
        blend = np.clip((back + 62) / 45, 0, 1)
        blend = blend * blend * (3 - 2 * blend)
        sand = bed * (1 - blend) + np.minimum(beach, 1.9 + 0.01 * back) * blend
        rise = np.clip((back - 6) / 50, 0, 1)
        return (sand * (1 - rise) + np.maximum(hill, 1.6) * rise).reshape(shape), back.reshape(shape)
