"""Tea on the hills round Munnar, Kerala, on a February morning, seen from a rise: the shape of the hills, their woods and
their bare places are the true ones. Every tea bush stands in a row, and every row runs level round its hill, one beside
the other, as they were planted; paths, a red road, shade trees, and the long low houses of the pickers between them.
The dark picture is the hour of sunrise, which comes up on this side.

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/tea-hills/CREDITS.md> clay_roof_tiles
    python scripts/dev/places/assets.py 2k red_laterite_soil_stones leafy_grass withered_grass
    python scripts/dev/places/assets.py 16k table_mountain_1_puresky industrial_sunset_02_puresky
    python scripts/dev/tea-hills-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib
import math
import os
import sys

import bpy  # noqa: F401
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import find_contours

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
tea = importlib.import_module("meadows-tea")
polder = importlib.import_module("meadows-polder")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 45.0, -6.5, 25.0
kit.start()
land = m.Truth(10.08142, 77.03791, 127.0, ["43/P/GM/2018/2/S2B_43PGM_20180223_0_L2A"], 6000, soft=1.1).unlit(135.0, 62.0)
blot, small = m.soft(9, 6), m.soft(5, 7)
NEAR, FAR = 70, 2700  # metres between which bushes stand one by one
WIDE = math.tan(math.radians(HALF)) * 1.12


def hill(x, y):
    """The true hill, with the folds of a few strides that a satellite smooths away."""
    fold = np.exp(-np.hypot(x, y) / 1800)
    return land(x, y) + fold * (m.over(blot, x, y, 2600) * 1.3 + m.over(small, x, y, 1300) * 0.14)


BASE = float(hill(np.array([0.0]), np.array([0.0]))[0])


def ground(x, y):
    return hill(x, y) - BASE


def lie(x, y, q=5.0):
    """How steep the hill is there: metres up for each metre."""
    return np.hypot(ground(x + q, y) - ground(x - q, y), ground(x, y + q) - ground(x, y - q)) / 2 / q


# ---- the plots: each block of tea has its own rows; between them go the pickers' paths
PLOT = 74.0
i, j = np.meshgrid(np.arange(-23, 24), np.arange(-2, 40), indexing="ij")
seeds = np.stack([i.ravel(), j.ravel()], -1) * PLOT + rng.uniform(-0.42, 0.42, (i.size, 2)) * PLOT
tree = cKDTree(seeds)
bent, waved = m.soft(24, 21), m.soft(7, 22)
yields = rng.uniform(size=len(seeds))  # how long ago each plot was plucked: 0 today, 1 due tomorrow


def plot(x, y):
    """Which plot a spot lies in, and metres to its edge."""
    p = np.stack([x + m.over(bent, x, y, 220) * 6 + m.over(waved, x, y, 160) * 1.5, y + m.over(bent, x + 80, y, 220) * 6 + m.over(waved, x + 50, y, 160) * 1.5], -1)
    d, k = tree.query(p, 2, workers=-1)
    a, b = seeds[k[:, 0]], seeds[k[:, 1]]
    return k[:, 0], (d[:, 1] ** 2 - d[:, 0] ** 2) / 2 / np.maximum(np.hypot(*(a - b).T), 1e-6)


ROADS = (-34.0, -96.0, -150.0)  # how far below the camera's foot each red road starts out; it keeps its height, more or less


def road(x, y):
    """Metres to the middle of the nearest red road."""
    h, s = ground(x, y) + m.over(bent, x + 300, y, 1500) * 5, np.maximum(lie(x, y, 9.0), 0.24)
    return np.min([np.abs(h - level) / s for level in ROADS], 0)


def wooded(x, y):
    """Woods where they truly stand, but none so near that a crown would fill the view; and scrub in the wet hollows."""
    leaf, shade = land.leafy(x, y), land.colour(x, y).mean(-1)
    true = np.clip((leaf - 0.58) / 0.08, 0, 1) * np.clip((DARK - shade) / 0.006, 0, 1) * (np.hypot(x, y) > 420)
    wet = np.clip((m.hollow(land, x, y, 45) - 3.2 + m.over(small, x, y, 500) * 0.8) / 0.8, 0, 1) * (np.hypot(x, y) > 200)
    return np.maximum(true, wet)


def planted(x, y):
    """Above 0.5: tea."""
    return np.clip((land.leafy(x, y) - 0.20) / 0.06, 0, 1) * (1 - np.clip(wooded(x, y) * 1.6 - 0.3, 0, 1)) * (lie(x, y) < 1.0)


a, b = m.places(60, 2500, 25, HALF, 5)
DARK = float(np.percentile(land.colour(a, b).mean(-1), 20))
print("green", np.percentile(land.leafy(a, b), (5, 25, 50, 75, 95)).round(2), "dark", round(DARK, 4), "deep", np.percentile(ground(a, b), (0, 10, 50, 90, 100)).round(), flush=True)

ROW, STEP, CELL = 1.62, 1.10, 0.5


def rows():
    """Where the bushes stand. A planter lays one line level round the hill and sets every other row beside it, a stride and a
    half off: so rows never crowd or part, whatever the slope does. Every dozen or so there is a path to walk in."""
    found = []
    reach = PLOT * 0.95
    q = np.arange(-reach, reach, CELL)
    gx, gy = np.meshgrid(q, q)
    for k in np.flatnonzero((seeds[:, 1] > NEAR - PLOT) & (seeds[:, 1] < FAR + PLOT) & (np.abs(seeds[:, 0]) < seeds[:, 1] * WIDE + PLOT)):
        x, y = seeds[k, 0] + gx, seeds[k, 1] + gy
        h = gaussian_filter(ground(x[::4, ::4], y[::4, ::4]), 1.5)
        h = np.kron(h, np.ones((4, 4)))[: len(q), : len(q)]
        above = gaussian_filter(h, 4) > h[len(q) // 2, len(q) // 2]
        if above.all() or not above.any():
            continue
        off = gaussian_filter((distance_transform_edt(above) - distance_transform_edt(~above)) * CELL, 3)
        at, n, path = off.min() + rng.uniform(1, 3), 0, int(rng.integers(8, 15))
        while at < off.max():
            for line in find_contours(off, at):
                line = line * CELL - reach
                s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line, axis=0).T))])
                if s[-1] < 3:
                    continue
                t = np.arange(rng.uniform(0, STEP), s[-1], STEP)
                t = t + rng.normal(0, 0.13, len(t))
                found.append(np.stack([seeds[k, 0] + np.interp(t, s, line[:, 1]), seeds[k, 1] + np.interp(t, s, line[:, 0]), np.full(len(t), k, "f8")], -1))
            n += 1
            at += ROW * rng.normal(1, 0.035) + (0.75 if n % path == 0 else 0)
    x, y, k = np.concatenate(found).T
    ok = (y > NEAR) & (y < FAR) & (np.abs(x) < y * WIDE + 4)
    x, y, k = x[ok], y[ok], k[ok].astype(int)
    which, edge = plot(x, y)
    ok = (which == k) & (edge > 0.75 + 0.7 * (k % 4 == 0)) & (road(x, y) > 3.0)
    x, y, k = x[ok], y[ok], k[ok]
    ok = rng.uniform(size=len(x)) < np.clip(planted(x, y) * 1.4, 0, 0.985)
    return x[ok] + rng.normal(0, 0.06, ok.sum()), y[ok] + rng.normal(0, 0.06, ok.sum()), k[ok]


ahead, across = np.meshgrid(np.concatenate([np.geomspace(NEAR - 10, 2800, 1600), np.geomspace(2810, 5900, 300)]), np.linspace(-1, 1, 1500), indexing="ij")
side = across * (ahead * 0.52 + 3)
s, a = side.ravel(), ahead.ravel()
edge = plot(s, a)[1].reshape(side.shape)
wood = wooded(side, ahead)
turf = m.sheet("land", side, ahead, ground(side, ahead), [("path", np.clip(1.6 - edge, 0, 1)), ("tea", planted(side, ahead)), ("road", np.clip((1.9 + 0.5 * m.over(small, side, ahead, 400) - road(side, ahead)) / 0.8, 0, 1) * (1 - wood)), ("wood", wood), ("far", np.clip((ahead - FAR * 0.9) / (FAR * 0.1), 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 300) + 0.16 * m.over(small, side, ahead, 70), 0, 1))])
p = m.Paint("land")
earth = p.mix(p.ramp(p.relief("withered_grass", 3.1, 0.7), (0.40, 0.15), (0.62, 0.9)), p.tone(p.scan("red_laterite_soil_stones", "diff", 2.3), 0.512, 0.60, 0.62), p.tone(p.scan("withered_grass", "diff", 2.6), 0.495, 0.75, 0.42))
grass = p.mix(p.number("blot"), p.tone(p.scan("leafy_grass", "diff", 4), 0.515, 1.0, 0.9), p.tone(p.scan("leafy_grass", "diff", 7, 0.8), 0.50, 0.95, 0.62))
grass = p.mix(1.0, grass, (0.50, 0.80, 0.42, 1), "MULTIPLY")  # the scans are of a dry summer
wild = p.mix(p.ramp(p.sum("ADD", p.relief("leafy_grass", 5, 0.4), p.sum("MULTIPLY", p.number("blot"), 0.5)), (0.18, 0.0), (0.55, 1.0)), p.mix(0.6, p.tone(earth, 0.51, 0.55, 0.55), grass), grass)
under = p.mix(p.ramp(p.number("path"), (0.2, 0.0), (0.8, 1.0)), p.mix(1.0, earth, (0.40, 0.38, 0.34, 1), "MULTIPLY"), p.mix(p.ramp(p.number("blot"), (0.45, 0.25), (0.75, 0.9)), p.mix(1.0, earth, (0.55, 0.46, 0.40, 1), "MULTIPLY"), wild))
near = p.mix(p.ramp(p.number("tea"), (0.3, 0.0), (0.7, 1.0)), wild, under)
near = p.mix(p.number("wood"), near, p.mix(1.0, grass, (0.45, 0.5, 0.4, 1), "MULTIPLY"))
near = p.mix(p.number("road"), near, p.tone(p.scan("red_laterite_soil_stones", "diff", 3.7), 0.512, 0.60, 0.78))
true = p.mix(0.45, p.tone(p.seen(land), 0.503, 0.95, 1.0), (0.050, 0.082, 0.024, 1))
true = p.mix(1.0, true, p.ramp(p.node("ShaderNodeTexNoise", p.node("ShaderNodeNewGeometry").outputs["Position"], None, 0.45, 6.0).outputs[0], (0.36, 0.30), (0.62, 1.35)), "MULTIPLY")  # bushes, too far to stand one by one
p.put(p.mix(p.number("far"), near, true), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.15
bump = p.node("ShaderNodeBump", 0.7)
bump.inputs["Distance"].default_value = 0.05
p.put(p.sum("ADD", p.relief("red_laterite_soil_stones", 2.3), p.relief("withered_grass", 3.1, 0.7)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the tea
paint = tea.colours(m)
x, y, k = rows()
ok = m.seen(x, y, ground, EYE, 1.0, 0.5)
x, y, k = x[ok], y[ok], k[ok]
for close, start, end in ((1, NEAR, 330), (2, 330, FAR)):
    ok = (y > start) & (y <= end)
    print("tea", start, ok.sum(), flush=True)
    u, v, w = x[ok], y[ok], k[ok]
    size = np.clip(1.03 + 0.07 * m.over(small, u, v, 60) + rng.normal(0, 0.09, len(u)) + 0.08 * (yields[w] - 0.5), 0.6, 1.25)
    at = m.spread(f"tea {start}", tea.bushes(m, close, paint, 9), u, v, ground, size, None, 0.05, 0.75, 0.04, 0.4)
    due = np.clip(yields[w] + 0.10 * m.over(small, u, v, 130) + rng.normal(0, 0.10, len(u)), 0, 1)
    at.data.attributes.new("due", "FLOAT", "POINT").data.foreach_set("value", due.astype("f4"))

# ---- where the pickers live: long low houses on the gentlest ground that one sees well, along the hill
x, y = m.places(430, 1150, 12, HALF * 0.86, 0)
ok = m.seen(x, y, ground, EYE, 3, 0.0)
x, y = x[ok], y[ok]
flat = lie(x, y, 25.0) + 0.6 * (road(x, y) < 5) + 0.25 * np.clip(wooded(x, y), 0, 1) + 0.15 * (np.abs(x / y) < 0.10)
homes = []
for k in np.argsort(flat):
    if len(homes) == 5:
        break
    if all(math.hypot(x[k] - u, y[k] - v) > 170 for u, v in homes):
        homes.append((x[k], y[k]))
print("homes", [(round(u), round(v)) for u, v in homes], flush=True)


def clear(x, y):
    """Not among the houses, nor right before them as one sees them from here."""
    ok = np.ones(len(x), bool)
    for u, v in homes:
        d = math.hypot(u, v)
        along, off = (x * u + y * v) / d - d, (x * v - y * u) / d
        ok &= ~((along > -75) & (along < 45) & (np.abs(off) < 42))
    return ok


# ---- grass and weeds on what is not planted
fresh = dict(hue=0.50, sat=0.95, value=1.25, through=0.45, straw=(0.36, 0.30, 0.13))
blade, tuft = m.leaves("grass_medium_01", dry=0.10, **fresh), m.leaves("grass_medium_02", dry=0.25, **fresh)
weeds = lambda: [(m.plants("grass_medium_01", r"01_(large|mid|tall)_._LOD2"), blade, 40, 0.5, 1.6, 0.9), (m.plants("grass_medium_02", r"02_[bcd]$"), tuft, 8, 0.4, 1.0, 0.9)]  # noqa: E731
m.carpet("weeds", [(NEAR, 420, 1.3, 3, weeds), (420, 900, 2.2, 3, lambda: [(m.plants("grass_medium_01", r"01_(large|mid)_._LOD2"), blade, 9, 0.8, 2.2, 0.9)])], ground, EYE, HALF, lambda x, y: (road(x, y) > 2.6) & ((plot(x, y)[1] < 0.9) | (planted(x, y) < 0.4)) & (rng.uniform(size=len(x)) < 0.65 + 0.35 * m.over(small, x, y, 23)), vary=0.5)

# ---- trees: silver oaks and round crowns over the tea, here a line along a path, there one alone; scrub and trees in the
# hollows, and the woods where they truly stand
bark = m.Paint("bark")
bark.body.inputs["Base Color"].default_value, bark.body.inputs["Roughness"].default_value = (0.095, 0.082, 0.068, 1), 0.95
greens = [polder.foliage(m, f"leaf {n}", c) for n, c in enumerate(((0.060, 0.105, 0.026), (0.045, 0.080, 0.024), (0.095, 0.130, 0.032), (0.038, 0.066, 0.026)))]
crowns = [polder.tree(m, f"crown {n}", np.random.default_rng(900 + n), "broad" if n % 3 else "ash", 0.8 + 0.12 * (n % 6), bark.m, greens[n % 4]) for n in range(16)]
bushes = [polder.tree(m, f"bush {n}", np.random.default_rng(950 + n), "scrub", 1.0 + 0.2 * (n % 3), bark.m, greens[n % 4]) for n in range(8)]
oaks = tea.oaks(m, 12)


def stand(name, kinds, x, y, tall, lean=0.05):
    """Trees at these spots, as tall as said, each a little wider or narrower than the next."""
    ok = m.seen(x, y, ground, EYE, 10, 1) & (road(x, y) > 4) & (clear(x, y) | (rng.uniform(size=len(x)) < 0.12))
    x, y, tall = x[ok], y[ok], np.broadcast_to(tall, len(ok))[ok]
    print(name, len(x), flush=True)
    if len(x):
        at = m.spread(name, kinds, x, y, ground, tall, None, 0.0, 0.0, lean)
        size = np.empty(len(x) * 3, "f4")
        at.data.attributes["size"].data.foreach_get("vector", size)
        size = size.reshape(-1, 3) * np.concatenate([rng.uniform(0.75, 1.35, (len(x), 1)).repeat(2, 1), np.ones((len(x), 1))], 1)
        at.data.attributes["size"].data.foreach_set("vector", size.astype("f4").ravel())


x, y = m.places(130, 3000, 7, HALF, 10)
edge = plot(x, y)[1]
gather = m.over(small, x + 90, y, 520)
chance = np.where(edge < 3.5, np.clip(0.15 * gather, 0.025, 0.32), np.clip(0.040 * gather - 0.015, 0.004, 0.09))
ok = (rng.uniform(size=len(x)) < chance) & (planted(x, y) > 0.3)
x, y, which = x[ok], y[ok], rng.uniform(size=ok.sum()) + 0.3 * m.over(blot, x[ok], y[ok], 700) + (np.hypot(x[ok], y[ok]) < 420)  # near by, a lopped oak is a bare pole
stand("oaks", oaks, x[which < 0.45], y[which < 0.45], rng.uniform(0.6, 1.15, (which < 0.45).sum()))
stand("crowns", crowns, x[which >= 0.45], y[which >= 0.45], np.clip(rng.lognormal(math.log(9), 0.35, (which >= 0.45).sum()), 3.5, 19))
x, y = m.places(160, 2600, 4.5, HALF, 10)
ok = rng.uniform(size=len(x)) < wooded(x, y) * 0.55 + 0.010 * (plot(x, y)[1] < 2) + 0.10 * (planted(x, y) < 0.3)
stand("scrub", bushes, x[ok], y[ok], np.clip(rng.lognormal(math.log(2.6), 0.4, ok.sum()), 1, 7))
x, y = m.places(200, 5700, 9, HALF, 20)
ok = rng.uniform(size=len(x)) < np.clip(wooded(x, y) * (0.55 + 0.3 * m.over(small, x, y, 300)), 0, 0.92)
stand("woods", crowns, x[ok][:90000], y[ok][:90000], np.clip(rng.lognormal(math.log(11), 0.33, ok.sum()), 4, 24)[:90000])

# ---- the houses
built = []
for n, (u0, v0) in enumerate(homes):
    for k in range((9, 7, 5, 6, 3)[n]):
        r = np.random.default_rng(70 + 10 * n + k)
        row, col = divmod(k, 3)
        u, v = np.array([u0]), np.array([v0])
        for _ in range(int(abs(col - 1)) * 6 + 1):  # walk along the hill, keeping the height
            g = np.array([ground(u + 8, v) - ground(u - 8, v), ground(u, v + 8) - ground(u, v - 8)])[:, 0]
            g /= max(np.hypot(*g), 1e-6)
            if col != 1:
                u, v = u - g[1] * 5 * np.sign(col - 1), v + g[0] * 5 * np.sign(col - 1)
        u, v = u + g[0] * (row * 17 + r.normal(0, 2)), v + g[1] * (row * 17 + r.normal(0, 2))
        if any(math.hypot(u[0] - a, v[0] - b) < 16.5 for a, b in built):
            continue
        built.append((u[0], v[0]))
        polder.house(m, ground, light, float(u[0]), float(v[0]), math.atan2(g[0], -g[1]) + r.normal(0, 0.06), r.uniform(15, 27), r.uniform(6, 7.5), 2.7, r.uniform(1.5, 2.2), skin=("plaster", "blue", "plaster", "white")[int(r.integers(4))], cover=("old", "old", "rust", "sheet", "slate")[int(r.integers(5))], lit=0.75, seed=k, plain=True)

if light == "night":  # people are up already, and the lamps are the brightest things in the valley
    lamp = m.Paint("", bpy.data.materials["glass lit"])
    lit = lamp.body.inputs["Emission Strength"]
    lamp.put(lamp.sum("MULTIPLY", lit.links[0].from_socket, 2.4), lit)
if light == "night":  # the hour of sunrise, east-south-east: rose bands where the sun will come, left, everything else blue
    m.photographed("industrial_sunset_02_puresky", 33, 9, 1.5, (1, 0.60, 0.40), 0.62, shown=0.5, angle=24)
else:  # early afternoon, the clouds have just parted: the sun from the right
    m.photographed("table_mountain_1_puresky", -76, 42, 8.0, (1, 0.94, 0.82), 4.2, face=0.42, shown=0.8, angle=0.8)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
