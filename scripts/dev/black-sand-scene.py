"""The black sand: Stokksnes in Iceland after the tide has gone out. Vestrahorn (measured land, 5 m) stands over black
sand under a skin of still water, between low dunes with yellow dune grass.

    python scripts/dev/heights-land.py vestrahorn 64.2475 -14.9661 14 6
    A=scripts/dev/places/assets.py
    python $A 8k scythian_tombs_puresky kloppenheim_02_puresky
    python $A 4k marble_cliff_03 cliff_side rock_face_03 marble_cliff_05 gravelly_sand aerial_rocks_04 aerial_grass_rock damp_beach_sand coast_sand_02 aerial_rocks_01
    python $A 2k grass_medium_01 grass_medium_02 namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/black-sand-scene.py day /tmp/day.exr 2560 1600 192
"""
import gc
import importlib
import json
import math
import os
import sys

import bpy
import numpy as np
from numba import njit, prange
from scipy.ndimage import distance_transform_edt, gaussian_filter, grey_opening, map_coordinates, spline_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as coast  # noqa: E402
import coasts_sea as sea  # noqa: E402

h = importlib.import_module("heights-kit")
kit, smooth, rng = h.kit, h.smooth, h.rng


def patches(x, y, metres, seed=0):
    """As the kit's, moved so that the faint line where they begin again is never in front of the camera."""
    return h.patches(np.asarray(x) + 15.3 * metres, np.asarray(y) + 3 * metres, metres, seed)


EYE, PITCH, HALF = 1.9, 1.0, 28.0
kit.start()

land = h.Land("vestrahorn", 0, 0, 3)
land.foot = 0.0

# the 2 m survey over the coarser one, whose heights count from another zero (65.6 m below the sea here)
root = f"{kit.ASSETS}/vestrahorn"
fine_, at = np.load(f"{root}/fine.npy"), json.load(open(f"{root}/fine.json"))
land.layers = [(z - 66.2, k) for z, k in land.layers[:2]]
gone = np.isnan(fine_)
north, east = at["north"] - np.nonzero(gone)[0] * at["step"], at["east"] + np.nonzero(gone)[1] * at["step"]
t = land.b
fine_[gone] = land.at(east * math.cos(t) - north * math.sin(t), east * math.sin(t) + north * math.cos(t)) + (east**2 + north**2) / 14.9e6


@njit(parallel=True, fastmath=True)
def fallen(noise_, ge, gs, steps):
    """Noise drawn out along the way a stone would fall, uphill and down: the streaks of a scree."""
    rows, cols = noise_.shape
    out = np.zeros_like(noise_)
    for i in prange(rows):
        for j in range(cols):
            total, count = 0.0, 0
            for way in (-1.0, 1.0):
                y_, x_ = float(i), float(j)
                for _ in range(steps):
                    a, b = int(y_), int(x_)
                    if a < 0 or b < 0 or a >= rows or b >= cols:
                        break
                    total += noise_[a, b]
                    count += 1
                    size = math.sqrt(ge[a, b] ** 2 + gs[a, b] ** 2) + 1e-3
                    y_ += way * gs[a, b] / size
                    x_ += way * ge[a, b] / size
            out[i, j] = total / max(count, 1)
    return out


# needles that stand far out of a ridge are the survey's own, and so is the step where it ends
low = gaussian_filter(grey_opening(fine_, 13), 2)
fine_ = np.where(fine_ - low > 14, low + 5, fine_)
seam = np.clip(distance_transform_edt(~gone) / 60, 0, 1).astype("f4")
smoothed = gaussian_filter(fine_, 20)
fine_ = fine_ * seam + smoothed * (1 - seam)
del low, smoothed

gs, ge = (g.astype("f4") for g in np.gradient(gaussian_filter(fine_, 3)))
seeds = np.random.default_rng(31)
streaks = []
for size, steps in ((0.7, 45), (3.0, 90), (9.0, 160)):
    v = fallen(gaussian_filter(seeds.normal(size=fine_.shape).astype("f4"), size), ge, gs, steps)
    streaks.append((v / v.std()).astype("f4"))
hollow = [np.clip((gaussian_filter(fine_, 8) - fine_) / 1.6, -2, 2).astype("f4"), *streaks]
del gs, ge, streaks, v
# the survey rounds every edge off: a little of what it lost is given back
fine_ = fine_ + 0.9 * seam * (fine_ - gaussian_filter(fine_, 4))
land.layers.append((spline_filter(fine_, 3).astype("f4"), at))
del fine_, gone, north, east, seam


def look(m, x, y, order=1):
    e, n = y * math.sin(t) + x * math.cos(t), y * math.cos(t) - x * math.sin(t)
    return map_coordinates(m, [(at["north"] - n) / at["step"], (e - at["east"]) / at["step"]], order=order, mode="nearest")


# ---- the mountain: its own shape, with rock standing out of it only where it is too steep for stones to lie
upright = np.rot90(h.relief("cliff_side"))  # its beds stood on end, as the ribs of this rock are
Y, U = np.meshgrid(np.geomspace(1500, 5100, int(2500 / h.fine)), np.linspace(-1, 1, int(2300 / h.fine)), indexing="ij")
X = U * Y * 0.585
Z = land.at(X, Y, 3)
points = np.stack([X, Y, Z], -1).astype("f4")
n = h.facing(points)
out = h.facing(np.stack([X, Y, gaussian_filter(Z, 5 / h.fine)], -1))  # the way the slope as a whole looks
lie = out[..., 2]
large, thin, broad, band = (look(m, X, Y) for m in hollow)
bare = smooth(0.80, 0.64, lie + 0.05 * patches(X, Y, 70, 21) + 0.02 * band)
ribs = h.relief("marble_cliff_03"), h.relief("marble_cliff_05")
stone = sum(tall * h.laid(what, points, n, wide) for tall, what, wide in ((12, ribs[1], 310), (8, upright, 170), (4.5, ribs[0], 83), (2.6, upright, 41), (1.1, ribs[1], 17)))
stones = 0.5 * h.laid(h.relief("aerial_rocks_01"), points, n, 46) + 0.35 * thin + 0.5 * broad
q = points + out * (stone * bare + stones * (1 - bare))[..., None]
grass = smooth(0.35, 0.75, np.interp(Z, [1, 26, 70, 330], [1.3, 0.85, 0.15, -0.1]) + 0.22 * patches(X, Y, 120, 23) + 0.10 * patches(X, Y, 18, 24) + 0.10 * broad) * smooth(0.55, 0.72, lie)
massif = coast.sheet("mountain", *(q[..., k] for k in range(3)), bare=bare, runs=0.5 + 0.13 * thin + 0.13 * broad + 0.12 * band - 0.05 * large, grass=grass, moss=smooth(0.55, 0.85, lie + 0.1 * patches(X, Y, 90, 25)))
del X, Y, U, Z, points, n, out, lie, large, thin, broad, band, bare, stone, stones, q, grass, hollow
gc.collect()
p = coast.Paint("mountain", dots=1024)
crag = p.mix(0.5, p.scan("cliff_side", "diff", 47, 0.2, True), p.scan("rock_face_03", "diff", 19, 0.9, True))
crag = p.mix(1.0, p.tone(crag, 0.34, 0.31), (0.92, 0.88, 0.86), "MULTIPLY")
crack = p.mix(0.5, p.scan("cliff_side", "disp", 47, 0.2, True), p.scan("rock_face_03", "disp", 19, 0.9, True))
crag = p.mix(1.0, crag, p.mix(p.ramp(crack, 0.25, 0.62), (0.35, 0.34, 0.34), (1.15, 1.13, 1.10)), "MULTIPLY")
# old moss on the ledges
crag = p.mix(p.sum("MULTIPLY", p.number("moss"), 0.85), crag, p.mix(1.0, crag, (1.35, 1.30, 0.62), "MULTIPLY"))
scree = p.mix(0.5, p.scan("gravelly_sand", "diff", 7, 0.3), p.scan("aerial_rocks_01", "diff", 38, 1.2))
scree = p.mix(1.0, p.tone(scree, 0.42, 0.37), (1.05, 0.95, 0.84), "MULTIPLY")
scree = p.mix(1.0, scree, p.mix(p.ramp(p.number("runs"), 0.15, 0.85), (1.50, 1.40, 1.26), (0.36, 0.37, 0.40)), "MULTIPLY")
c = p.mix(p.number("bare"), scree, crag)
straw = p.mix(0.5, p.scan("aerial_grass_rock", "diff", 24, 0.4), p.scan("aerial_rocks_04", "diff", 33, 1.0))
c = p.mix(p.number("grass"), c, p.mix(1.0, p.tone(straw, 0.75, 0.80), (1.15, 0.98, 0.62), "MULTIPLY"))
p.bump(crack, 1.2, 0.8)
massif.data.materials.append(p.finish(c, 0.85))


# ---- the beach: hardly any slope, so a finger of height decides what stays wet
def dunes(x, y):
    """The dunes at both sides, and a low one far out in front of the mountain's foot."""
    left = smooth(0.0, 9.0, -x - 0.9 - 0.21 * y + 1.3 * patches(x, y, 22, 5))
    right = smooth(0.0, 11.0, x - 1.5 - 0.25 * y + 1.6 * patches(x, y, 26, 6))
    right = right * smooth(150, 60, y)  # further out the bay lies open to the sea
    far = smooth(-0.04, -0.12, x / np.maximum(y, 1) + 0.03 * patches(x, y, 300, 32)) * smooth(260, 420, y + 70 * patches(x, y, 260, 7)) * smooth(1500, 900, y)
    humps = 0.62 + 0.30 * patches(x, y, 7.5, 8) + 0.16 * patches(x, y, 2.6, 9)
    return (left * 1.45 + right * 1.25) * np.maximum(humps, 0.05) + far * np.maximum(1.5 + 1.5 * patches(x, y, 75, 10) + 0.8 * patches(x, y, 21, 30), 0.2)


def beach(x, y):
    streak = patches(x * 0.5, y * 1.6, 16, 11) * 0.030 + patches(x, y * 1.3, 90, 12) * 0.045 + patches(x, y, 4.4, 13) * 0.003 + patches(x, y, 1.1, 27) * 0.0008 + patches(x, y, 13, 28) * 0.012
    return streak - 0.036 - 0.9 * smooth(140, 420, y + 40 * patches(x, y, 200, 33)) * smooth(-0.16, 0.02, x / np.maximum(y, 1)) + dunes(x, y)


detail = h.relief("damp_beach_sand", 120)
Y, U = np.meshgrid(np.geomspace(2.0, 1250, int(2100 / h.fine)), np.linspace(-1, 1, int(1700 / h.fine)), indexing="ij")
X = U * (Y * 0.60 + 1.5)
Z = beach(X, Y)
k = 2048 / 1.6
Z = Z + 0.012 * h.map_coordinates(detail, np.stack([-Y * k % 2048, X * k % 2048]), order=1, mode="grid-wrap") * smooth(40, 8, Y) * smooth(-0.01, 0.06, Z)
sand = coast.sheet("sand", X, Y, Z)
p = coast.Paint("sand", dots=2048)
near, wide = p.scan("damp_beach_sand", "diff", 1.6), p.scan("coast_sand_02", "diff", 15, 0.4)
c = p.mix(0.45, p.tone(near, 0.22, 0.105), p.tone(wide, 0.22, 0.085))
c = p.mix(1.0, c, (0.92, 0.97, 1.06), "MULTIPLY")
level = p.sum("ADD", p.height(), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("coast_sand_02", "disp", 6, 0.9), 0.5), 0.05))
dry = p.ramp(level, 0.02, 0.22)
c = p.mix(dry, p.mix(1.0, c, (0.45, 0.45, 0.46), "MULTIPLY"), c)
p.bump(p.sum("MULTIPLY", p.ramp(level, 0.0, 0.10, 0.22, 1.0), p.sum("ADD", p.scan("damp_beach_sand", "disp", 1.6), p.sum("MULTIPLY", p.scan("coast_sand_02", "disp", 15, 0.4), 1.0))), 0.012, 0.5)
sand.data.materials.append(p.finish(c, p.ramp(level, -0.01, 0.05, 0.30, 1.0)))
p.put(p.ramp(level, -0.01, 0.04, 0.22, 0.08), p.body.inputs["Specular IOR Level"])

# ---- dune grass on the humps, yellow at the end of the year
blades = h.grasses()
tall_ = kit.grab("grass_medium_01", [f"grass_medium_01_tall_{k}_LOD0" for k in "abc"])
young = [o.copy() for o in blades]
for o in young:
    o.data = o.data.copy()
    for k, m in enumerate(o.data.materials):
        o.data.materials[k] = m.copy()
h.recolour(blades + tall_, 0.70, 1.65, (1.15, 0.97, 0.62))
h.recolour(young, 0.65, 1.35, (1.18, 1.0, 0.60))
n = 130000
q = np.stack([rng.uniform(-1, 1, n), np.sqrt(rng.uniform(2.6**2, 75**2, n))], -1)
q[:, 0] *= q[:, 1] * 0.62 + 1.5
top = dunes(q[:, 0], q[:, 1])
tuft = smooth(0.22, 0.55, top + 0.22 * patches(q[:, 0], q[:, 1], 3.0, 14)) * smooth(-0.7, 0.3, patches(q[:, 0], q[:, 1], 5.0, 15)) * (beach(q[:, 0], q[:, 1]) > 0.16)
tuft = np.maximum(tuft, 0.035 * (beach(q[:, 0], q[:, 1]) > 0.07) * smooth(0.0, 1.2, patches(q[:, 0], q[:, 1], 6, 29)))
q = q[rng.uniform(size=n) < tuft * np.clip(q[:, 1] / 22, 0.25, 1)]
size = rng.uniform(1.0, 2.9, len(q))
o = kit.scatter("dune grass", blades + tall_ + young, np.stack([q[:, 0], q[:, 1], beach(q[:, 0], q[:, 1]) - 0.03], -1), size, [1] * len(blades) + [2] * 3 + [0.8] * len(young), 0.16)

# and the far shore: rough grass on its low dunes, and stones that rolled down from the mountain
n = 60000
q = np.stack([rng.uniform(-1, 1, n), np.sqrt(rng.uniform(300**2, 1240**2, n))], -1)
q[:, 0] *= q[:, 1] * 0.6
z = beach(q[:, 0], q[:, 1])
q, z = (a[(z > 0.9) & (patches(q[:, 0], q[:, 1], 45, 31) > -0.2)] for a in (q, z))
kit.scatter("far grass", blades + young, np.stack([q[:, 0], q[:, 1], z - 0.05], -1), rng.uniform(2.0, 5.0, len(q)), [1] * (len(blades) + len(young)), 0.1)
n = 2600
q = np.stack([rng.uniform(-1, 1, n), 1250 - np.abs(rng.normal(0, 210, n))], -1)
q[:, 0] *= q[:, 1] * 0.6
z = beach(q[:, 0], q[:, 1])
q, z = (a[z > 0.1] for a in (q, z))
kit.scatter("stones", h.boulders(0.2, 0.55, (0.95, 0.97, 1.0)), np.stack([q[:, 0], q[:, 1], z - 0.3], -1), 0.8 + 1.1 * rng.pareto(2.2, len(q)).clip(0, 7), [1] * 5, 0.4)

# ---- the skin of water
r = np.radians
rows, cols = int(1500 / h.fine), int(1500 / h.fine)
ahead = EYE / np.tan(np.concatenate([np.linspace(r(36), r(3), rows * 2 // 3), np.geomspace(r(3), r(0.004), rows // 3 + 1)[1:]]))
Y = np.repeat(ahead[:, None], cols, 1)
X = np.linspace(-1.25, 1.25, cols)[None] * math.tan(r(HALF)) * Y
short = np.maximum(np.abs(np.gradient(ahead))[:, None] * 2.4, Y * 0.003)
waves = sea.waves(((9, 0.0016), (6, 0.0010)), (0.4, -0.9), wind=0.00055, longest=2.5, slow=0.35)
gust = np.clip(0.75 + 0.55 * patches(X, Y / 3, 40, 16) + 0.3 * patches(X, Y / 2, 9, 17), 0.05, 2.2)  # breaths of wind here and there
flat = lambda a: np.ascontiguousarray(a, "f8").ravel()  # noqa: E731
film = sea.surface(flat(X), flat(Y), flat(short), np.ones(X.size), flat(gust), waves, 0.0, 0.5).reshape(*X.shape, 3)
rough = np.clip(sea.unseen(short.ravel(), waves).reshape(X.shape) * np.sqrt(gust) * 0.75, 0.012, 0.2)
water = coast.sheet("water", film[..., 0], film[..., 1], film[..., 2], rough=rough)
water.pass_index = 1
p = coast.Paint("water")
for key, v in (("Transmission Weight", 1.0), ("IOR", 1.333)):
    p.body.inputs[key].default_value = v
water.data.materials.append(p.finish((0.93, 0.97, 1.0, 1), p.number("rough")))
water.visible_shadow = False
bpy.context.scene.view_layers[0].use_pass_object_index = True

deep = kit.mesh("floor", [(-60000, 150, -2.5), (60000, 150, -2.5), (60000, 60000, -3), (-60000, 60000, -3)], [(0, 1, 2, 3)])
p = coast.Paint("floor")
deep.data.materials.append(p.finish((0.012, 0.026, 0.032, 1), 1.0))

del land, X, Y, Z, film, rough, short, gust, ahead, q
h._reliefs.clear()
if h.light == "night":
    coast.stars(64.25, 3, 2.0, left=106, high=27, power=1.0)
else:
    coast.sky("scythian_tombs_puresky", 76, 13, 7.0, (1, 0.77, 0.54), 0.62, 20.0, (0.98, 1.0, 1.05), 1.1)
    coast.sun(80, 21)
coast.photograph(h.out, h.width, h.height, h.samples, EYE, PITCH, HALF, h.light == "night")
