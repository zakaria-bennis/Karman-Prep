"""Rock islands: Palau's green limestone domes, dozens of them close together in a blue and turquoise lagoon, from a low
aeroplane. The islands' outlines, the reefs and every blue are the real ones, out of a Sentinel-2 picture from space (contains
modified Copernicus Sentinel data 2023); how the domes rise is ours, and the trees are grown in heights_trees.py.

    python scripts/dev/heights-space.py palau 53/N/MH/2023/5/S2A_53NMH_20230514_0_L2A 431000 794000 9
    python scripts/dev/places/assets.py 4k marble_cliff_05 kloofendal_48d_partly_cloudy_puresky scythian_tombs_puresky
    for l in day night; do python scripts/dev/rock-islands-scene.py $l /tmp/$l.exr 2560 1600 72; done
    python scripts/dev/heights_above.py /tmp/day.exr /tmp/mask.png palau 426150 793800 146 leaf
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/d.exr <16k>/kloofendal_48d_partly_cloudy_puresky.hdr -13 27 200 8 0.42 1,1,1 0.6
    python scripts/dev/heights-sky.py /tmp/night.exr /tmp/n.exr <8k>/scythian_tombs_puresky.hdr -13 27 170 9 0.26 1,0.95,0.86 0.6
    PLACE_MASK=/tmp/mask.png PLACE_DUSK=1 python scripts/dev/places/plate.py rock-islands /tmp/d.exr /tmp/n.exr 330 -13 27 1.3 1.05
    python scripts/dev/places/sky.py rock-islands kloofendal_48d_partly_cloudy_puresky
    python scripts/dev/places/sky.py rock-islands scythian_tombs_puresky night
"""
import importlib
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
from heights_above import Above, cloudy, fan, level, smooth  # noqa: E402

kit, patches = h.kit, h.patches
EYE, PITCH, HALF = float(os.environ.get("EYE", 330)), float(os.environ.get("PITCH", -13)), 27.0
EAST, NORTH, FACE = float(os.environ.get("EAST", 426150)), float(os.environ.get("NORTH", 793800)), float(os.environ.get("FACE", 146))
SEA = np.array((0.003, 0.020, 0.048), "f4")
kit.start()
root = f"{kit.ASSETS}/palau"
near = Above(root, EAST, NORTH, FACE, (424500, 434500, 785500, 795500), 4)
land_ = (near.leaf > 0.45) & (near.seen[..., 3] > 0.10)
shore = near.edge(land_, 0.8)  # metres inland

# ---- the water's colours, made finer; under the islands the nearest water's goes on, so that no green shows at the shore
c = np.maximum(near.seen[..., :3] - np.minimum(cv2.GaussianBlur(near.seen[..., 3:4], (0, 0), 1.5), 0.07)[..., None], 0)  # less the sun's glint, which infrared shows alone
hole = (cv2.dilate(land_.astype("u1"), np.ones((3, 3))) > 0).astype("f4")
weight = cv2.GaussianBlur(1 - hole, (0, 0), 2.0)[..., None] + 1e-4
c = c * (1 - hole[..., None]) + hole[..., None] * cv2.GaussianBlur(c * (1 - hole[..., None]), (0, 0), 2.0) / weight
colour = np.maximum(np.stack([near.larger(c[..., k]) for k in range(3)], -1), 0)
colour = colour / (1 + (colour / 0.60) ** 3) ** (1 / 3)
light = colour.mean(-1)
shallow = smooth(0.03, 0.15, light)
colour = near.grained(colour, 16, 0.55, 0.03)
heads = smooth(1.2, 2.2, cloudy(light.shape, 11, 3, 0.7) + 0.7 * cloudy(light.shape, 110, 2)) * smooth(0.02, 0.09, light) * (1 - smooth(0.30, 0.42, light))
colour *= 1 - heads[..., None] * np.array((0.30, 0.44, 0.52), "f4")
# where it is deep the satellite saw only ripples and thin cloud, in smears: there the sea has one clean colour
bottom = smooth(0.022, 0.075, cv2.GaussianBlur(light, (0, 0), 6))[..., None]
near.lay(colour * bottom + SEA * (1 - shallow[..., None] * bottom))

w = h.Paint("sea")
up, _ = w.above(near)
inside = w.number("inside")
up = w.mix(inside, tuple(float(v) for v in SEA), up)
wind = w.ramp(w.noise((260, 110, 200), 5, 0.6, 23, 0.8), 0.36, 0.64)  # a breeze ruffles it here, and there it lies smooth
swell = w.sum("ADD", w.sum("MULTIPLY", 0.50, w.noise((46, 19, 30), 3, 0.5, 21)), w.sum("MULTIPLY", 0.42, w.noise((11, 5, 8), 4, 0.62, 22, 0.6)))
swell = w.sum("ADD", swell, w.sum("MULTIPLY", w.blend(wind, 0.16, 0.46), w.noise((3.4, 1.7, 2.4), 4, 0.68, 24, 0.5)))
w.finish(up, w.sum("MULTIPLY", w.sum("MULTIPLY", swell, w.number("wave")), w.blend(w.number("open"), 0.45, 1.0)), w.blend(w.number("wave"), 0.24, w.blend(wind, 0.05, 0.12)), 0.85, 1.0)
w.set(IOR=1.33)
X, Y = fan(380, 60000, 1500, 1500, HALF, h.fine)
o = h.sheet("sea", np.stack([X, Y, level(X, Y)], -1), [("wave", smooth(6000, 1500, Y)), ("inside", smooth(20, 500, near.rim(X, Y))), ("open", 1 - smooth(0.02, 0.10, near.look(light, X, Y) * (near.rim(X, Y) > 0)))])
o.data.materials.append(w.m)


# ---- the islands: old reef, lifted out of the sea and rounded by rain, steep to the very edge
def dome(x, y, order=1):
    inland = near.look(shore, x, y, 3)
    # here a wall, there a ledge the bush climbs down to the water over; no two islets alike
    wall = 8 * np.exp(0.50 * patches(x, y, 95, 8) + 0.35 * patches(x, y, 34, 9))
    rounded = 1 - (1 - np.clip((inland - 2) / 105, 0, 1)) ** 2.2  # broad backs, no cones
    up_ = wall * smooth(-1, 5 + 5 * smooth(-0.3, 0.9, patches(x, y, 60, 10)), inland) + 46 * np.exp(0.30 * patches(x, y, 420, 11)) * rounded
    up_ = up_ * (1 + 0.22 * patches(x, y, 210, 3) + 0.20 * patches(x, y, 80, 4)) + (2.6 * patches(x, y, 31, 5) + 1.2 * patches(x, y, 12, 12)) * smooth(8, 30, inland)
    # rain has fluted the rock and eaten holes in it; the sea has cut a notch all along its foot
    bare = smooth(-2, 1, inland) * (1 - smooth(6, 16, inland))
    up_ = up_ + bare * (1.7 * patches(x, y, 7.5, 13) + 1.1 * patches(x, y, 3.2, 14) + 0.6 * patches(x, y, 1.5, 15))
    return np.where(inland > -4, up_ - 3.0 * smooth(1, -4, inland), -8.0) + level(x, y)


near.at = dome
p = h.Paint("limestone")
stone = p.mix(p.ramp(p.noise((14, 14, 11), 7, 0.70, 41), 0.32, 0.68), (0.050, 0.048, 0.042), (0.27, 0.258, 0.225))
stone = p.mix(p.ramp(p.noise((2.6, 2.6, 6), 6, 0.72, 42), 0.47, 0.66), stone, (0.045, 0.045, 0.042))
under = p.mix(p.ramp(p.noise(8, 5, 0.7, 43), 0.35, 0.65), (0.010, 0.021, 0.006), (0.030, 0.052, 0.013))
c = p.mix(p.number("green"), stone, under)
p.finish(p.mix(p.number("wet"), c, (0.020, 0.020, 0.018)), p.sum("ADD", p.sum("MULTIPLY", 2.6, p.noise(4.5, 7, 0.70, 44)), p.sum("MULTIPLY", 1.5, p.ramp(p.noise((2.4, 2.4, 4), 4, 0.6, 45), 0.40, 0.56))), 0.92, 1.0, 1.0)
X, Y = fan(380, 9500, 3600, 2900, HALF, h.fine)
Z = dome(X, Y)
rise = Z - level(X, Y)
isle = h.sheet("islands", np.stack([X, Y, Z], -1), [("green", smooth(4, 13, rise + 5 * patches(X, Y, 14, 6))), ("wet", 1 - smooth(0.6, 2.4, rise))], keep=rise > -5)
isle.data.materials.append(p.m)

if h.ONLY != "land":

    def wood(x, y, z):
        return smooth(1.5, 7, near.look(shore, x, y, 3) + 4.2 * patches(x, y, 12, 6) + 2.5 * patches(x, y, 60, 10))

    greens = ((0.040, 0.086, 0.017), (0.078, 0.128, 0.023), (0.105, 0.150, 0.030), (0.052, 0.096, 0.028), (0.090, 0.112, 0.024))
    dark = ((0.020, 0.048, 0.013), (0.032, 0.070, 0.017), (0.026, 0.056, 0.022))
    sorts = [  # low, wind-cut wood, many kinds pressed close together, with a few that stand out
        (h.canopy("round", greens, tall=8, wide=0.42, each=18, leaves=5200, leaf=0.22, deep=2.1, flat=1.0), 30),
        (h.canopy("dark round", dark, tall=8.5, wide=0.38, each=14, leaves=5200, leaf=0.21, deep=2.4, flat=1.05), 28),
        (h.canopy("bush", greens, tall=4.5, wide=0.60, each=12, leaves=3000, leaf=0.18, deep=2.3, flat=0.95), 34),
        (h.canopy("narrow", dark, tall=10, wide=0.22, each=8, leaves=3800, leaf=0.21, deep=2.2, flat=1.2), 12),
        (h.canopy("broad", greens, tall=11, wide=0.46, each=7, leaves=6500, leaf=0.23, deep=1.2, flat=0.8), 4),
        (h.canopy("bare", ((0.24, 0.22, 0.17),), tall=9, wide=0.32, each=3, leaves=300, leaf=0.16), 0.5),
        (h.palms(((0.060, 0.092, 0.022), (0.042, 0.072, 0.018)), tall=11, each=8), 2.5),
    ]
    kinds = [t for some, _ in sorts for t in some]
    shares = [share / len(some) for some, share in sorts for _ in some]
    for k, one in enumerate(kinds):
        one.name = f"{k:03d} {one.name}"  # Blender hands them out by name, so the names keep our order
    for name, start, end, apart in (("near", 380, 2300, 2.9), ("far", 2300, 9000, 5.6)):
        big = (apart / 2.9) ** 0.75
        grown = h.grow(near, name, kinds, shares, start, end, apart, 0.38 * big, 1.25 * big, HALF, EYE, wood, 14, 0.8, 0.13)
        h.slim(grown, 0.8, 1.35, lambda x, y: np.clip(1 + 0.22 * patches(x, y, 50, 6) + 0.16 * patches(x, y, 14, 7), 0.45, 1.8))

if h.light == "night":
    kit.sky("scythian_tombs_puresky", 26, 7, 0.25, (1, 0.80, 0.60), 0.32)  # the last light under a warm shower that is passing
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 100, 46, 4.4, (1, 0.94, 0.84), 0.85)
h.shoot(EYE, PITCH, HALF, clear=True)
