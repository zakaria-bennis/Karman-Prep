"""The stone terraces: pools of blue water held by rims of white travertine, stepping down between dark firs.

    python scripts/dev/stone-terraces-scene.py <day|night> <out.exr> <width> <height> <samples>

Hot springs build such rims themselves: where water runs thinnest it leaves the most stone, so every edge grows into
round lobes. Here a field of lobes, cut into level steps, does the same.
"""
import importlib
import math
import os
import sys

import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s, still = importlib.import_module("streams-kit"), importlib.import_module("streams-still")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN, MOON = 4.2, -14.0, 31.0, 112, 50
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(12, 1), s.Wander(2.6, 2), s.Wander(0.7, 3)

# ---- the terraces
DOWN, WIDE, STEP = math.radians(32), 3.7, 0.42  # which way they fall (left of ahead), how wide a pool is, how high a rim
r_ = np.random.default_rng(12)
SEEDS = [(cKDTree(r_.uniform((-45, -12), (45, 95), (int(107 * 90 / a**2), 2))), a) for a in (3.4, 1.5, 0.6)]


def lobes(x, y):
    """How far the round lobes push an edge downhill."""
    at, total = np.stack([np.ravel(x), np.ravel(y)], -1), 0
    for (tree, a), push in zip(SEEDS, (2.9, 1.25, 0.38)):
        total = total + push * np.sqrt(np.clip(1 - (tree.query(at)[0] / (0.95 * a)) ** 2, 0, 1))
    return total.reshape(np.shape(x))


def steps(x, y):
    """Which terrace a point is on, and how far across it: 0 under the wall behind, 1 on its own rim."""
    p = y * math.cos(DOWN) - x * math.sin(DOWN) - lobes(x, y) + 1.3 * big(x, y) + 6.0
    q = p / WIDE + 0.24 * np.sin(p * 0.55) + 0.10 * np.sin(p * 1.31 + 1)
    return np.floor(q), q - np.floor(q)


def top(k):
    """The water's height on terrace `k`."""
    return -STEP * (k + 0.35 * np.sin(k * 2.4)) + TOP


TOP = 0.0
TOP = -float(top(steps(np.zeros(1), np.zeros(1))[0])[0]) - 0.0


def beside(x, y):
    """How far beyond the edge of the white stone, in metres (below 0: on it)."""
    return np.abs(x + 0.10 * y + 1.5 * np.sin(y / 11)) - (6.5 + 0.27 * np.minimum(y, 45) - 3.2 * np.maximum(0, y - 36)) + 1.2 * mid(x, y) + 0.4 * small(x, y)


def stone(x, y):
    k, t = steps(x, y)
    wall = smooth(0.13, 0.0, t)
    rim = smooth(0.90, 0.965, t)
    basin = -(0.07 + 0.42 * smooth(0.02, 0.6, t) * (0.62 + 0.38 * np.sin(k * 1.7))) * smooth(0.0, 0.13, t) * (1 - rim)
    basin = basin + 0.05 * mid(x * 1.3, y * 1.3) * (1 - rim) * (1 - wall)
    return top(k) + basin + (top(k - 1) + 0.022 - top(k) - basin) * wall**1.4 + 0.022 * rim


def ground(x, y):
    d = beside(x, y)
    bank = top((y * math.cos(DOWN) - x * math.sin(DOWN) + 6.0) / WIDE) + 0.30 + 0.12 * np.maximum(0, d) + 0.25 * mid(x, y) + 0.7 * big(x, y) * smooth(1, 8, d)
    bank = np.maximum(bank, -6.5 + 0.8 * big(x, y)) + 46 * smooth(75, 300, y) + 9 * smooth(12, 60, np.abs(x) - 0.3 * y)
    f = smooth(-0.25, 0.5, d)
    return stone(x, y) * (1 - f) + bank * f


crust = s.height_picture("Rock058")
x, y = s.view_grid(1.6, 420, int(2100 * fine), int(2100 * fine), 0.72, 2.5)
d, (k, t) = beside(x, y), steps(x, y)
white = 1 - smooth(-0.15, 0.35, d)
wall = np.maximum(smooth(0.16, 0.02, t), smooth(0.90, 0.96, t))
z = ground(x, y) + smooth(35, 10, y) * white * (s.lay(crust, x, y, 1.3) - 0.5) * (0.012 + 0.030 * wall)
# on the walls the stone hangs in folds
along = x * math.cos(DOWN) + y * math.sin(DOWN)
z += white * smooth(34, 10, y) * wall * (0.030 * s.Wander(0.17, 90)(along, 0.12 * y) + 0.012 * s.Wander(0.06, 91)(along, 0.2 * y))
land = s.sheet("land", x, y, z, [("white", white), ("wall", wall), ("wild", 0.6 * mid(x + 9, y) + 0.5 * big(x, y + 5))])

CELL, X0, Y0 = 0.055, -19.0, 0.8
gy, gx = np.meshgrid(Y0 + np.arange(1000) * CELL, X0 + np.arange(690) * CELL, indexing="ij")
gk, gt = steps(gx, gy)
on = beside(gx, gy) < 0.1
surface = np.where(on, top(gk), ground(gx, gy) - 5)
deep = np.maximum(0, surface - ground(gx, gy)) * on
level = s.Map("water", (surface, np.zeros_like(gx), deep, np.zeros_like(gx)), X0, Y0, CELL)

p = s.Paint("land")
pale = p.mix(0.5, p.scan("Rock058", "diff", 1.3, 0.2), p.scan("marble_cliff_05", "diff", 2.4, 0.7))
pale = p.tone(pale, 0.35, 1.12)
warm = p.mix(p.step(p.number("wild"), -0.4, 0.9), (0.66, 0.63, 0.56, 1), (0.60, 0.42, 0.25, 1))  # iron colours some of it
pale = p.mix(0.5, pale, warm)
pale = p.mix(1.0, pale, p.ramp(p.scan("Rock058", "disp", 1.3, 0.2), (0.2, 0.62), (0.7, 1.05)), "MULTIPLY")
soil = p.mix(1.0, p.mix(0.5, p.scan("forest_floor", "diff", 1.5, 0.5), p.scan("Ground037", "diff", 1.7)), (0.085, 0.115, 0.045, 1), "MULTIPLY")
p.put(p.mix(p.number("white"), soil, pale), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.75
p.put(p.bump(p.scan("Rock058", "disp", 0.7), 0.012, 0.7), p.body.inputs["Normal"])
s.wetted(p, level, (0.17, 0.62, 0.68), 0.80, 0.05)
land.data.materials.append(p.m)

# ---- the water: one level sheet in every pool
row = EYE / np.tan(np.linspace(math.atan(EYE / 2.6), math.atan(EYE / 50), int(1500 * fine)))
y, x = np.meshgrid(row, np.linspace(-1, 1, int(1500 * fine)), indexing="ij")
x = x * (y * 0.72 + 1.5)
k, t = steps(x, y)
cell = np.maximum(np.gradient(y, axis=0), np.gradient(x, axis=1))
water = s.sheet("water", x, y, top(k) + still.waves(x, y, cell, steep=0.0030, calm=0.2), keep=(beside(x, y) < 0.05) & (t > 0.03) & (t < 0.985))
water.data.materials.append(s.water_material(level, ridge=0, ripple=0.00015, tint=(0.86, 0.97, 0.98), roughness=0.012))
water.pass_index = 9  # streams-plate.py finds the pools by it: each lies at its own height

# ---- what grows round it
clear = lambda x, y, by: beside(x, y) > by  # noqa: E731
grass = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c")]), (0.7, 0.9), (0.7, 1.0), (0.465, 0.49)))
x, y = s.sow(42000, 2.2, 60, 0.72, 2)
ok = clear(x, y, 0.1) & (mid(x + 30, y) > -0.6 + rng.normal(0, 0.4, len(x)))
s.plant("grass", grass, x[ok], y[ok], ground(x[ok], y[ok]) - 0.01, 0.6, 1.5, None, 0.2)
ferns = s.leaves(s.tinted(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.65, 0.9), (0.5, 0.9), (0.465, 0.495)))
x, y = s.sow(16000, 2.4, 80, 0.72, 2, 0.6)
ok = clear(x, y, 0.3) & (mid(x + 70, y) > -0.4)
s.plant("ferns", ferns, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.5, 1.3, None, 0.2)
bush = s.leaves(s.tinted(kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]), (0.65, 0.9), (0.45, 0.8), (0.455, 0.50)))
x, y = s.sow(30000, 3.5, 170, 0.75, 3, 0.25)
ok = clear(x, y, 0.8) & (big(x + 60, y) > -1.0)
s.plant("bushes", bush, x[ok], y[ok], ground(x[ok], y[ok]) - 0.04, 0.9, 2.4, None, 0.1)
# some have taken root on the rims themselves
x, y = s.sow(5000, 5, 45, 0.6, 1)
_, t = steps(x, y)
ok = ~clear(x, y, -0.5) & (t > 0.90) & (t < 0.97) & (mid(x * 0.8 + 12, y * 0.8) > 0.75)
s.plant("rim", bush, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.4, 1.1, None, 0.15)
# what falls into the pools stays there, and turns to stone
trunks = kit.grab("dead_tree_trunk", ["dead_tree_trunk"]) + kit.grab("dead_tree_trunk_02", ["dead_tree_trunk_02_LOD1"])
for m in {m for o in trunks for m in o.data.materials}:
    q = s.Paint("", m)
    q.put(q.mix(0.55, q.tone(q.current("Base Color"), 0.4, 0.9), (0.55, 0.50, 0.42, 1)), q.body.inputs["Base Color"])
    s.wetted(q, level, (0.17, 0.62, 0.68), 0.80, 0.05)
for k, x, y, size, turn, tip in ((0, 1.6, 11.8, 1.6, 0.5, 0.05), (1, -5.0, 15.5, 1.0, 2.3, -0.04), (0, 4.6, 18.6, 1.5, 1.2, 0.03), (1, -1.0, 24.0, 1.1, 0.2, 0.05), (0, -9.0, 24.0, 1.8, 2.8, 0.03)):
    o = s.link(trunks[k].copy())
    o.parent = None
    o.location, o.scale, o.rotation_euler = (x, y, float(stone(np.array([x]), np.array([y]))[0]) + 0.16), (size,) * 3, (0, tip, turn)
branch = kit.grab("dry_branches_medium_01", [f"dry_branches_medium_01_{k}" for k in "abc"])
x, y = s.sow(420, 4, 36, 0.6, 1)
ok = ~clear(x, y, -0.4)
s.plant("branches", branch, x[ok], y[ok], ground(x[ok], y[ok]) + 0.02, 0.5, 1.6, None, 0.2)
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "abc"])
young = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD1" for k in "abc"])
x, y = s.sow(700, 7, 80, 0.8, 4, 0.4)
ok = clear(x, y, 2.2)
s.plant("young", young, x[ok], y[ok], ground(x[ok], y[ok]) - 0.1, 0.4, 1.2, None, 0.05)
n = 5200
x, y = rng.uniform(-190, 190, n), rng.uniform(9, 330, n)
ok = clear(x, y, 4.5) & (np.abs(x) < y * 0.8 + 14) & (big(x * 0.6, y * 0.6) > -1.1)
s.plant("firs", firs, x[ok], y[ok], ground(x[ok], y[ok]) - 0.4, 0.55, 1.35, None, 0.04)

s.focus(12.0, 8.0)
s.light_up(
    light,
    ("kloofendal_48d_partly_cloudy_puresky", SUN, 40, 11.0, (1, 0.92, 0.82), 1.6),
    ("qwantani_moonrise_puresky", MOON, 40, 6.0, (1, 1, 1), 0.45),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
