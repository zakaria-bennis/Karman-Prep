"""Rock islands: Palau's green limestone domes, dozens of them close together in a blue and turquoise lagoon, from a low
aeroplane. The islands' outlines, the reefs and every blue are the real ones, out of a Sentinel-2 picture from space (contains
modified Copernicus Sentinel data 2023); how the domes rise is ours, and the trees are grown in heights_trees.py.

    python scripts/dev/heights-space.py palau 53/N/MH/2023/5/S2A_53NMH_20230514_0_L2A 431000 794000 9
    python scripts/dev/places/assets.py 4k marble_cliff_05 kloofendal_48d_partly_cloudy_puresky kloppenheim_02_puresky
    for l in day night; do python scripts/dev/rock-islands-scene.py $l /tmp/$l.exr 2560 1600 80; done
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
near.lay(colour + SEA * (1 - shallow[..., None]))

w = h.Paint("sea")
up, _ = w.above(near)
inside = w.number("inside")
up = w.mix(inside, tuple(float(v) for v in SEA), up)
swell = w.sum("ADD", w.sum("MULTIPLY", 0.55, w.noise((60, 24, 40), 3, 0.5, 21)), w.sum("MULTIPLY", 0.30, w.noise((13, 6, 9), 5, 0.62, 22, 0.6)))
w.finish(up, w.sum("MULTIPLY", w.sum("MULTIPLY", swell, w.number("wave")), w.blend(w.number("open"), 0.45, 1.0)), w.blend(w.number("wave"), 0.24, 0.10) if h.light == "day" else 0.33, 0.6, 1.0)
w.set(IOR=1.33)
X, Y = fan(380, 60000, 1500, 1500, HALF, h.fine)
o = h.sheet("sea", np.stack([X, Y, level(X, Y)], -1), [("wave", smooth(6000, 1500, Y)), ("inside", smooth(20, 500, near.rim(X, Y))), ("open", 1 - smooth(0.02, 0.10, near.look(light, X, Y) * (near.rim(X, Y) > 0)))])
o.data.materials.append(w.m)


# ---- the islands: old reef, lifted out of the sea and rounded by rain, steep to the very edge
def dome(x, y, order=1):
    inland = near.look(shore, x, y, 3)
    # here a wall, there a ledge the bush climbs down to the water over; no two islets alike
    wall = 9 * np.exp(0.55 * patches(x, y, 95, 8) + 0.35 * patches(x, y, 34, 9))
    up_ = wall * smooth(-1, 6 + 5 * smooth(-0.3, 0.9, patches(x, y, 60, 10)), inland) + 58 * np.exp(0.40 * patches(x, y, 420, 11)) * (1 - np.exp(-np.maximum(inland - 4, 0) / 62.0))
    up_ = up_ * (1 + 0.34 * patches(x, y, 210, 3) + 0.16 * patches(x, y, 75, 4)) + 3.0 * patches(x, y, 28, 5) * smooth(10, 40, inland)
    return np.where(inland > -4, up_ - 3.0 * smooth(1, -4, inland), -8.0) + level(x, y)


near.at = dome
p = h.Paint("limestone")
stone = p.mix(p.ramp(p.noise((9, 9, 22), 6, 0.68, 41), 0.32, 0.68), (0.075, 0.070, 0.058), (0.30, 0.285, 0.245))
stone = p.mix(p.ramp(p.noise((2.2, 2.2, 30), 4, 0.7, 42), 0.50, 0.62), stone, (0.045, 0.045, 0.042))
under = p.mix(p.ramp(p.noise(8, 5, 0.7, 43), 0.35, 0.65), (0.016, 0.032, 0.008), (0.040, 0.066, 0.016))
c = p.mix(p.number("green"), stone, under)
p.finish(p.mix(p.number("wet"), c, (0.020, 0.020, 0.018)), p.sum("MULTIPLY", 2.2, p.noise(5, 6, 0.68, 44)), 0.9, 0.7)
X, Y = fan(380, 9500, 2600, 2100, HALF, h.fine)
Z = dome(X, Y)
rise = Z - level(X, Y)
isle = h.sheet("islands", np.stack([X, Y, Z], -1), [("green", smooth(4, 13, rise + 5 * patches(X, Y, 14, 6))), ("wet", 1 - smooth(0.6, 2.4, rise))], keep=rise > -5)
isle.data.materials.append(p.m)

if h.ONLY != "land":

    def wood(x, y, z):
        return smooth(1.5, 7, near.look(shore, x, y, 3) + 3.5 * patches(x, y, 16, 6) + 2.5 * patches(x, y, 60, 10))

    greens = ((0.036, 0.076, 0.015), (0.078, 0.128, 0.023), (0.022, 0.050, 0.014), (0.100, 0.145, 0.030), (0.045, 0.085, 0.026), (0.080, 0.100, 0.022))
    trees = h.canopy("wood", greens, tall=13, wide=0.40, each=16, leaves=4600, leaf=0.42)
    star = h.palms(((0.105, 0.150, 0.030), (0.070, 0.115, 0.024)), tall=17, each=6)
    for k, one in enumerate(kinds := [*trees, *star]):
        one.name = f"{k:03d} {one.name}"  # Blender hands them out by name, so the names keep our order
    for name, start, end, apart in (("near", 380, 2600, 5.0), ("far", 2600, 9000, 8.5)):
        big = (apart / 5) ** 0.7
        grown = h.grow(near, name, kinds, [10] * len(trees) + [3] * len(star), start, end, apart, 0.45 * big, 1.15 * big, HALF, EYE, wood, 14, 0.8, 0.10)
        h.slim(grown, 0.8, 1.35, lambda x, y: np.clip(1 + 0.22 * patches(x, y, 50, 6) + 0.16 * patches(x, y, 14, 7), 0.45, 1.8))

if h.light == "night":
    kit.sky("kloppenheim_02_puresky", -14, 36, 2.6, (0.98, 1.0, 0.98), 0.12)  # the moon ahead, well over the picture: a soft path of it lies on the water
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 100, 46, 4.4, (1, 0.94, 0.84), 0.85)
h.shoot(EYE, PITCH, HALF, clear=True)
