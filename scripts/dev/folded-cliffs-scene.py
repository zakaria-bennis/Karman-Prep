"""The Na Pali coast of Kauai from a low aeroplane over the sea: green cliffs in folds like cloth, one behind another, their feet in
the surf. The land is measured to the metre (US Geological Survey, laser survey of 2019) and its colours follow a
photograph from the air (USDA and USGS); the low bush on it, the sea and its foam are ours.

    L="python scripts/dev/heights-land.py kauai 22.178 -159.64"
    $L 14 7; $L fine HI_FEMAR9Kauai_2019_D19/4 -2500 5500 -1500 5000; $L photo 1.5 -2500 5500 -1500 5000
    for l in day night; do python scripts/dev/folded-cliffs-scene.py $l /tmp/$l.exr 2560 1600 96; done
    then heights-sky.py, places/plate.py and places/sky.py, as in rock-islands-scene.py; the numbers are in COASTS-NOTES.md
"""
import importlib
import json
import math
import os
import sys

import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
from heights_above import fan, level, smooth  # noqa: E402

kit, patches = h.kit, h.patches
get = lambda k, v: float(os.environ.get(k, v))  # noqa: E731
EYE, PITCH, HALF = get("EYE", 300), get("PITCH", 0.0), 27.0
EAST, NORTH, FACE = get("EAST", -1700), get("NORTH", 1300), get("FACE", 84)
START, END = 330, 9500
kit.start()
root = f"{kit.ASSETS}/kauai"


# ---- the land, in metres right of us and ahead of us
class Layer:
    def __init__(self, values, about):
        self.v, self.a = values, about

    def look(self, e, n, order=1, outside=np.nan):
        rows, cols = (self.a["north"] - n) / self.a["step"], (e - self.a["east"]) / self.a["step"]
        return map_coordinates(self.v, np.stack([rows, cols]), order=order, mode="constant", cval=outside, prefilter=False)


def about(name):
    return json.load(open(f"{root}/{name}.json"))


near = Layer(np.load(f"{root}/near.npy").astype("f4"), about("near"))  # nine metres a step
fine = np.load(f"{root}/fine.npy")
a = about("fine")
# the fine survey is a strip along the shore. Out to sea it has nothing, and what the wider one has there, a green shelf, is
# made up; inland the wider one is good, and goes on from the edge of the strip without a step
hole = np.isnan(fine)
parts = cv2.connectedComponents(cv2.erode(hole.astype("u1"), np.ones((5, 5), "u1")))[1]
sea = cv2.dilate((parts == parts[8, 8]).astype("u1"), np.ones((5, 5), "u1")) > 0
E, N = np.meshgrid(a["east"] + np.arange(fine.shape[1]) * a["step"], a["north"] - np.arange(fine.shape[0]) * a["step"])
rough = near.look(E, N, 3)
del E, N
known = (~hole).astype("f4")
apart = cv2.GaussianBlur(np.where(hole, 0, fine - rough), (0, 0), 25) / np.maximum(cv2.GaussianBlur(known, (0, 0), 25), 1e-3)
fine = np.where(hole, np.where(sea, -4.0, rough + apart * smooth(0.0, 0.3, cv2.GaussianBlur(known, (0, 0), 25))), fine).astype("f4")
del rough, apart, known, hole, parts, sea
fine = Layer(fine, a)
land = (fine.v > 0.6).astype("u1")
land = cv2.morphologyEx(land, cv2.MORPH_OPEN, np.ones((9, 9), "u1"))
out_ = Layer(distance_transform_edt(1 - land[::2, ::2]).astype("f4") * 2 * a["step"], {**a, "step": 2 * a["step"]})  # metres out to sea
b = math.radians(FACE)


def world(x, y):
    return EAST + y * math.sin(b) + x * math.cos(b), NORTH + y * math.cos(b) - x * math.sin(b)


class Coast:
    def at(self, x, y, order=1):
        e, n = world(x, y)
        z = fine.look(e, n, order)
        far = np.isnan(z)
        if far.any():
            w = near.look(e[far], n[far], outside=-5.0)
            z[far] = np.where((w > 25) & (n[far] < 3900), w, -4.0)
        return z + level(x, y)

    def bumps(self, x, y):
        return np.zeros(len(x))


coast = Coast()

# ---- what the photograph from the air knows: where it is green, where red earth lies bare. Its shadows are not ours
photo = cv2.imread(f"{root}/photo.png")[..., ::-1].astype("f4") / 255
p_about = about("photo")
photo = photo**2.2
surf = Layer(cv2.GaussianBlur(np.clip((photo[..., 0] - 0.10) / 0.25, 0, 1), (0, 0), 0.8), p_about)  # and where the sea is white
photo = cv2.GaussianBlur(photo, (0, 0), 1.3)
photo = np.maximum(photo - np.percentile(photo[::7, ::7][photo[::7, ::7].any(-1)], 2, axis=0) * 0.95, 0)  # less the blue air it was taken through
total = photo.sum(-1) + 0.012
share = photo / total[..., None]
print("shares of red and green", np.percentile(share[1500::9, 1500::9, 0], (10, 50, 90)).round(2), np.percentile(share[1500::9, 1500::9, 1], (10, 50, 90)).round(2))
red = Layer(np.clip((share[..., 0] - 0.36) / 0.14, 0, 1), p_about)
lush = Layer(np.clip((share[..., 1] - 0.34) / 0.12, 0, 1), p_about)
del photo, total, share


def steep(x, y, d=5.0):
    return np.hypot(coast.at(x + d, y) - coast.at(x - d, y), coast.at(x, y + d) - coast.at(x, y - d)) / (2 * d)


X, Y = fan(START, END, 3700, 3000, HALF, h.fine)
Z = coast.at(X, Y)
rise = Z - level(X, Y)
e, n = world(X, Y)
bare = np.nan_to_num(red.look(e, n), nan=0.15)
green = np.nan_to_num(lush.look(e, n), nan=0.4)
wall = steep(X, Y)
hollow = coast.at(X, Y) - (coast.at(X + 22, Y) + coast.at(X - 22, Y) + coast.at(X, Y + 22) + coast.at(X, Y - 22)) / 4  # below 0 in a fold's bottom
rib = smooth(1.5, 7, hollow)  # the crests of the folds are thin of soil
rock = np.clip(smooth(1.25, 2.7, wall + 0.35 * patches(X, Y, 26, 3)) * 0.72 + rib * smooth(0.7, 1.5, wall + 0.3 * patches(X, Y, 40, 16)) * 0.34 + smooth(0.25, 0.80, bare + 0.12 * patches(X, Y, 14, 4)) * 0.8 + 0.8 * (1 - smooth(4, 20, rise + 7 * patches(X, Y, 45, 5) + 3 * patches(X, Y, 15, 17))), 0, 1)
# low bush gives every slope a nap, like velvet: lumps of one to three metres, less where rock looks out
nap = (0.95 * patches(X, Y, 9, 6) + 0.75 * patches(X, Y, 4.2, 7)) * (1 - rock) + (1.6 * patches(X, Y, 11, 8) + 0.8 * patches(X, Y, 4, 9)) * rock
Z = Z + nap * smooth(1, 8, rise) * smooth(END, 5000, Y)

p = h.Paint("pali")
sward = p.mix(p.ramp(p.noise((90, 90, 60), 5, 0.6, 51), 0.35, 0.65), (0.052, 0.080, 0.019), (0.104, 0.112, 0.036))
sward = p.mix(p.ramp(p.noise((7, 7, 6), 5, 0.7, 52), 0.36, 0.66), p.mix(0.55, sward, (0.022, 0.040, 0.012)), sward)
bush = p.mix(p.ramp(p.noise((11, 11, 9), 5, 0.7, 53), 0.35, 0.65), (0.017, 0.042, 0.010), (0.044, 0.080, 0.018))
c = p.mix(p.number("hollow"), sward, bush)
stone = p.mix(p.ramp(p.noise((24, 24, 34), 6, 0.70, 54), 0.33, 0.67), (0.044, 0.034, 0.027), (0.118, 0.086, 0.062))
earth_ = p.mix(p.ramp(p.noise((13, 13, 20), 6, 0.72, 55), 0.3, 0.7), (0.092, 0.046, 0.028), (0.182, 0.098, 0.056))
stone = p.mix(p.sum("MULTIPLY", p.number("red"), 0.8), stone, earth_)
stone = p.mix(p.ramp(p.noise((5, 5, 16), 6, 0.74, 59), 0.50, 0.70), stone, p.mix(0.7, stone, (0.020, 0.019, 0.017)))  # water has run down it in dark streaks
stone = p.mix(p.ramp(p.noise((90, 90, 7), 4, 0.6, 60), 0.56, 0.70), stone, p.mix(0.35, stone, (0.030, 0.024, 0.020)))  # one lava flow on another, here and there
edge = p.sum("ADD", p.sum("MULTIPLY", 0.85, p.sum("SUBTRACT", p.noise((10, 10, 13), 7, 0.74, 56), 0.5)), p.sum("MULTIPLY", 0.55, p.sum("SUBTRACT", p.noise((3, 3, 4), 5, 0.72, 61), 0.5)))
c = p.mix(p.ramp(p.sum("ADD", p.number("rock"), edge), 0.44, 0.66), c, stone)  # grass holds on in every crack
c = p.mix(p.number("wet"), c, (0.022, 0.020, 0.019))
p.finish(c, p.sum("ADD", p.sum("MULTIPLY", p.blend(p.number("rock"), 1.4, 3.4), p.noise(3.4, 7, 0.74, 57)), p.sum("MULTIPLY", 0.7, p.noise(1.1, 4, 0.7, 58))), 0.94, 1.0, 1.0)
o = h.sheet("pali", np.stack([X, Y, Z], -1), [("rock", rock), ("red", smooth(0.25, 0.8, bare)), ("hollow", smooth(1.5, -4.5, hollow + 1.5 * patches(X, Y, 30, 10) - 2.2 * (green - 0.4))), ("wet", 1 - smooth(1.5, 5, rise + 1.2 * patches(X, Y, 9, 11)))], keep=rise > -1.5)
o.data.materials.append(p.m)
del X, Y, Z, rise, e, n, bare, green, wall, hollow, rock, nap, rib

# ---- the sea: a long swell from the north-west, wind ripples in patches, and white water at the foot of the cliffs
X, Y = fan(300, 60000, 1700, 1700, HALF, h.fine)
e, n = world(X, Y)
d = np.nan_to_num(out_.look(e, n), nan=900.0)
w = h.Paint("sea")
wind = w.ramp(w.noise((420, 170, 300), 5, 0.6, 23, 0.8), 0.36, 0.64)
swell = w.sum("ADD", w.sum("MULTIPLY", 0.9, w.noise((70, 24, 40), 3, 0.5, 21)), w.sum("MULTIPLY", 0.5, w.noise((14, 6, 10), 4, 0.62, 22, 0.6)))
swell = w.sum("ADD", swell, w.sum("MULTIPLY", w.blend(wind, 0.14, 0.40), w.noise((4.4, 2.1, 3), 4, 0.68, 24, 0.5)))
lace = w.sum("ADD", w.noise((13, 8, 10), 7, 0.78, 25, 0.9), w.sum("MULTIPLY", 0.62, w.sum("SUBTRACT", w.number("foam"), 0.5)))
white = w.sum("MULTIPLY", w.ramp(lace, 0.50, 0.86), w.number("near"))
blue = w.mix(w.number("shoal"), (0.0035, 0.019, 0.042), (0.012, 0.085, 0.098))
w.finish(w.mix(white, blue, (0.74, 0.78, 0.79)), w.sum("MULTIPLY", swell, w.number("wave")), w.blend(white, w.blend(wind, 0.07, 0.15), 0.8), 0.85, 1.0)
w.set(IOR=1.33)
sets = 0.5 + 0.5 * np.sin(d / 13 + 2.2 * patches(X, Y, 130, 12))  # lines of surf, one behind another
real = np.nan_to_num(surf.look(e, n), nan=0.0) * smooth(420, 300, d)
foam = np.clip(0.75 * real + np.exp(-d / 16) * 1.25 + 0.55 * np.exp(-d / 55) * sets + 0.10 * patches(X, Y, 60, 13), 0, 1.1)
o = h.sheet("sea", np.stack([X, Y, level(X, Y)], -1), [("wave", smooth(9000, 1500, Y)), ("foam", foam), ("near", np.maximum(smooth(130, 45, d), real)), ("shoal", 0.75 * np.exp(-d / 60) + 0.25 * np.exp(-d / 170))])
o.data.materials.append(w.m)
del X, Y, e, n, d, foam, sets

if h.ONLY != "land":
    # what stands higher than the bush: trees down in the folds and on the ledges, close together, all of them small from here
    def wood(x, y, z):
        e_, n_ = world(x, y)
        low = z - (coast.at(x + 22, y) + coast.at(x - 22, y) + coast.at(x, y + 22) + coast.at(x, y - 22)) / 4
        s = steep(x, y)
        inside = smooth(1.0, -4.0, low + 1.5 * patches(x, y, 30, 10)) * 0.9 + 0.07 + 0.25 * smooth(0.2, 0.9, patches(x, y, 60, 14))
        return np.clip(inside, 0, 1) * smooth(2.1, 1.2, s) * smooth(9, 22, z - level(x, y)) * (1 - 0.8 * smooth(0.4, 0.8, np.nan_to_num(red.look(e_, n_), nan=0.2)))

    greens = ((0.036, 0.078, 0.016), (0.062, 0.104, 0.021), (0.082, 0.120, 0.026), (0.046, 0.086, 0.024))
    dark = ((0.018, 0.044, 0.012), (0.028, 0.062, 0.016), (0.024, 0.050, 0.020))
    sorts = [
        (h.canopy("round", greens, tall=6, wide=0.46, each=10, leaves=2600, leaf=0.24, deep=2.0, flat=0.95), 34),
        (h.canopy("dark round", dark, tall=7, wide=0.40, each=10, leaves=2600, leaf=0.24, deep=2.2, flat=1.0), 34),
        (h.canopy("bush", greens, tall=3.4, wide=0.66, each=10, leaves=1600, leaf=0.20, deep=2.2, flat=0.9), 32),
    ]
    kinds = [t for some, _ in sorts for t in some]
    shares = [share / len(some) for some, share in sorts for _ in some]
    for k, one in enumerate(kinds):
        one.name = f"{k:03d} {one.name}"
    for name, start, end, apart in (("near trees", START, 2300, 4.2), ("far trees", 2300, 6000, 7.5)):
        big = (apart / 4.2) ** 0.7
        h.grow(coast, name, kinds, shares, start, end, apart, 0.5 * big, 1.35 * big, HALF, EYE, wood, 9, 0.7, 0.12)

if h.light == "night":
    kit.sky("belfast_sunset_puresky", get("SUN", 149), 5, 0.9, (1, 0.52, 0.42), 0.30)  # the sun has just gone, behind us: the last rose on the folds
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", get("SUN", 149), get("HIGH", 28), 4.6, (1, 0.93, 0.82), 0.80)
h.shoot(EYE, PITCH, HALF, clear=True)
