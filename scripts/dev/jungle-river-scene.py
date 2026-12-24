"""Jungle river: the Manu in Peru, a brown river in great loops through the rainforest, from high above it, late in the
day. Its course, its sandbanks and its cut-off lakes are the real ones, out of a Sentinel-2 picture from space (contains
modified Copernicus Sentinel data 2024); the trees are grown in heights_trees.py. The mist moves, so the site draws it.

    python scripts/dev/heights-space.py manu 19/L/BG/2024/8/S2A_19LBG_20240816_0_L2A 266000 8666000 13
    python scripts/dev/places/assets.py 4k aerial_grass_rock kloofendal_48d_partly_cloudy_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/jungle-river-scene.py $l /tmp/$l.exr 2560 1600 80; done
    python scripts/dev/heights_above.py /tmp/day.exr /tmp/mask.png manu 271440 8662110 311
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/d.exr <16k>/kloofendal_48d_partly_cloudy_puresky.hdr -11 27 60 14 0.5 1,0.95,0.9 0.6
    python scripts/dev/heights-sky.py /tmp/night.exr /tmp/n.exr <16k>/qwantani_dusk_2_puresky.hdr -11 27 60 3 0.2 1,1,1 0.6
    PLACE_MASK=/tmp/mask.png PLACE_DUSK=1 python scripts/dev/places/plate.py jungle-river /tmp/d.exr /tmp/n.exr 430 -11 27 1.3 0.6
    python scripts/dev/places/sky.py jungle-river kloofendal_48d_partly_cloudy_puresky
    python scripts/dev/places/sky.py jungle-river qwantani_dusk_2_puresky night
"""
import importlib
import json
import math
import os
import sys

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = float(os.environ.get("EYE", 430)), float(os.environ.get("PITCH", -11)), 27.0
EAST, NORTH, FACE = float(os.environ.get("EAST", 271440)), float(os.environ.get("NORTH", 8662110)), float(os.environ.get("FACE", 311))
kit.start()
box = json.load(open(f"{kit.ASSETS}/manu/space.json"))
seen = np.load(f"{kit.ASSETS}/manu/space.npy")
red, grn, blu, warm = (seen[..., k] for k in range(4))
leafy, wet = (warm - red) / (warm + red + 1e-3), (grn - warm) / (grn + warm + 1e-3)


def far_from(mask, soft):
    """Metres to the edge of what the satellite shows, over 0 inside: smooth, so that a bank is a line and no staircase."""
    m = gaussian_filter(mask.astype("f4"), 0.8) > 0.5
    return gaussian_filter((distance_transform_edt(m) - distance_transform_edt(~m)).astype("f4"), soft) * 10


river = far_from(wet > 0.0, 1.1)
bank = far_from((wet > 0.0) | (leafy < 0.42), 1.3)  # water and the sand beside it: everything without trees


def GNAW(x, y):
    """Metres by which the banks stray from the smooth line the satellite saw: bites, spits and small bays."""
    return 5.0 * patches(x, y, 46, 51) + 2.6 * patches(x, y, 15, 52)


class Plain:
    """The flat land by the river, as h.Land is for mountains: x right, y ahead, metres from the water's level."""

    bumps = staticmethod(lambda x, y: 0.0)

    def spot(self, x, y):
        b = math.radians(FACE)
        e, n = EAST + y * math.sin(b) + x * math.cos(b), NORTH + y * math.cos(b) - x * math.sin(b)
        return [(box["north"] + box["half"] - n) / 10 - 0.5, (e - box["east"] + box["half"]) / 10 - 0.5]

    def look(self, field, x, y, order=1):
        r, c = self.spot(np.asarray(x, "f8"), np.asarray(y, "f8"))
        return map_coordinates(field, [r, c], order=order, mode="nearest") + (GNAW(x, y) if field is bank else 0.35 * GNAW(x, y))

    def at(self, x, y, order=1):
        x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
        dry = np.maximum(-self.look(river, x, y, 3), -30.0)  # metres from the water
        sand = self.look(bank, x, y) > 0
        rise = np.where(sand, 0.035 * dry, 5.0 * smooth(0, 14, -self.look(bank, x, y)) + 0.035 * np.minimum(dry, 40))
        roll = 5 * smooth(200, 1800, dry) * (1 + 1.6 * patches(x, y, 900, 3) + 0.8 * patches(x, y, 260, 4))
        return np.where(dry > 0, rise + roll, 0.12 * dry) - (x * x + y * y) / 14.9e6


land = Plain()
p = h.Paint("ground")
floor = p.tone(p.mix(0.5, p.scan("aerial_grass_rock", "diff", 40), p.scan("aerial_grass_rock", "diff", 150, 1.3)), 0.9, 0.12, (0.80, 1.0, 0.62))
grains = p.ramp(p.noise((26, 26, 26), 6, 0.65, 2), 0.3, 0.7, 0.72, 1.18)
beach = p.mix(1.0, p.mix(p.ramp(p.noise(60, 4, 0.6, 3), 0.4, 0.6), (0.30, 0.235, 0.165), (0.41, 0.33, 0.235)), grains, "MULTIPLY")
# floods have laid it down in long curved ridges, damp between them, with grass coming up on the oldest
ridge = p.noise((38, 170, 60), 5, 0.55, 9, 1.2)
beach = p.mix(1.0, beach, p.ramp(ridge, 0.36, 0.62, 0.62, 1.10), "MULTIPLY")
beach = p.mix(p.sum("MULTIPLY", 0.6, p.ramp(p.noise((60, 90, 60), 6, 0.68, 10), 0.56, 0.68)), beach, (0.085, 0.100, 0.034))
beach = p.mix(p.number("damp"), beach, (0.13, 0.092, 0.058))
p.finish(p.mix(p.number("sand"), floor, beach), p.sum("MULTIPLY", 0.5, p.noise(9, 5, 0.6, 5)), 0.9, 0.5)
far = h.Paint("canopy far off")
crowns = far.mix(far.ramp(far.noise(60, 6, 0.7, 7), 0.35, 0.65), (0.010, 0.020, 0.006), (0.034, 0.056, 0.015))
far.finish(crowns, far.sum("MULTIPLY", 16, far.noise(34, 4, 0.6, 8)), 0.9, 0.9, 1.0)


def ground(name, start, end, rows, cols, paint, lift=0.0):
    Y, U = np.meshgrid(np.geomspace(start, end, int(rows / h.fine)), np.linspace(-1, 1, int(cols / h.fine)) * 1.12 * math.tan(math.radians(HALF)), indexing="ij")
    X = U * Y
    dry = -land.look(river, X, Y, 3)
    o = h.sheet(name, np.stack([X, Y, land.at(X, Y) + lift], -1), [("sand", smooth(-3, 5, land.look(bank, X, Y))), ("damp", 1 - smooth(1, 16, dry))])
    o.data.materials.append(paint.m)


ground("floor", 330, 15000, 2600, 1900, p)
ground("far canopy", 13000, 45000, 500, 900, far, 24.0)

# ---- the river: brown with the land it has carried off, smooth, and bright with the sky
w = h.Paint("water")
silt = w.mix(w.ramp(w.noise((420, 420, 9), 5, 0.6, 11), 0.35, 0.65), (0.135, 0.078, 0.036), (0.185, 0.112, 0.054))
ripple = w.sum("ADD", w.sum("MULTIPLY", 0.022, w.noise((7, 7, 7), 5, 0.6, 12)), w.sum("MULTIPLY", 0.10, w.noise((60, 60, 60), 3, 0.5, 13)))
w.finish(silt, ripple, 0.16 if h.light == "day" else 0.07, 0.45, 1.0)
w.set(Specular_IOR_Level=0.35 if h.light == "day" else 0.5)
Y, U = np.meshgrid(np.geomspace(330, 15000, int(700 / h.fine)), np.linspace(-1, 1, int(700 / h.fine)) * 1.12 * math.tan(math.radians(HALF)), indexing="ij")
flat = h.sheet("river", np.stack([U * Y, Y, -((U * Y) ** 2 + Y * Y) / 14.9e6], -1), keep=land.look(river, U * Y, Y) > -60)
flat.data.materials.append(w.m)

if h.ONLY != "land":

    def wood(x, y, z):
        return smooth(3, 10, -land.look(bank, x, y))

    def age(x, y):
        """Low and young on the inside of a bend, where the river has only just left; giants on the old land."""
        dry = -land.look(river, x, y)
        young = 0.58 + 0.42 * smooth(30, 420, dry + 90 * patches(x, y, 300, 6))
        n = h.rng.random(np.shape(x))
        return young * np.clip(1 + 0.16 * patches(x, y, 120, 7), 0.6, 1.4) * np.where(n > 0.965, 1.4, 1.0)

    dark = ((0.018, 0.044, 0.013), (0.030, 0.066, 0.016), (0.024, 0.052, 0.020), (0.040, 0.078, 0.022))
    greens = ((0.042, 0.090, 0.018), (0.062, 0.115, 0.022), (0.095, 0.140, 0.026), (0.075, 0.100, 0.018), (0.050, 0.100, 0.036))
    pale = ((0.135, 0.175, 0.050), (0.165, 0.180, 0.062), (0.110, 0.160, 0.060))
    sorts = [  # what grows, and how much of it: a forest is a hundred kinds, and a few of them stand over all the rest
        (h.canopy("dome", greens, each=15, leaves=17000, leaf=0.36, deep=1.6, flat=0.85), 32),
        (h.canopy("dark dome", dark, wide=0.40, each=11, deep=1.8, flat=0.95, leaves=16000, leaf=0.33), 28),
        (h.canopy("narrow", dark, tall=33, wide=0.19, each=7, deep=1.7, leaves=11000, leaf=0.34), 13),
        (h.canopy("small", greens, tall=19, wide=0.42, each=13, leaves=9500, leaf=0.29, deep=1.8, flat=0.95), 36),
        (h.canopy("umbrella", greens, tall=35, wide=0.48, each=7, leaves=20000, leaf=0.36, deep=0.62, flat=0.55), 4.5),
        (h.canopy("pale", pale, tall=28, wide=0.36, each=6, leaves=11000, leaf=0.36, deep=0.8), 6),
        (h.canopy("giant", greens, tall=46, wide=0.40, each=6, leaves=28000, leaf=0.38, deep=0.75, flat=0.62), 2.0),
        (h.canopy("young leaves", ((0.17, 0.17, 0.030), (0.20, 0.11, 0.035)), each=4, leaves=14000, leaf=0.36), 1.2),
        (h.canopy("bare", ((0.20, 0.18, 0.13),), tall=36, wide=0.30, each=3, leaves=900, leaf=0.3), 0.07),
        (h.palms(((0.070, 0.115, 0.022), (0.045, 0.085, 0.020), (0.100, 0.135, 0.030)), each=10), 9),
    ]
    kinds = [t for some, _ in sorts for t in some]
    shares = [share / len(some) for some, share in sorts for _ in some]
    for k, one in enumerate(kinds):
        one.name = f"{k:03d} {one.name}"  # Blender hands them out by name, so the names keep our order

    def forest(x, y, z):
        """Closed, but for the holes that fallen giants have torn, and ragged where the river eats its bank."""
        hole = smooth(1.75, 2.15, patches(x, y, 34, 31) + 0.35 * patches(x, y, 500, 32))
        return wood(x, y, z) * (1 - 0.93 * hole) * (0.45 + 0.55 * smooth(5, 40, -land.look(bank, x, y) + 14 * patches(x, y, 45, 33)))

    for name, start, end, apart in (("near", 420, 2600, 8.2), ("mid", 2600, 7000, 13.0), ("far", 7000, 14000, 22.0)):
        big = (apart / 8.2) ** 0.75
        h.slim(h.grow(land, name, kinds, shares, start, end, apart, 0.45 * big, 1.15 * big, HALF, EYE, forest, 30, 1.5, 0.08), 0.70, 1.35, age)
    # a few trees have dropped their leaves and flower, each kind in its own two or three places
    for k, (c, seed) in enumerate((((0.62, 0.40, 0.030), 41), ((0.44, 0.17, 0.25), 42), ((0.55, 0.20, 0.06), 43))):
        bloom = h.canopy(f"in flower {k}", (c, tuple(0.8 * v for v in c)), tall=36, wide=0.28, each=5, bare=0.3, leaves=15000, leaf=0.36)
        place = lambda x, y, z, seed=seed: 0.16 * wood(x, y, z) * smooth(1.55, 2.0, patches(x, y, 420, seed))  # noqa: E731
        h.grow(land, f"flowers {k}", bloom, [1] * 5, 420, 9000, 17, 0.7, 1.15, HALF, EYE, place, 30, 1.5, 0.05)
    # what grows first on the new sand: willows and cane, bright and low, in rows along the water
    young = h.canopy("cane", ((0.105, 0.165, 0.030), (0.080, 0.140, 0.026), (0.150, 0.190, 0.045)), tall=7.0, wide=0.45, each=6, leaves=1500, leaf=0.42)
    edge = lambda x, y, z: smooth(-4, 3, -land.look(bank, x, y)) * smooth(34, 12, -land.look(bank, x, y)) * 0.9 * smooth(-0.5, 0.8, patches(x, y, 55, 34))  # noqa: E731
    h.grow(land, "cane", young, [1] * len(young), 420, 6000, 4.2, 0.6, 1.4, HALF, EYE, edge, 8, 0.4, 0.05)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 24, 3, 0.35, (1, 0.50, 0.28), 0.8)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 58, 19, 8.0, (1, 0.78, 0.53), 0.5)
h.shoot(EYE, PITCH, HALF, clear=True)
