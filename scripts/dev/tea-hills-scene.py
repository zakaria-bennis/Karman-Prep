"""Tea on the hills round Munnar, Kerala, on a damp February morning: the shape of the hills, their woods and their bare
places are the true ones; every tea bush stands in a row that follows the hill, as they were planted.

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/tea-hills/CREDITS.md>
    python scripts/dev/places/assets.py 2k red_laterite_soil_stones leafy_grass withered_grass
    python scripts/dev/places/assets.py 16k kloofendal_overcast_puresky qwantani_moon_noon_puresky
    python scripts/dev/tea-hills-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import math
import os
import sys

import bpy  # noqa: F401
import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
tea = importlib.import_module("meadows-tea")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 20.0, -8.0, 25.0  # high enough that no bush is taller than a twentieth of the picture
kit.start()
land = m.Truth(10.083, 77.045, 300.0, ["43/P/GM/2018/2/S2B_43PGM_20180223_0_L2A"], 6000, soft=1.4).unlit(135.0, 62.0)
blot, small, tiny = m.soft(9, 6), m.soft(5, 7), m.soft(3, 8)
FAR = 1500  # metres to which bushes stand one by one


def hill(x, y):
    """The true hill, with the folds of a few strides that a satellite smooths away."""
    near = np.exp(-np.hypot(x, y) / 1800)
    return land(x, y) + near * (m.over(blot, x, y, 900) * 1.6 + m.over(small, x, y, 420) * 0.35)


BASE = float(hill(np.array([0.0]), np.array([0.0]))[0])

# ---- the plots: each block of tea has its own rows, along the hill where it lies; between them go the pickers' paths
PLOT = 46.0
i, j = np.meshgrid(np.arange(-26, 27), np.arange(-3, 40), indexing="ij")
seeds = np.stack([i.ravel(), j.ravel()], -1) * PLOT + rng.uniform(-0.40, 0.40, (i.size, 2)) * PLOT
tree = cKDTree(seeds)
q = 6.0
slope = np.stack([hill(seeds[:, 0] + q, seeds[:, 1]) - hill(seeds[:, 0] - q, seeds[:, 1]), hill(seeds[:, 0], seeds[:, 1] + q) - hill(seeds[:, 0], seeds[:, 1] - q)], -1) / 2 / q
steep = np.hypot(*slope.T)
way = slope / np.maximum(steep, 1e-6)[:, None]  # uphill
bent = m.soft(24, 21)


def plot(x, y):
    """Which plot a spot lies in, and metres to its edge."""
    p = np.stack([x + m.over(bent, x, y, 160) * 2.6, y + m.over(bent, x + 80, y, 160) * 2.6], -1)
    d, k = tree.query(p, 2, workers=-1)
    a, b = seeds[k[:, 0]], seeds[k[:, 1]]
    return k[:, 0], (d[:, 1] ** 2 - d[:, 0] ** 2) / 2 / np.maximum(np.hypot(*(a - b).T), 1e-6)


def planted(x, y):
    """Above 0.5: tea. Woods, bare ground and the odd gap have none."""
    leaf, shade = land.leafy(x, y), land.colour(x, y).mean(-1)
    return np.clip((leaf - 0.40) / 0.08, 0, 1) * (1 - wooded(x, y)) + 0 * shade


def wooded(x, y):
    leaf, shade = land.leafy(x, y), land.colour(x, y).mean(-1)
    return np.clip((leaf - 0.60) / 0.08, 0, 1) * np.clip((DARK - shade) / 0.006, 0, 1) * (np.hypot(x, y) > 160)


a, b = m.places(60, 2500, 25, HALF, 5)
DARK = float(np.percentile(land.colour(a, b).mean(-1), 22))
print("green", np.percentile(land.leafy(a, b), (5, 25, 50, 75, 95)).round(2), "dark", round(DARK, 4), flush=True)


def ground(x, y):
    return hill(x, y) - BASE


ROW, STEP = 1.34, 1.20


def rows(near, far):
    """Where the bushes stand: along each plot's own rows, pushed uphill or down until every row keeps its height."""
    wide = math.tan(math.radians(HALF)) * 1.12
    centre = np.hypot(seeds[:, 0], seeds[:, 1])
    found = []
    for k in np.flatnonzero((seeds[:, 1] > near - PLOT) & (seeds[:, 1] < far + PLOT) & (np.abs(seeds[:, 0]) < seeds[:, 1] * wide + PLOT * 1.6) & (centre > -1)):
        n = int(PLOT * 0.95 / STEP)
        u, v = np.meshgrid(np.arange(-n, n + 1) * STEP, np.arange(-n, n + 1) * ROW)
        u = u + (np.arange(len(u))[:, None] * 0.37 % 1) * STEP
        w = way[k]
        found.append(np.stack([seeds[k, 0] - w[1] * u + w[0] * v, seeds[k, 1] + w[0] * u + w[1] * v, np.full(u.shape, k, "f8"), v], -1).reshape(-1, 4))
    p = np.concatenate(found)
    keep = (p[:, 1] > near) & (p[:, 1] <= far) & (np.abs(p[:, 0]) < p[:, 1] * wide + 4)
    x, y, k, v = p[keep].T
    k = k.astype(int)
    h0 = hill(seeds[k, 0], seeds[k, 1])
    for _ in range(3):
        off = (hill(x, y) - h0) / np.maximum(steep[k], 0.12) - v
        push = np.clip(off * np.clip((steep[k] - 0.04) / 0.10, 0, 1), -4, 4) * 0.8
        x, y = x - way[k, 0] * push, y - way[k, 1] * push
    x, y = x + rng.normal(0, 0.07, len(x)), y + rng.normal(0, 0.07, len(x))
    # where the hill spreads the rows apart, someone has planted the gap
    more = m.places(near, far, 0.8, HALF, 4)
    here = np.stack([x, y], -1)
    gap = cKDTree(here).query(np.stack(more, -1), workers=-1)[0] > 1.10
    extra = np.stack(more, -1)[gap]
    pairs = cKDTree(extra).query_pairs(1.05, output_type="ndarray")
    drop = np.zeros(len(extra), bool)
    drop[pairs[:, 1]] = True
    extra = extra[~drop]
    x, y, k = np.concatenate([x, extra[:, 0]]), np.concatenate([y, extra[:, 1]]), np.concatenate([k, plot(*extra.T)[0]])
    which, edge = plot(x, y)
    ok = (which == k) & (edge > 0.95 + 0.45 * (k % 5 == 0)) & (rng.uniform(size=len(x)) < np.clip(planted(x, y) * 1.4, 0, 0.99))
    return x[ok], y[ok]


ahead, across = np.meshgrid(np.concatenate([np.geomspace(3, 1500, 1500), np.geomspace(1503, 5800, 420)]), np.linspace(-1, 1, 1300), indexing="ij")
side = across * (ahead * 0.52 + 3)
s, a = side.ravel(), ahead.ravel()
edge = plot(s, a)[1].reshape(side.shape)
turf = m.sheet("land", side, ahead, ground(side, ahead), [("path", np.clip(1.4 - edge, 0, 1)), ("tea", planted(side, ahead)), ("far", np.clip((ahead - FAR * 0.8) / (FAR * 0.2), 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 300) + 0.16 * m.over(small, side, ahead, 70), 0, 1))])
p = m.Paint("land")
earth = p.mix(p.ramp(p.relief("withered_grass", 3.1, 0.7), (0.40, 0.15), (0.62, 0.9)), p.tone(p.scan("red_laterite_soil_stones", "diff", 2.3), 0.512, 0.60, 0.62), p.tone(p.scan("withered_grass", "diff", 2.6), 0.495, 0.75, 0.42))
grass = p.mix(p.number("blot"), p.tone(p.scan("leafy_grass", "diff", 4), 0.51, 0.85, 0.8), p.tone(p.scan("withered_grass", "diff", 5), 0.5, 0.8, 0.7))
wild = p.mix(p.ramp(p.sum("ADD", p.relief("leafy_grass", 5, 0.4), p.sum("MULTIPLY", p.number("blot"), 0.5)), (0.55, 0.0), (0.95, 1.0)), earth, grass)
under = p.mix(p.ramp(p.number("path"), (0.2, 0.0), (0.8, 1.0)), p.mix(1.0, earth, (0.45, 0.42, 0.40, 1), "MULTIPLY"), wild)
near = p.mix(p.ramp(p.number("tea"), (0.3, 0.0), (0.7, 1.0)), wild, under)
true = p.mix(0.35, p.tone(p.seen(land), 0.503, 0.95, 0.9), (0.045, 0.075, 0.024, 1))
p.put(p.mix(p.number("far"), near, true), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.15
bump = p.node("ShaderNodeBump", 0.7)
bump.inputs["Distance"].default_value = 0.05
p.put(p.sum("ADD", p.relief("red_laterite_soil_stones", 2.3), p.relief("withered_grass", 3.1, 0.7)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the tea
paint = tea.colours(m)
for close, near, far in ((0, 3, 34), (1, 34, 150), (2, 150, FAR)):
    x, y = rows(near, far)
    ok = m.seen(x, y, ground, EYE, 0.9, 0.4)
    x, y = x[ok], y[ok]
    print("tea", near, len(x), flush=True)
    size = np.clip(1 + 0.10 * m.over(small, x, y, 60) + rng.normal(0, 0.07, len(x)), 0.65, 1.2)
    m.spread(f"tea {near}", tea.bushes(m, close, paint), x, y, ground, size, None, 0.05, 0.75, 0.04, 0.4)

# ---- grass and weeds along the paths
fresh = dict(hue=0.50, sat=0.85, value=1.2, through=0.45, straw=(0.36, 0.30, 0.13))
blade, tuft = m.leaves("grass_medium_01", dry=0.15, **fresh), m.leaves("grass_medium_02", dry=0.30, **fresh)
weeds = lambda lod: lambda: [(m.plants("grass_medium_01", rf"01_(large|mid|tall)_._LOD{lod}"), blade, 40, 0.4, 1.1, 0.9), (m.plants("grass_medium_02", r"02_[bcd]$"), tuft, 8, 0.4, 1.0, 0.9)]  # noqa: E731
m.carpet("weeds", [(4, 40, 0.7, 4, weeds(1)), (40, 260, 1.3, 4, weeds(2))], ground, EYE, HALF, lambda x, y: ((plot(x, y)[1] < 1.3) | (planted(x, y) < 0.4)) & (rng.uniform(size=len(x)) < 0.75 + 0.35 * m.over(small, x, y, 23)), vary=0.4)

# ---- silver oaks over the tea, here a line, there a few; the woods where they truly stand
oaks = tea.oaks(m)
x, y = m.places(38, 2600, 8, HALF, 10)
ok = (rng.uniform(size=len(x)) < np.clip(-0.10 + 0.42 * m.over(small, x + 90, y, 480) + 0.03, 0.004, 0.30)) & ((np.hypot(x, y) > 75) | (x < -14)) & (planted(x, y) > 0.3)
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 12, 2)
x, y = x[ok], y[ok]
print("oaks", len(x), flush=True)
m.spread("oaks", oaks, x, y, ground, rng.uniform(0.65, 1.1, len(x)), None, 0.2, 0.0, 0.05)
trees = kit.grab("island_tree_01", ["island_tree_01_LOD1"]) + kit.grab("island_tree_02", ["island_tree_02_LOD1"]) + kit.grab("tree_small_02", ["tree_small_02_LOD1"]) + kit.grab("jacaranda_tree", ["jacaranda_tree_LOD1"])
m.freshen(trees, 0.50, 0.8, 0.75)
x, y = m.places(160, 5600, 8.5, HALF, 20)
ok = rng.uniform(size=len(x)) < wooded(x, y) * 0.9
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 12, 2)
x, y = x[ok][:90000], y[ok][:90000]
print("woods", len(x), flush=True)
high = np.median([o.dimensions.z for o in trees])
m.spread("woods", trees, x, y, ground, np.clip(rng.lognormal(math.log(11), 0.3, len(x)), 4, 22) / high, None, 0.3, 0.0, 0.05)

if light == "night":  # the moon behind thin cloud: silver
    m.photographed("qwantani_moon_noon_puresky", 40, 34, 1.4, (0.80, 0.90, 1.0), 0.45, shown=1.0, angle=5)
else:  # a bright gray morning after rain
    m.photographed("kloofendal_overcast_puresky", 50, 48, 1.3, (1, 0.95, 0.86), 0.9, shown=1.0, angle=25)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
