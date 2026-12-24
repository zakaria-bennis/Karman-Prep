"""Flat country seen from the air, for the Heights family of places: its colours, water and woods out of a Sentinel-2
picture (heights-space.py), made finer than the satellite saw it with grain of our own, and laid on a level world."""
import json
import math

import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import distance_transform_edt, map_coordinates

ROUND = 14.9e6  # the Earth falls away by the distance squared over this
gen = np.random.default_rng(31)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cloudy(shape, size, octaves=5, fall=0.6):
    """Noise with a mean of 0 and a spread of 1, its largest lumps `size` dots across."""
    out, much = np.zeros(shape, "f4"), 1.0
    for _ in range(octaves):
        if size < 1.2:
            break
        n = gen.normal(size=(int(shape[0] / size * 1.6) + 4, int(shape[1] / size * 1.6) + 4)).astype("f4")
        n = cv2.GaussianBlur(cv2.resize(n, (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC), (0, 0), max(size * 0.12, 0.4))
        out += much * n / n.std()
        size, much = size / 2.1, much * fall
    return out / out.std()


class Above:
    """A square of the satellite's picture as the camera sees it: x right, y ahead, metres. `east`, `north`: where the
    camera is; `face`: which way it looks, in degrees from north. It can stand in for heights-kit's Land."""

    bumps = staticmethod(lambda x, y: 0.0)

    def __init__(self, folder, east, north, face, crop=None, finer=1):
        at = json.load(open(f"{folder}/space.json"))
        seen = np.load(f"{folder}/space.npy")
        west, top = at["east"] - at["half"], at["north"] + at["half"]
        if crop:  # metres: west, east, south, north
            c = [int((crop[0] - west) / 10), int((crop[1] - west) / 10)]
            r = [int((top - crop[3]) / 10), int((top - crop[2]) / 10)]
            c, r = np.clip(c, 0, seen.shape[1]), np.clip(r, 0, seen.shape[0])
            seen, west, top = seen[r[0] : r[1], c[0] : c[1]].copy(), west + c[0] * 10, top - r[0] * 10
        self.seen, self.finer, self.b, self.east, self.north = seen, finer, math.radians(face), east, north
        self.box = {"west": west, "north": top, "east": west + seen.shape[1] * 10, "south": top - seen.shape[0] * 10}
        self.folder = folder
        r, g, i = seen[..., 0], seen[..., 1], seen[..., 3]
        self.leaf = (i - r) / (i + r + 1e-3)
        self.water = (g - seen[..., 4]) / (g + seen[..., 4] + 1e-3) > 0 if seen.shape[2] > 4 else (g - i) / (g + i + 1e-3) > 0

    def larger(self, a):
        return cv2.resize(a.astype("f4"), None, fx=self.finer, fy=self.finer, interpolation=cv2.INTER_CUBIC)

    def edge(self, mask, soft=1.2):
        """Metres to the edge of a mask, over 0 inside it: smooth, so that a bank is a line and no staircase."""
        m = cv2.GaussianBlur(mask.astype("f4"), (0, 0), 0.8) > 0.5
        return cv2.GaussianBlur((distance_transform_edt(m) - distance_transform_edt(~m)).astype("f4"), (0, 0), soft) * 10

    def spot(self, x, y, finer=1):
        x, y, b = np.asarray(x, "f8"), np.asarray(y, "f8"), self.b
        e, n = self.east + y * math.sin(b) + x * math.cos(b), self.north + y * math.cos(b) - x * math.sin(b)
        return [(self.box["north"] - n) * finer / 10 - 0.5, (e - self.box["west"]) * finer / 10 - 0.5]

    def look(self, field, x, y, order=1):
        """What a map says at these spots: one of the satellite's size, or one from larger()."""
        return map_coordinates(field, self.spot(x, y, field.shape[0] / self.seen.shape[0]), order=order, mode="nearest", prefilter=order > 1)

    def grained(self, colour, size=16, much=0.55, least=0.03):
        """The satellite's colours made finer. What is lost between two of its dots comes back as noise as strong as the change it does see there."""
        light = colour.mean(-1)
        around = cv2.GaussianBlur(light, (0, 0), 5)
        rough = np.sqrt(cv2.GaussianBlur((light - around) ** 2, (0, 0), 10))
        grain = cloudy(light.shape, size * self.finer / 10, 4, 0.75)
        return colour * np.exp(np.clip(grain * (much * rough / (light + 0.02) + least), -0.6, 0.6))[..., None]

    def lay(self, colour, fourth=None, name="even"):
        """Keeps a picture for Paint.above(): colours, and a fourth number of your own."""
        self.even = f"{self.folder}/{name}.exr"
        fourth = np.ones(colour.shape[:2], "f4") if fourth is None else fourth
        OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGBA": np.dstack([np.maximum(colour, 0), fourth]).astype("f2")}).write(self.even)

    def rim(self, x, y):
        """Metres to the edge of the picture."""
        r, c = self.spot(x, y)
        return np.minimum(np.minimum(r, self.seen.shape[0] - r), np.minimum(c, self.seen.shape[1] - c)) * 10


def level(x, y):
    return -(np.asarray(x, "f8") ** 2 + np.asarray(y, "f8") ** 2) / ROUND


def fan(start, end, rows, cols, half, fine):
    """Points on the ground from `start` to `end` metres ahead, as fine as the picture shows them."""
    y = np.geomspace(start, end, int(rows / fine))
    Y, U = np.meshgrid(y, np.linspace(-1, 1, int(cols / fine)) * 1.12 * math.tan(math.radians(half)), indexing="ij")
    return U * Y, Y


def main():
    """Where a finished picture shows water, for places/plate.py's $PLACE_MASK:

    python scripts/dev/heights_above.py <render.exr> <mask.png> <name> <east> <north> <face> [how wet: 0; or leaf: all that is no wood; or foam: how far in from the reef's edge, from <name>/foam.npz]
    """
    import os
    import sys

    from scipy.ndimage import gaussian_filter, median_filter, minimum_filter

    source, out, name = sys.argv[1:4]
    east, north, face = (float(v) for v in sys.argv[4:7])
    least = (sys.argv[7:8] or ["0"])[0]
    at = {}
    for part in OpenEXR.File(source).parts:
        for key, channel in part.channels.items():
            if "Position" in f"{part.name() or ''}.{key}":
                at[key[-1]] = channel.pixels.astype("f8")
    x, y, z = (at[k] for k in "XYZ")
    if least == "foam":
        surf = np.load(f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/{name}/foam.npz")
        b, dot = math.radians(face), float(surf["dot"])
        e, n = east + y * math.sin(b) + x * math.cos(b), north + y * math.cos(b) - x * math.sin(b)
        white = map_coordinates(surf["foam"].astype("f4"), [(float(surf["north"]) - n) / dot, (e - float(surf["west"])) / dot], order=1)
        white[(y > 1) & (np.abs(z - level(x, y)) > 1.2)] = 1  # no wave breaks over a tree or a beach
        cv2.imwrite(out, (np.clip(white, 0, 1) * 255).astype("u1"))
        print("surf", round(float((white > 0.1).mean()), 4))
        return
    land = Above(f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/{name}", east, north, face)
    green, infra = land.seen[..., 1], land.seen[..., 3]
    dry = (land.leaf > 0.45) & (infra > 0.10)  # for open sea, where glint and thin cloud pass for land
    water = ~dry if least == "leaf" else land.water if float(least) == 0 else (green - infra) / (green + infra + 1e-3) > float(least)
    wet = land.look(land.edge(water), x, y) > 0
    wet &= (np.abs(z - level(x, y)) < 1.2) & (y > 1)  # and no tree over it
    soft = gaussian_filter(minimum_filter(median_filter(wet.astype("f4"), 5), 3), 1.2)  # a little inside: no bank may move
    cv2.imwrite(out, (np.clip(soft, 0, 1) * 255).astype("u1"))
    print("water", round(float(wet.mean()), 3))


if __name__ == "__main__":
    main()
