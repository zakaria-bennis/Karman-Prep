"""The golden larch lake: Lake Azas (Todzha) in Tuva, southern Siberia, in the third week of September, from 380 metres above its
eastern bays. The hills, the islands, every bay, bog and pond stand where they truly stand (Copernicus GLO-30 and a Sentinel-2 picture
of September 20, 2019), and the dark woods where that picture shows them; the week when the larches are all gold, and everything finer
than ten metres, are ours. The plants are grown in larch_lake_plants.py.

    python scripts/dev/places/assets.py 16k kloofendal_48d_partly_cloudy_puresky industrial_sunset_puresky
    for l in day night; do python scripts/dev/larch-lake-scene.py $l /tmp/$l.exr 2560 1600 192; done
    python scripts/dev/larch-lake-scene.py mask /tmp/day.exr 2560 1600 1
    PLACE_DUSK=1 PLACE_QUALITY="86 90" PLACE_MASK=/tmp/day-mask.png python scripts/dev/places/plate.py larch-lake /tmp/day.exr /tmp/night.exr 365 -9.6 27 1 1
    python scripts/dev/places/sky.py larch-lake kloofendal_48d_partly_cloudy_puresky day --fine --span 128 --way right --glare 5
    python scripts/dev/places/sky.py larch-lake industrial_sunset_puresky night --fine --span 128 --way right --glare 5
    python scripts/dev/places/mirror.py larch-lake kloofendal_48d_partly_cloudy_puresky industrial_sunset_puresky --drawn-calm
"""
import importlib
import math
import os
import sys

import bpy
import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
h = importlib.import_module("heights-kit")
import larch_lake_plants as plants  # noqa: E402

kit, rng, smooth, patches = m.kit, m.rng, h.smooth, h.patches
light, out, width, height, samples = m.arguments()
SPOTS = {"bays": (52.3904, 96.5695, 250, 365.0, -9.6), "shore": (52.3560, 96.5055, 352, 380.0, -10.0)}
LAT, LON, FACE, EYE, PITCH = SPOTS[os.environ.get("SPOT", "bays")]
HALF = 27.0
SCENE = "47/U/LU/2019/9/S2B_47ULU_20190920_1_L2A"
kit.start()
land = m.Truth(LAT, LON, float(os.environ.get("FACE", FACE)), [SCENE], 26000, soft=1.0)
fine = 1.0 if width > 2000 else 0.62 if width > 1200 else 0.45
WIDE = math.tan(math.radians(HALF)) * 1.10


def rough(x, y, metres, seed, times=4, fall=0.55):
    """Unevenness around 0 with a spread of about 1: lumps `metres` across, and smaller ones in them."""
    total, much = 0.0, 1.0
    for k in range(times):
        c, s = math.cos(0.9 * k + seed), math.sin(0.9 * k + seed)
        total = total + much * patches(c * x - s * y + 977 * k, s * x + c * y + 533 * k, metres, seed + k)
        metres, much = metres / 2.7, much * fall
    return total / 1.2


# ---- the lake and the ponds, on a map of ten metres to a dot: x right, y ahead
STEP, X0, Y0 = 10.0, -13000.0, -300.0
gx, gy = np.meshgrid(np.arange(X0, 13000, STEP), np.arange(Y0, 23000, STEP))
seen, leaf = land.colour(gx, gy), land.leafy(gx, gy)
warm = seen[..., 0] * (1 + leaf) / np.maximum(1 - leaf, 0.05)  # infrared, out of the green it was kept as
wetness = (seen[..., 1] - warm) / np.maximum(seen[..., 1] + warm, 0.02)
raw = land(gx, gy, 1)
water = (wetness > 0.0) & (warm < 0.09)
marks, _ = label(water)
sizes = np.bincount(marks.ravel())
sizes[0] = 0
water &= sizes[marks] > 6
lake = marks == sizes.argmax()
LEVEL = float(np.median(raw[lake]))
w = gaussian_filter(water.astype("f8"), 8) + 1e-9
level = gaussian_filter(np.where(water, raw, 0), 8) / w
level = np.where(gaussian_filter(lake.astype("f4"), 20) > 1e-3, LEVEL, np.where(w > 1e-3, level, raw - 3))
print("water", water.mean().round(3), "lake at", round(LEVEL, 1), flush=True)
to_water = gaussian_filter((distance_transform_edt(water) - distance_transform_edt(~water)).astype("f4"), 0.8) * STEP


def chart(field, x, y):
    return map_coordinates(field, [(np.asarray(y) - Y0) / STEP, (np.asarray(x) - X0) / STEP], order=1, mode="nearest")


dry = ~cv2.dilate(water.astype("u1"), np.ones((5, 5), "u1")).astype(bool) & (np.hypot(gx, gy) < 9000)
shade_, red_ = seen.mean(-1), seen[..., 0] / np.maximum(seen[..., 1], 0.01)
print("shade", np.percentile(shade_[dry], (4, 25, 50, 75, 96)).round(4), "red", np.percentile(red_[dry], (4, 25, 50, 75, 96)).round(3), "leafy", np.percentile(leaf[dry], (4, 25, 50, 75, 96)).round(3), flush=True)
# open land, bog and meadow: redder and paler than any wood
bare = gaussian_filter(np.clip((red_ - 1.02) / 0.22, 0, 1) * np.clip((0.70 - leaf) / 0.12, 0, 1), 0.7).astype("f4")
# where the evergreens are: darkest, and least red
mid = np.median(shade_[dry])
dark_ = gaussian_filter(np.clip((mid * 1.02 - shade_) / (mid * 0.38), -1, 1) + np.clip((np.median(red_[dry]) - red_) / 0.14, -1, 1), 1.0).astype("f4")
del gx, gy, seen, leaf, warm, raw, marks, dry, red_, shade_, wetness


def shape(x, y):
    """The height of the ground, the water's level, how far into the water (metres; below 0 on land), how boggy the shore is."""
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    far = np.hypot(x, y)
    near = smooth(14000, 9000, far)
    bog = smooth(-0.35, 0.75, rough(x, y, 420, 5, 3) + 2.2 * chart(bare, x, y) - 0.35)
    # ten metres to a dot shows no point, no notch and no islet of sedge: they are ours
    much = (2.5 + 5.5 * bog) * near
    u = x + much * rough(x, y, 48, 11, 3, 0.62) + 1.7 * rough(x, y, 9, 14, 2) * near
    v = y + much * rough(x, y, 48, 17, 3, 0.62) + 1.7 * rough(x, y, 9, 20, 2) * near
    wet = chart(to_water, u, v) + near * bog * 3.5 * rough(x, y, 30, 23, 3)
    lies = chart(level, x, y)
    true = land(x, y)
    d = np.maximum(-wet, 0)
    rise = np.minimum(d, 60)
    low = 0.10 + (0.030 * rise) * bog + (0.45 * smooth(0, 5, d) + 0.10 * rise) * (1 - bog) + 0.10 * rough(x, y, 6, 26, 2) * smooth(0, 6, d)
    flat = 26 + 60 * bog
    grown = smooth(flat, flat + 190, d)
    top = lies + low + (np.maximum(true, lies + low) - lies - low) * grown + 0.5 * rough(x, y, 60, 29, 3) * smooth(20, 90, d)
    # a shelf of sand, stones and mud, then the lake falls away
    shelf = 9 + 26 * smooth(-0.6, 1.2, rough(x, y, 240, 33, 2)) + 22 * bog
    bed = lies - 0.03 - 0.75 * smooth(0, 1, wet / shelf) - 7 * smooth(0.75, 3.2, wet / shelf) + 0.12 * rough(x, y, 12, 36, 3) * smooth(0, 4, wet)
    z = np.where(wet > 0, bed, top)
    bend = far**2 / 14.9e6
    return z - bend, lies - bend, wet, bog


# ---- the colours of September
LEMON, GOLD, AMBER, GREENISH, RUST = (np.array(c, "f4") for c in ((0.600, 0.480, 0.110), (0.620, 0.430, 0.085), (0.520, 0.305, 0.070), (0.330, 0.310, 0.100), (0.300, 0.175, 0.080)))
SPRUCE, PINE = np.array((0.026, 0.037, 0.022), "f4"), np.array((0.040, 0.057, 0.040), "f4")
STRAW, SEDGE, HEATH, MOSS = (np.array(c, "f4") for c in ((0.250, 0.185, 0.085), (0.235, 0.130, 0.040), (0.165, 0.098, 0.052), (0.085, 0.086, 0.040)))


def woods(x, y):
    """How thick the wood is there, 0 to 1; how much of it is dark; how old it is; and how far its gold has come."""
    open_ = np.clip(chart(bare, x, y) * 1.25 + 0.22 * rough(x, y, 85, 41, 3) - 0.05, 0, 1)
    thick = (1 - smooth(0.30, 0.75, open_)) * np.clip(0.88 + 0.26 * rough(x, y, 65, 44, 3), 0.15, 1)
    dark = smooth(0.15, 1.35, chart(dark_, x, y) * 0.62 + 0.50 * rough(x, y, 230, 47, 3) + 0.46 * rough(x, y, 48, 50, 3) + 0.32)
    age = 0.55 * rough(x, y, 300, 53, 2) + 0.45 * rough(x, y, 70, 56, 2)
    turn = 0.75 * rough(x, y, 520, 59, 3) + 0.45 * rough(x, y, 90, 62, 2) - 0.45
    return thick.astype("f4"), dark.astype("f4"), age, turn


def gold(turn):
    """The colour of a larch, from green gold over lemon and gold to amber and rust."""
    stops = [-2.3, -1.2, -0.2, 0.8, 1.9, 2.9]
    of = np.stack([GREENISH, GREENISH * 0.4 + LEMON * 0.6, LEMON * 0.7 + GOLD * 0.3, GOLD, AMBER, RUST])
    return np.stack([np.interp(turn, stops, of[:, k]) for k in range(3)], -1).astype("f4") * 1.12


if light == "mask":  # <finished day.exr>: for plate.py's $PLACE_MASK: black on bare ground and stones, gray (.45) where plants grow, white on water
    at = {}
    for part in OpenEXR.File(out).parts:
        for key, channel in part.channels.items():
            if "Position" in f"{part.name() or ''}.{key}":
                at[key[-1]] = channel.pixels.astype("f8")
    x, y, z = (at[k] for k in "XYZ") if "X" in at else np.moveaxis(channel.pixels.astype("f8"), -1, 0)
    on = np.abs(x) + np.abs(y) > 1
    bed, lies, thick = (np.zeros(x.shape) for _ in range(3))
    bed[on], lies[on] = shape(x[on], y[on])[:2]
    thick[on] = woods(x[on], y[on])[0]
    far = np.hypot(x, y)
    wet = on & (np.abs(z - lies) < 0.25 + far / 9000) & (bed < lies - 0.01)
    grows = on & ~wet & ((z > bed + 0.5 + far / 9000) | (thick > 0.4))
    cv2.imwrite(out[:-4] + "-mask.png", (np.where(wet, 1.0, np.minimum(gaussian_filter(np.where(grows, 0.45, 0.0), 0.7), 0.45)) * 255).astype("u1"))
    sys.exit(print("water", wet.mean().round(3), "plants", grows.mean().round(3)))

# ---- the ground
START = 540
y = np.concatenate([np.geomspace(START, 6500, int(1750 * fine)), np.geomspace(6505, 15000, int(1050 * fine)), np.geomspace(15060, 25500, int(170 * fine))])
Y, U = np.meshgrid(y, np.linspace(-1, 1, int(2600 * fine)) * WIDE, indexing="ij")
X = U * Y
Z, R, wet, bog = shape(X, Y)
thick, dark, age, turn = woods(X, Y)
far = np.hypot(X, Y)
d = np.maximum(-wet, 0)
flecks, small = rough(X, Y, 14, 65, 3, 0.75), rough(X, Y, 3.4, 68, 2)
# under the trees: needles that fell, moss, lingonberry; on the bog: sedge in every straw and orange, moss, dark pools
floor = np.clip(0.5 + 0.35 * flecks, 0, 1)[..., None]
under = (1 - floor) * MOSS + floor * (0.55 * gold(turn) + 0.45 * HEATH)
moor = rough(X, Y, 55, 71, 4, 0.7)
bogs = np.stack([np.exp(1.1 * moor), np.exp(0.2 + 0.9 * rough(X, Y, 40, 75, 4, 0.7)), np.exp(-0.6 + 1.1 * rough(X, Y, 70, 79, 3)), np.exp(-0.5 - 0.8 * moor)], -1) ** 1.6
bogs = (bogs / bogs.sum(-1, keepdims=True)) @ np.stack([STRAW, SEDGE, HEATH, MOSS])
rim = np.maximum(1 - thick, smooth(34, 10, d) * bog)[..., None]
c = under * 0.62 * (1 - rim) + bogs * rim
# far off the ground stands for the wood on it
canopy = np.clip(1 + 0.34 * rough(X, Y, 45, 83, 3, 0.7), 0.3, 1.9)[..., None]
wood = (gold(turn + 0.6) * 0.34 * (1 - 0.86 * dark[..., None]) + 0.80 * dark[..., None] * PINE * 0.8) * canopy
hides = (smooth(5200, 9000, far) * thick)[..., None]
c = c * (1 - hides) + wood * hides
c = c * np.clip(1 + 0.20 * flecks + 0.14 * small * smooth(3000, 900, far), 0.35, 1.8)[..., None]
# the margin: stones and sand where the shore is steep, black peat where it is soft, all of it dark where it is wet
stony = (smooth(9, 1.5, d + 1.6 * flecks) * (1 - bog) * smooth(-0.5, 0.9, rough(X, Y, 95, 105, 3, 0.7)))[..., None]
pebble = np.array((0.155, 0.142, 0.122), "f4") * np.clip(1 + 0.30 * small + 0.2 * flecks, 0.4, 1.8)[..., None]
c = c * (1 - stony) + pebble * stony
moist = (smooth(0.42, 0.06, Z - R) * (wet <= 0))[..., None]
c = c * (1 - 0.62 * moist)
c = np.where((wet > 0)[..., None], np.array((0.055, 0.045, 0.028), "f4"), c)
fields = [(k, c[..., i]) for i, k in enumerate(("red", "green", "blue"))] + [("grown", 1 - stony[..., 0])]
bump = thick * smooth(5600, 9500, far) * (4 + 1.1 * rough(X, Y, 40, 87, 2) * smooth(14000, 9000, far)) * smooth(0, 25, d)
ground = h.sheet("ground", np.stack([X, Y, Z + bump], -1), fields)
p = h.Paint("ground")
earth = p.node("ShaderNodeCombineColor", p.number("red"), p.number("green"), p.number("blue")).outputs[0]
earth = p.mix(1.0, earth, p.ramp(p.noise(1.6, 5, 0.8, 1), 0.32, 0.68, 0.45, 1.55), "MULTIPLY")
p.finish(earth, p.sum("ADD", p.sum("MULTIPLY", 0.35, p.noise(2.4, 4, 0.7, 3)), p.sum("MULTIPLY", p.number("grown"), p.sum("MULTIPLY", 1.2, p.noise(9, 5, 0.7, 5)))), 0.95, 0.75, 1.0)
ground.data.materials.append(p.m)
del U, c, under, bogs, moor, rim, canopy, wood, hides, floor, flecks, small, stony, pebble, moist, fields, bump, thick, dark, age, turn, d

# ---- the water: amber over the shelf, then green, then the deep blue of a cold clear lake
k = slice(None, None, 2)
deep = np.sqrt(np.clip((R - Z)[k, k] / 7.5, 0, 1))
keep = (R - Z)[k, k] > -0.8
sheet = h.sheet("lake", np.stack([X[k, k], Y[k, k], R[k, k]], -1), [("deep", deep)], keep)
q = h.Paint("lake")
steps = q.node("ShaderNodeValToRGB", q.number("deep"))
stops = [(0.0, (0.085, 0.060, 0.030)), (0.10, (0.070, 0.058, 0.028)), (0.24, (0.034, 0.052, 0.034)), (0.42, (0.013, 0.031, 0.032)), (0.75, (0.0055, 0.0150, 0.0215)), (1.0, (0.0045, 0.0115, 0.0185))]
ramp = steps.color_ramp
while len(ramp.elements) < len(stops):
    ramp.elements.new(0.5)
for e, (at, colour) in zip(ramp.elements, stops):
    e.position, e.color = at, (*colour, 1)
ripple = q.sum("ADD", q.sum("MULTIPLY", 0.16, q.noise((2.6, 4.4, 9), 4, 0.6, 7)), q.sum("MULTIPLY", 0.34, q.noise((11, 21, 9), 3, 0.5, 9)))
q.finish(steps.outputs[0], ripple, 0.12, 0.55, 1.0)
q.set(IOR=1.333, Specular_IOR_Level=0.5)
sheet.data.materials.append(q.m)
del X, Y, Z, R, wet, bog, far, deep, keep


# ---- what grows and lies there
base = float(land(np.array([0.0]), np.array([0.0]))[0])
base = max(base, LEVEL)


def strewn(start, end, apart):
    """Points by chance, not in rows: as many as would stand `apart` metres from each other."""
    n = int(WIDE * (end**2 - start**2) / apart**2)
    y = np.sqrt(rng.uniform(start**2, end**2, n))
    return rng.uniform(-WIDE, WIDE, n) * y, y


def planted(name, kinds, x, y, size, tones, wide=(0.85, 1.2), sink=0.02, lean=0.03, tall=16.0, high=None, turned=None):
    z, lies = shape(x, y)[:2]
    z = np.maximum(z, lies - 0.1) if high is None else high
    ok = np.ones(len(x), bool)
    for part in np.linspace(0.1, 0.97, 16):
        ok &= EYE + base + (z + tall - EYE - base) * part > land(x * part, y * part) - (part * np.hypot(x, y)) ** 2 / 14.9e6 - 3
    x, y, z, size, tones = x[ok], y[ok], z[ok], size[ok], tones[ok]
    if not len(x):
        return
    at = kit.scatter(name, kinds, np.stack([x, y, z - sink * size], -1), size, [1] * len(kinds), lean)
    grown = np.stack([size * rng.uniform(*wide, len(x)), size * rng.uniform(*wide, len(x)), size], -1)
    at.data.attributes["size"].data.foreach_set("vector", grown.astype("f4").ravel())
    if turned is not None:
        a = np.zeros((len(x), 3), "f4")
        a[:, 2] = turned[ok]
        at.data.attributes["turn"].data.foreach_set("vector", a.ravel())
    at.data.attributes.new("tone", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", tones.astype("f4").ravel())


def shades(n, spread, hue=0.05):
    return np.exp(rng.normal(0, spread, n))[:, None] * (1 + rng.normal(0, hue, (n, 3)))


if h.ONLY != "land":
    larch, pine, spruce, birch, snag = plants.larches(34), plants.pines(16), plants.kin.spruces(22), plants.birches(14), plants.snags(10)
    for name, start, end, apart, big in (("near", 560, 1700, 4.7, 1.0), ("middle", 1700, 3800, 5.6, 1.06), ("far", 3800, 9000, 8.8, 1.32), ("farthest", 9000, 14500, 16.0, 2.0), ("last", 14500, 22000, 24.0, 2.8)):
        x, y = strewn(start, end, apart)
        wet, bog = shape(x, y)[2:]
        ok = wet < -1.2
        x, y, wet, bog = x[ok], y[ok], wet[ok], bog[ok]
        thick, dark, age, turn = woods(x, y)
        edge = smooth(1.5 + 34 * bog, 5 + 62 * bog, -wet)  # a bog keeps the wood away from the water, a stony shore does not
        chance = rng.uniform(size=len(x))
        ok = chance < thick * (0.05 + 0.95 * edge)
        x, y, dark, age, turn, edge, thick = x[ok], y[ok], dark[ok], age[ok], turn[ok], edge[ok], thick[ok]
        n = len(x)
        tall = np.clip(np.exp(rng.normal(0, 0.27, n)) * (15.5 + 3.6 * age) * (0.62 + 0.38 * edge * thick), 3.5, 27) * (0.75 + 0.25 * big)
        young = rng.uniform(size=n) < 0.16
        tall = np.where(young, tall * rng.uniform(0.25, 0.6, n), tall)
        kind = rng.uniform(size=n)
        evergreen = kind < 0.09 + 0.72 * dark
        gone = ~evergreen & (kind > 0.988)
        isbirch = ~evergreen & ~gone & (kind > 0.93)
        gold_ = ~evergreen & ~gone & ~isbirch
        ispine = evergreen & (rng.uniform(size=n) < 0.55)
        stray = turn + rng.normal(0, 0.62, n)
        wider = (0.85 * big, 1.2 * big)
        planted("larches " + name, larch, x[gold_], y[gold_], tall[gold_], gold(stray[gold_]) * shades(gold_.sum(), 0.20), wider)
        planted("birches " + name, birch, x[isbirch], y[isbirch], tall[isbirch] * 0.72, gold(stray[isbirch] + 0.5) * 1.05 * shades(isbirch.sum(), 0.18), wider)
        planted("pines " + name, pine, x[ispine], y[ispine], tall[ispine] * 1.02, PINE * shades(ispine.sum(), 0.24, 0.08), wider)
        e = evergreen & ~ispine
        planted("spruces " + name, spruce, x[e], y[e], tall[e] * 1.10, SPRUCE * shades(e.sum(), 0.24, 0.08), (1.05 * big, 1.6 * big))
        planted("dead " + name, snag, x[gone], y[gone], tall[gone] * 0.95, np.full((gone.sum(), 3), 0.3), wider)
    # the margin: sedge in the shallows and on the bog, boulders, trunks that fell into the lake
    sedge, stone, trunk = plants.sedge(10), plants.boulders(16), plants.fallen(12)
    x, y = strewn(560, 3000, 2.3)
    wet, bog = shape(x, y)[2:]
    keep = (wet > -45) & (wet < 9)
    x, y, wet, bog = x[keep], y[keep], wet[keep], bog[keep]
    reed = rough(x, y, 26, 91, 3, 0.7)
    chance = np.where(wet > 0, bog * smooth(9, 1, wet) * smooth(0.0, 0.9, reed) * 0.9, bog * smooth(-45, -12, wet) * (0.55 + 0.3 * reed))
    ok = rng.uniform(size=len(x)) < chance
    x, y, wet = x[ok], y[ok], wet[ok]
    mix = np.clip(0.5 + 0.35 * rough(x, y, 35, 95, 3) + rng.normal(0, 0.2, len(x)), 0, 1)[:, None]
    planted("sedge", sedge, x, y, rng.uniform(0.7, 1.5, len(x)), (STRAW * mix + SEDGE * (1 - mix)) * 1.15 * shades(len(x), 0.20), (1.2, 2.4), 0.02, 0.05, 2)
    # dwarf birch and willow, knee high, over the open bogs and along the wood's edge
    x, y = strewn(560, 3000, 2.4)
    wet = shape(x, y)[2]
    thick = woods(x, y)[0]
    ok = (wet < -3) & (rng.uniform(size=len(x)) < smooth(0.75, 0.2, thick) * smooth(-0.5, 0.9, rough(x, y, 19, 109, 3, 0.75) + 0.4 * rough(x, y, 80, 112, 2)))
    x, y = x[ok], y[ok]
    which = rng.uniform(size=len(x))[:, None] + 0.18 * rough(x, y, 50, 115, 2)[:, None]
    tones = np.where(which < 0.35, RUST, np.where(which < 0.6, SEDGE, np.where(which < 0.8, GOLD * 0.7, GREENISH * 0.6)))
    planted("dwarf birch", plants.kin.shrubs("dwarf", 12, 260, 0.20), x, y, np.clip(rng.lognormal(math.log(0.85), 0.42, len(x)), 0.3, 2.6), tones * shades(len(x), 0.22), (0.9, 1.7), 0.08, 0.05, 2)
    x, y = strewn(560, 4200, 2.6)
    wet, bog = shape(x, y)[2:]
    group = rough(x, y, 42, 99, 3, 0.7)
    ok = (rng.uniform(size=len(x)) < smooth(0.0, 1.3, group) * (1 - 0.85 * bog) * smooth(-7, -1, wet) * smooth(15, 2, wet) * 0.9)
    x, y = x[ok], y[ok]
    z, lies = shape(x, y)[:2]
    size = np.clip(rng.lognormal(math.log(0.75), 0.55, len(x)), 0.25, 3.6)
    planted("boulders", stone, x, y, size, np.array((0.20, 0.188, 0.165)) * shades(len(x), 0.28, 0.04), (0.8, 1.3), 0.0, 0.25, 2, np.maximum(z, lies - 0.55 * size))
    x, y = strewn(560, 3600, 7.0)
    wet, bog = shape(x, y)[2:]
    ok = (wet > -7) & (wet < 1.5) & (rng.uniform(size=len(x)) < 0.34 * (1 - 0.6 * bog))
    x, y = x[ok], y[ok]
    slope_x, slope_y = (shape(x + 4, y)[2] - shape(x - 4, y)[2], shape(x, y + 4)[2] - shape(x, y - 4)[2])
    out_ = np.arctan2(slope_y, slope_x) + rng.normal(0, 0.55, len(x))
    planted("fallen", trunk, x, y, rng.uniform(6, 17, len(x)), np.full((len(x), 3), 0.3), (0.9, 1.1), 0.0, 0.0, 2, shape(x, y)[1] + 0.05, out_)

SKY = os.environ.get("SKY")
SKIES = {"day": "kloofendal_48d_partly_cloudy_puresky", "night": "industrial_sunset_puresky"}
if light == "night":
    turn_, high_, power_ = map(float, os.environ.get("LOW", "-48 8 6.0").split())
    m.photographed(SKY or SKIES[light], turn_, high_, power_, (1, 0.62, 0.34), float(os.environ.get("AIR", 0.7)), angle=2.0, face=float(os.environ.get("AT", 0.44)))
else:  # a little before noon: the sun in the south, at the left
    turn_, high_ = (75, 36) if FACE == 250 else (125, 33)
    m.photographed(SKY or SKIES[light], turn_, high_, 6.0, (1, 0.93, 0.82), float(os.environ.get("AIR", 1.0)), angle=0.55)


def calm_mirror(asset):
    """The lake is drawn with a sky without clouds in it: scene.ts lays them back where they stand by then (places/mirror.py)."""
    kept = f"{kit.ASSETS}/{asset}/{asset}-still-small.exr"
    a = np.array(next(iter(OpenEXR.File(kept).parts[0].channels.values())).pixels[..., :3], "f4")
    dot = a.shape[1] / 360
    top = np.log(np.maximum(a[: len(a) // 2], 1e-4))
    round_ = np.concatenate([top[:, -400:], top, top[:, :400]], 1)
    # waves turn their near sides up to us: from afar the lake shows the sky some way above the one it would mirror if it were flat
    lifts = int((10 if light == "day" else 3) * dot)
    round_ = round_[np.clip(np.arange(len(round_)) - lifts, 0, None)]
    a[: len(a) // 2] = np.exp(cv2.GaussianBlur(round_, (0, 0), 26 * dot, sigmaY=9 * dot, borderType=cv2.BORDER_REPLICATE))[:, 400:-400]
    if light == "day":
        a += (a.mean(-1, keepdims=True) - a) * 0.28  # a lake is never as blue as the sky it shows
    file = kept[:-4] + "-calm.exr"
    OpenEXR.File({"type": OpenEXR.scanlineimage}, {"RGB": np.ascontiguousarray(a, "f2")}).write(file)
    tree = bpy.context.scene.world.node_tree
    into = tree.nodes["Background"].inputs[0]
    photo = next(n for n in tree.nodes if n.type == "TEX_ENVIRONMENT")
    calm = tree.nodes.new("ShaderNodeTexEnvironment")
    calm.image = bpy.data.images.load(file)
    calm.image.colorspace_settings.name = "Linear Rec.709"
    mixed, path = tree.nodes.new("ShaderNodeMix"), tree.nodes.new("ShaderNodeLightPath")
    mixed.data_type = "RGBA"
    drawn = into.links[0].from_socket
    tree.links.new(photo.inputs[0].links[0].from_socket, calm.inputs[0])
    tree.links.new(path.outputs["Is Glossy Ray"], mixed.inputs[0])
    tree.links.new(drawn, mixed.inputs[6])
    tree.links.new(calm.outputs[0], mixed.inputs[7])
    tree.links.new(mixed.outputs[2], into)


calm_mirror(SKY or SKIES[light])
m.shoot(out, width, height, samples, EYE + base, PITCH, HALF)
