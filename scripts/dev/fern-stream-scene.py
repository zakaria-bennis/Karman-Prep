"""The fern stream: a shallow stream over round stones, under a roof of tree ferns, seen from just above the water.

    python scripts/dev/fern-stream-scene.py <day|night> <out.exr> <width> <height> <samples>
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s, j_ = importlib.import_module("streams-kit"), importlib.import_module("streams-jungle")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN, MOON = 0.85, 7.0, 34.0, 18, 14
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(8, 1), s.Wander(2.4, 2), s.Wander(0.7, 3)
STEPS = ((6.2, 0.24), (10.5, 0.30), (15.5, 0.36), (22.0, 0.45))


def middle(y):
    return 0.1 - 1.3 * np.sin((y - 2.0) / 5.2) + 0.012 * np.maximum(0, y - 14) ** 2


def half(y):
    return 1.9 + 0.35 * np.sin(y / 2.3 + 1) - 0.5 * smooth(8, 22, y)


def ground(x, y):
    z = 0.012 * y + sum(drop * smooth(at - 0.3, at + 0.35, y + 0.35 * mid(x, y)) for at, drop in STEPS)
    d = np.abs(x - middle(y)) - half(y) - 0.32 * mid(x, y) * smooth(1, 4, y)
    bank = 0.36 * smooth(-0.1, 0.9, d) + 0.28 * np.maximum(0, d - 0.3) + 0.03 * np.maximum(0, d - 2.5) ** 2
    return z - 0.30 * smooth(0.25, -1.2, d) + np.minimum(bank, 14) + 0.04 * small(x, y) + 0.16 * mid(x, y) * smooth(0.2, 2, d)


rocks = s.Rocks()
KINDS = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
KINDS += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]


def stone(x, y, size, sink=0.45, k=None):
    a, n = KINDS[k if k is not None else rng.integers(13)]
    rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * sink * 0.5, size, rng.uniform(0, 6.3), n, tuple(rng.normal(0, 0.1, 2)))


for x, y, size, k in ((-1.9, 3.6, 1.0, 2), (1.75, 4.1, 1.25, 8), (-0.75, 5.7, 0.75, 9), (0.95, 6.4, 0.95, 4), (-2.4, 7.0, 1.3, 0), (1.9, 8.6, 1.4, 3), (-0.9, 10.2, 1.0, 6), (-3.0, 11.4, 1.6, 5), (0.9, 12.6, 1.2, 1), (-1.6, 15.2, 1.4, 7)):
    stone(x, y, size, 0.4, k)
for at, _ in STEPS:
    c, w = float(middle(np.array(at))), float(half(np.array(at)))
    for t in np.linspace(-1.05, 1.05, 9):
        if abs(t - 0.35 * math.sin(at)) > 0.16:
            stone(c + t * w + rng.normal(0, 0.08), at + rng.normal(0.05, 0.15), rng.uniform(0.3, 0.75), 0.6)
for _ in range(330):
    x, y = (float(v[0]) for v in s.sow(1, 1.5, 24, 0.6))
    d = abs(x - float(middle(np.array(y)))) - float(half(np.array(y)))
    if d < 0.7:
        stone(x, y, 0.09 + 0.42 * rng.uniform() ** 2.3, 0.5)

CELL, X0, Y0 = 0.035, -5.0, 0.6
gy, gx = np.meshgrid(Y0 + np.arange(700) * CELL, X0 + np.arange(300) * CELL, indexing="ij")
solid = rocks.over(ground(gx, gy), X0, Y0, CELL)
full = ground(gx, gy) + 0.13 - 9 * (np.abs(gx - middle(gy)) > half(gy) - 0.25)
level = s.run("fern-stream", solid, X0, Y0, CELL, 0.10, 16, full, foam=0.8, thread=0.6, life=0.6, rush=(1.0, 0.95, 1.2))
water = s.water_sheet(level)
water.data.materials.append(s.water_material(level, ridge=0.0020, ripple=0.0014, tint=(0.93, 0.95, 0.86), broken=0.7, threads=1.0, painted=0.30))

pebbles = s.height_picture("ganges_river_pebbles")
x, y = s.view_grid(1.0, 70, int(1200 * fine), int(1500 * fine), 0.85, 2)
bed = 1 - smooth(-0.3, 0.1, np.abs(x - middle(y)) - half(y) + 0.15 * small(x, y))
z = ground(x, y) + smooth(30, 8, y) * bed * (s.lay(pebbles, x, y, 1.1) - 0.5) * 0.055
land = s.sheet("land", x, y, z, [("bed", bed)])
p = s.Paint("land")
soil = p.mix(1.0, p.mix(0.45, p.scan("forest_leaves_02", "diff", 1.6, 0.5), p.scan("Moss003", "diff", 0.9)), (0.11, 0.125, 0.055, 1), "MULTIPLY")
p.put(p.mix(p.step(p.number("bed"), 0.35, 0.7), soil, p.tone(p.scan("ganges_river_pebbles", "diff", 1.1), 0.9, 0.62)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.85
s.wetted(p, level, (0.55, 0.62, 0.36), 0.7)
land.data.materials.append(p.m)
for m in rocks.materials:
    q = s.Paint("", m)
    q.put(q.tone(q.current("Base Color"), 0.55, 0.62), q.body.inputs["Base Color"])
    s.grained(q)
    s.mossy(q, 0.60, tint=(0.85, 0.85, 0.52))
    s.wetted(q, level, (0.55, 0.62, 0.36), 0.7)
rocks.moss("moss", 900000, 12, level, (0.8, 2.2), -0.05)


# ---- plants
def beside(x, y):
    return np.abs(x - middle(y)) - half(y)


ferns = s.leaves(s.tinted(kit.grab("fern_02", j_.FERNS), (0.68, 0.90), (0.55, 1.0), (0.455, 0.492)))
old = s.leaves(s.tinted(kit.grab("fern_02", j_.FERNS[:2]), 0.75, 0.62, 0.40))
broad = s.leaves(s.tinted(kit.grab("anthurium_botany_01", ["anthurium_botany_01_a", "anthurium_botany_01_b", "anthurium_botany_01_c", "anthurium_botany_04_d"]), (0.75, 0.95), (0.65, 1.0), (0.47, 0.495)))
hands = s.leaves(s.tinted(kit.grab("pachira_aquatica_01", [f"pachira_aquatica_01_leaves_{k}" for k in "abcd"]), (0.75, 0.95), (0.6, 0.95), (0.47, 0.495)))


def spread(name, objects, n, near, far, low, high, clump, cut, by=0.2, lean=0.25, bend=0.8, sink=0.03):
    x, y = s.sow(n, near, far, 0.8, 2.0, bend)
    ok = (beside(x, y) > by) & (clump(x, y) > cut + rng.normal(0, 0.3, n)) & (np.hypot(x, y) > 1.5)
    s.plant(name, objects, x[ok], y[ok], ground(x[ok], y[ok]) - sink, low, high, None, lean)


x, y = s.sow(150000, 1.5, 16, 0.75, 1.2)
ok = beside(x, y) > 0.05
strands = s.tinted(kit.grab("moss_01", [f"moss_strand_{k}_LOD1" for k in ("tall_a", "tall_b", *"abcdefghij")]), (0.70, 0.90), (0.55, 0.85), (0.475, 0.497))
s.plant("floor moss", s.tufts(strands, 26, 0.055, 8, 6), x[ok], y[ok], ground(x[ok], y[ok]) - 0.003, 0.9, 2.3, None, 0.15)
spread("ferns", ferns, 9000, 1.7, 30, 0.35, 1.35, s.Wander(1.7, 8), -0.5)
spread("far ferns", ferns, 16000, 9, 60, 0.9, 2.2, s.Wander(3, 18), -1.0, bend=0.1)
spread("old ferns", old, 1500, 2.0, 24, 0.4, 1.0, s.Wander(2.2, 9), 0.2, lean=0.45, sink=0.06)
spread("broad", broad, 1400, 2.4, 22, 0.5, 1.4, s.Wander(2.0, 5), 0.2, 0.5)
spread("hands", hands, 1500, 8.0, 40, 0.9, 2.4, s.Wander(2.6, 7), 0.1, 1.8, 0.1, 0.4)
# the roof: tree ferns leaning in from both banks, near ones low enough to look up through
trees = j_.TreeFerns()
for k, (x, y, tall, crown, lean) in enumerate((
    (-2.7, 4.9, 1.5, 3.0, (0.24, 0.05)), (2.35, 6.9, 1.9, 3.3, (-0.30, -0.05)), (-3.5, 8.0, 3.0, 3.4, (0.20, 0.0)), (3.0, 9.6, 3.2, 3.5, (-0.20, 0.0)), (-4.4, 11.0, 3.8, 3.6, (0.16, 0.0)),
    (2.2, 13.6, 3.4, 3.5, (-0.14, 0.0)), (-3.6, 14.6, 3.6, 3.6, (0.12, 0.0)), (4.6, 12.4, 4.4, 3.8, (-0.16, 0.0)), (-5.8, 17.5, 4.6, 3.8, (0.10, 0.0)), (3.4, 18.5, 4.0, 3.6, (-0.10, 0.0)),
    (-2.0, 21.0, 3.8, 3.6, (0.0, 0.0)), (1.0, 25.0, 4.2, 3.8, (0.0, 0.0)), (6.4, 21.0, 5.0, 3.9, (-0.08, 0.0)), (-7.4, 24.0, 5.0, 3.9, (0.08, 0.0)), (-4.0, 29.0, 4.6, 3.9, (0.0, 0.0)), (4.4, 30.0, 4.8, 3.9, (0.0, 0.0)),
)):  # fmt: skip
    trees.at(x, y, float(ground(np.array(x), np.array(y))) - 0.1, tall, crown, lean, k)
wood = s.leaves(s.tinted(kit.grab("tree_small_02", ["tree_small_02_LOD0"]) + kit.grab("island_tree_01", ["island_tree_01_LOD0"]) + kit.grab("island_tree_02", ["island_tree_02_LOD0"]), (0.75, 0.95), (0.55, 0.9), (0.47, 0.495)))
n = 330
x, y = rng.uniform(-34, 34, n), rng.uniform(7, 58, n)
sun = math.radians(SUN)
aside, along = x * math.cos(sun) + (y - 8) * math.sin(sun), -x * math.sin(sun) + (y - 8) * math.cos(sun)
ok = (np.abs(x - middle(np.minimum(y, 26))) > np.where(y < 30, 5.0, 0.0)) & ~((np.abs(aside) < 1.9) & (along > 0) & (along < 26))
s.plant("wood", wood, x[ok], y[ok], ground(x[ok], y[ok]) - 0.3, 1.7, 3.2, None, 0.06)
edge = np.array([(x, y, 5.2 + rng.uniform(0, 2.5)) for x, y in zip(rng.uniform(-6, 6, 46), rng.uniform(5, 20, 46)) if abs(x - float(middle(np.array(y)))) > 1.0])
vine_leaves = s.leaves(s.cut_leaves("LeafSet024", 0.06, 0.4, colour=(0.55, 0.7, 0.4)))
j_.hanging("vine", edge, 1.5, 4.2, j_.bark("vine", (0.05, 0.045, 0.025)), vine_leaves, 0.005)

s.focus(5.5, 5.6)
s.light_up(
    light,
    ("kloofendal_43d_clear_puresky", SUN, 52, 17.0, (1, 0.92, 0.76), 3.6),
    ("qwantani_moonrise_puresky", MOON, 50, 10.0, (1, 1, 1), 0.9),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
