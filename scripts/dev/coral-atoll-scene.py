"""Coral atoll: Tetiaroa in the South Pacific, a ring of reef and palm islands round a lagoon, from an aeroplane. The reef,
the islands and every blue are the real ones, out of a Sentinel-2 picture from space (contains modified Copernicus
Sentinel data 2020), with finer sand, coral and surf of our own drawn into it; the trees are grown in heights_trees.py.

    python scripts/dev/heights-space.py tetiaroa 6/K/TG/2020/6/S2B_6KTG_20200606_0_L2A 228600 8118000 7
    python scripts/dev/places/assets.py 4k kloofendal_48d_partly_cloudy_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/coral-atoll-scene.py $l /tmp/$l.exr 2560 1600 80; done
    python scripts/dev/heights_above.py /tmp/day.exr /tmp/surf.png tetiaroa 229540 8112060 338 foam
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/d.exr <16k>/kloofendal_48d_partly_cloudy_puresky.hdr -13 27 200 8 0.42 1,1,1 0.6
    python scripts/dev/heights-sky.py /tmp/night.exr /tmp/n.exr <16k>/qwantani_dusk_2_puresky.hdr -13 27 180 7 0.2 0.95,0.95,1.1 0.6
    PLACE_MASK=/tmp/surf.png PLACE_DUSK=1 python scripts/dev/places/plate.py coral-atoll /tmp/d.exr /tmp/n.exr 700 -13 27 0.95 0.9
    python scripts/dev/places/sky.py coral-atoll kloofendal_48d_partly_cloudy_puresky
    python scripts/dev/places/sky.py coral-atoll qwantani_dusk_2_puresky night
"""
import importlib
import json
import math
import os
import sys

import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import distance_transform_edt, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth = h.kit, h.smooth
EYE, PITCH, HALF = float(os.environ.get("EYE", 700)), float(os.environ.get("PITCH", -13)), 27.0
EAST, NORTH, FACE = float(os.environ.get("EAST", 229540)), float(os.environ.get("NORTH", 8112060)), float(os.environ.get("FACE", 338))
FINER = 4  # of our own dots to one of the satellite's: 2.5 m
SEA = np.array((0.0035, 0.020, 0.050), "f4")  # what deep clear ocean gives back
kit.start()
gen = np.random.default_rng(31)
box = json.load(open(f"{kit.ASSETS}/tetiaroa/space.json"))
seen = np.load(f"{kit.ASSETS}/tetiaroa/space.npy")
rows, cols = slice(380, 1240), slice(120, 920)  # the atoll itself
box = {"west": box["east"] - box["half"] + cols.start * 10, "north": box["north"] + box["half"] - rows.start * 10}
seen = seen[rows, cols]
box["east"], box["south"] = box["west"] + seen.shape[1] * 10, box["north"] - seen.shape[0] * 10


def larger(a):
    return cv2.resize(a.astype("f4"), None, fx=FINER, fy=FINER, interpolation=cv2.INTER_CUBIC)


def cloudy(shape, metres, octaves=5, fall=0.6, stretch=None):
    """Noise with a mean of 0 and a spread of 1; `stretch`: an angle along which it is four times as long."""
    out, size, much = np.zeros(shape, "f4"), metres / 10 * FINER, 1.0
    for _ in range(octaves):
        if size < 1.2:
            break
        n = gen.normal(size=(int(shape[0] / size * 1.6) + 4, int(shape[1] / size * 1.6) + 4)).astype("f4")
        n = cv2.GaussianBlur(cv2.resize(n, (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC), (0, 0), max(size * 0.12, 0.4))
        out += much * n / n.std()
        size, much = size / 2.1, much * fall
    return out / out.std()


# ---- the satellite's colours, four times as fine: what is lost between two of its dots is put back as noise of our own,
# as strong as the change it does see there
_, spots, about, _ = cv2.connectedComponentsWithStats((seen[..., :3].max(-1) > 0.03).astype("u1"))
seen[(about[spots, cv2.CC_STAT_AREA] < 60) & (cv2.erode((seen[..., 3] < 0.12).astype("f4"), np.ones((5, 5))) + (seen[..., 3] < 0.06) > 0)] = 0  # ships and lone crests out at sea, but no dark wood
water = seen[..., 3] < 0.13  # hardly any infrared comes out of water
leaf = (seen[..., 3] - seen[..., 0]) / (seen[..., 3] + seen[..., 0] + 1e-3) * (seen[..., 3] > 0.12)
# (the satellite takes its colours one after another, and the waves move on between them: over water the colour is a calm one)
bright = seen[..., :3].mean(-1, keepdims=True)
calm_ = np.dstack([cv2.GaussianBlur(seen[..., k] * water, (0, 0), 5) for k in range(3)]) / np.maximum(cv2.GaussianBlur(bright[..., 0] * water, (0, 0), 5), 1e-4)[..., None]
calm_ = np.minimum(calm_, calm_[..., 1:2] * np.array((1.02, 9, 9)))  # and no sand under water is pink
seen[..., :3] = np.where(cv2.GaussianBlur(water.astype("f4"), (0, 0), 0.8)[..., None] > 0.6, bright * calm_, seen[..., :3])
colour = np.stack([larger(seen[..., k]) for k in range(3)], -1)
colour = np.maximum(colour, 0)
colour = colour / (1 + (colour / 0.62) ** 3) ** (1 / 3)  # wet sand under a hand of water, never whiter than that
light = colour.mean(-1)
rough = np.sqrt(cv2.GaussianBlur((light - cv2.GaussianBlur(light, (0, 0), 5)) ** 2, (0, 0), 10))
grain = cloudy(light.shape, 16, 4, 0.75)
shallow = smooth(0.03, 0.16, light)
heads = smooth(1.35, 2.3, cloudy(light.shape, 26, 3, 0.7) + 0.6 * cloudy(light.shape, 260, 2)) * smooth(0.02, 0.09, light) * (1 - smooth(0.30, 0.42, light))
colour *= np.exp(np.clip(grain * (0.55 * rough / (light + 0.02) + 0.035 * shallow), -0.6, 0.6))[..., None]
colour *= (1 - heads[..., None] * np.array((0.30, 0.42, 0.50), "f4"))  # coral heads, dark on the sand
colour = np.maximum(colour, 0) + SEA * (1 - shallow[..., None])
# the surf: where the satellite saw white at the outer edge, white water, torn as foam is
ocean = cv2.GaussianBlur(((seen[..., :3].mean(-1) < 0.02) & (seen[..., 3] < 0.05)).astype("f4"), (0, 0), 1.5) > 0.5
_, spots = cv2.connectedComponents(ocean.astype("u1"))
ocean = spots == spots[-1, 0]  # not the lagoon, however deep
deep = distance_transform_edt(~ocean)
rim = larger((1 - smooth(5, 11, deep)) * smooth(0.17, 0.42, seen[..., :3].min(-1)))
tint = colour.mean(-1, keepdims=True) * np.array((0.72, 1.08, 1.16), "f4")
colour += (tint - colour) * larger(1 - smooth(8, 15, deep))[..., None] * smooth(0.04, 0.12, light)[..., None]
wet = larger(1 - smooth(8, 13, deep))[..., None]  # the white it saw there was waves, and those are live: the reef under them is dim
crust = np.clip(0.125 * (1 + 0.30 * cloudy(light.shape, 45, 5, 0.75)), 0.05, 0.2)[..., None] * np.array((0.98, 1.05, 0.97), "f4")
colour *= 1 + (np.minimum(1, crust / np.maximum(colour.mean(-1, keepdims=True), 1e-3)) - 1) * wet
lace = 0.62 * cloudy(light.shape, 34, 3, 0.8) + 0.6 * np.abs(cloudy(light.shape, 15, 3, 0.8)) - 0.35 * np.abs(cloudy(light.shape, 9, 2, 0.8))
crest = larger(smooth(5.5, 2.5, np.abs(deep - 3.5) * 2))  # where the swell trips over the reef's edge
# (only what the last wave left lies here, in shreds: the waves themselves are live, in src/lib/places/coral-atoll)
foam = smooth(0.55, 1.6, rim * (0.45 + 0.5 * crest) + 0.42 * lace * smooth(0.02, 0.30, rim)) * 0.38
colour = colour * (1 - foam[..., None]) + foam[..., None] * np.array((0.70, 0.76, 0.78), "f4")
inward = larger(cv2.GaussianBlur((deep - distance_transform_edt(ocean)).astype("f4"), (0, 0), 0.8)) * 10
inward += 7 * cloudy(light.shape, 110, 3, 0.6)  # no reef's edge is a drawn line
breaks = larger(cv2.GaussianBlur(((distance_transform_edt(~((seen[..., :3].min(-1) > 0.17) & (np.abs(cv2.resize(inward, seen.shape[1::-1]) - 40) < 90))) < 14)).astype("f4"), (0, 0), 5))
by_trees = distance_transform_edt(cv2.GaussianBlur((leaf > 0.35).astype("f4"), (0, 0), 1.0) < 0.4) < 9  # surf throws infrared back too, but nothing grows there
dry = larger(cv2.GaussianBlur((~water & by_trees & (deep > 6)).astype("f4"), (0, 0), 0.7))
dry = np.clip(dry + 0.16 * cloudy(light.shape, 34, 4, 0.7) * smooth(0.02, 0.4, dry) * (1 - smooth(0.75, 1.0, dry)), 0, 1)  # beaches with spits and bays
green = larger(leaf) + 0.07 * cloudy(light.shape, 40, 4, 0.75)
ground = np.stack([larger(cv2.GaussianBlur(seen[..., k], (0, 0), 1.0)) for k in range(3)], -1)
in_ = np.clip((inward + 60) / 220, 0, 1)
np.savez(f"{kit.ASSETS}/tetiaroa/foam.npz", foam=(in_ * np.maximum(smooth(0.1, 0.6, breaks), smooth(0.6, 1.0, in_))).astype("f2"), west=box["west"], north=box["north"], dot=10 / FINER)  # for heights_above.py
print("map", colour.shape, "foam", round(float(foam.mean()), 4), flush=True)


class Reef:
    """The sea and what stands out of it: x right, y ahead, metres from its level."""

    bumps = staticmethod(lambda x, y: 0.0)
    b, box, east, north = math.radians(FACE), box, EAST, NORTH
    even = f"{kit.ASSETS}/tetiaroa/even.exr"

    def look(self, field, x, y):
        x, y, b = np.asarray(x, "f8"), np.asarray(y, "f8"), self.b
        e, n = EAST + y * math.sin(b) + x * math.cos(b), NORTH + y * math.cos(b) - x * math.sin(b)
        k = FINER / 10
        return map_coordinates(field, [(box["north"] - n) * k - 0.5, (e - box["west"]) * k - 0.5], order=1, mode="nearest")

    def at(self, x, y, order=1):
        up = self.look(dry, x, y)
        x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
        return -3 + 4.6 * smooth(0.1, 1.0, up) + 1.2 * smooth(0.2, 0.7, self.look(green, x, y)) - (x * x + y * y) / 14.9e6


OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGBA": np.dstack([colour, foam]).astype("f2")}).write(Reef.even)
reef = Reef()
fan = np.linspace(-1, 1, int(1500 / h.fine)) * 1.12 * math.tan(math.radians(HALF))

# ---- the sea: the light that comes up out of it, and the sky on its ripples
w = h.Paint("sea")
up, white = w.above(reef)
inside = w.number("inside")
up = w.mix(inside, tuple(SEA), up)
swell = w.sum("ADD", w.sum("MULTIPLY", 1.5, w.noise((90, 30, 60), 3, 0.5, 21)), w.sum("MULTIPLY", 0.55, w.noise((17, 7, 10), 5, 0.62, 22, 0.6)))
calm = w.blend(w.number("open"), 0.30, 1.0)
w.finish(up, w.sum("MULTIPLY", w.sum("MULTIPLY", swell, w.number("wave")), calm), w.blend(w.sum("MULTIPLY", white, inside), w.blend(w.number("wave"), 0.25, 0.11), 0.85), 0.6, 1.0)
w.set(IOR=1.33)
Y, U = np.meshgrid(np.geomspace(600, 60000, int(1500 / h.fine)), fan, indexing="ij")
X = U * Y
b = math.radians(FACE)
e, n = EAST + Y * math.sin(b) + X * math.cos(b), NORTH + Y * math.cos(b) - X * math.sin(b)
edge = np.minimum(np.minimum(e - box["west"], box["east"] - e), np.minimum(n - box["south"], box["north"] - n))
lit = reef.look(light, X, Y) * (edge > 0)
sea = h.sheet("sea", np.stack([X, Y, -(X * X + Y * Y) / 14.9e6], -1), [("wave", smooth(9000, 2200, Y)), ("inside", smooth(20, 400, edge)), ("open", 1 - smooth(0.02, 0.10, lit))])
sea.data.materials.append(w.m)

# ---- the islands: coral sand, and the floor under the palms
p = h.Paint("island")
c, _ = p.above(reef)
sand = p.mix(p.ramp(p.noise((22, 22, 22), 5, 0.65, 3), 0.35, 0.65), (0.50, 0.44, 0.34), (0.66, 0.60, 0.49))
under = p.mix(p.ramp(p.noise((9, 9, 9), 6, 0.7, 4), 0.3, 0.7), (0.030, 0.040, 0.014), (0.085, 0.095, 0.034))
p.finish(p.mix(p.number("green"), sand, under), p.sum("MULTIPLY", 0.8, p.noise(8, 5, 0.6, 5)), 0.95, 0.5)
Y, U = np.meshgrid(np.geomspace(900, 9500, int(2000 / h.fine)), fan, indexing="ij")
X = U * Y
Z = reef.at(X, Y)
isle = h.sheet("islands", np.stack([X, Y, Z], -1), [("green", smooth(0.32, 0.55, reef.look(green, X, Y)))], keep=reef.look(dry, X, Y) > 0.12)
isle.data.materials.append(p.m)

if h.ONLY != "land":

    def wood(x, y, z):
        return smooth(0.36, 0.52, reef.look(green, x, y)) * (reef.look(dry, x, y) > 0.6)

    def shore(x, y, z):
        g = reef.look(green, x, y)
        return smooth(0.20, 0.36, g) * (1 - smooth(0.5, 0.7, g)) * 0.7 * (reef.look(dry, x, y) > 0.55)

    greens = ((0.040, 0.082, 0.017), (0.078, 0.125, 0.023), (0.105, 0.145, 0.030), (0.052, 0.092, 0.028))
    dark = ((0.022, 0.050, 0.014), (0.034, 0.070, 0.018), (0.028, 0.058, 0.022))
    sorts = [  # what grows on coral sand: thick low wood within, and coconut palms that lean out over the beach
        (h.canopy("round", greens, tall=11, wide=0.42, each=14, leaves=6000, leaf=0.27, deep=2.0, flat=1.0), 24),
        (h.canopy("dark round", dark, tall=12, wide=0.38, each=11, leaves=6000, leaf=0.26, deep=2.3, flat=1.05), 22),
        (h.canopy("bush", greens, tall=6, wide=0.60, each=9, leaves=3400, leaf=0.23, deep=2.2, flat=0.95), 22),
        (h.canopy("broad", greens, tall=14, wide=0.44, each=6, leaves=8000, leaf=0.28, deep=1.2, flat=0.8), 5),
    ]
    star = h.palms(((0.075, 0.112, 0.026), (0.052, 0.086, 0.021), (0.110, 0.130, 0.036)), tall=14, each=14)
    low_ = sorts[2][0]
    sorts.append((star, 20))
    kinds = [t for some, _ in sorts for t in some]
    shares = [share / len(some) for some, share in sorts for _ in some]
    for k, one in enumerate(kinds):
        one.name = f"{k:03d} {one.name}"  # Blender hands them out by name, so the names keep our order

    def groves(x, y):
        """Where coconuts were planted once, or stand by themselves: 0 to 1."""
        return smooth(0.35, 0.95, h.patches(x, y, 260, 8) + 0.35 * h.patches(x, y, 60, 9))

    def gaps(x, y):
        return 1 - 0.85 * smooth(1.25, 1.7, h.patches(x, y, 75, 10))

    def size(x, y):
        return np.clip(1 + 0.30 * h.patches(x, y, 110, 6) + 0.16 * h.patches(x, y, 24, 7), 0.42, 1.8) * (0.55 + 0.45 * smooth(0.40, 0.75, reef.look(green, x, y)))

    mixed = [share * (0.25 if one in star else 1) for one, share in zip(kinds, shares)]
    for name, start, end, apart in (("near", 900, 3200, 4.2), ("far", 3200, 9500, 7.0)):
        grown = h.grow(reef, name, kinds, mixed, start, end, apart, 0.5, 1.25, HALF, EYE, lambda x, y, z: wood(x, y, z) * gaps(x, y) * (1 - 0.9 * groves(x, y)), 18, 0.6, 0.12)
        if grown:
            h.slim(grown, 0.7, 1.45, size)
        h.grow(reef, name + " palms", star, [1] * len(star), start, end, apart * 1.12, 0.75, 1.2, HALF, EYE, lambda x, y, z: wood(x, y, z) * gaps(x, y) * groves(x, y) * 0.9, 18, 0.5, 0.14)
        h.grow(reef, name + " bushes under them", low_, [1] * len(low_), start, end, apart * 1.1, 0.5, 1.0, HALF, EYE, lambda x, y, z: wood(x, y, z) * groves(x, y) * 0.9, 18, 0.6, 0.1)
        h.grow(reef, name + " palms by the shore", star, [1] * len(star), start, end, apart * 1.2, 0.45, 1.05, HALF, EYE, lambda x, y, z: shore(x, y, z) * smooth(-0.8, 0.6, h.patches(x, y, 45, 11)), 18, 0.5, 0.24)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 70, 3, 0.02, (1, 0.6, 0.6), 0.42)  # violet, a while after sunset
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 105, 48, 4.2, (1, 0.94, 0.84), 0.9)
h.shoot(EYE, PITCH, HALF, clear=True)
