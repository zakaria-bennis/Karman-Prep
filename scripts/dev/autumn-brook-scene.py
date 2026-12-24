"""The autumn brook: slow dark water under golden trees, seen from just above it, with leaves lying on it.

    python scripts/dev/autumn-brook-scene.py <day|night> <out.exr> <width> <height> <samples>

Every leaf on the ground and the water is a scanned one (ambientCG LeafSet007, 008, 011, 021, 027, 028).
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN = 0.95, 3.0, 31.0, math.radians(-40)
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(10, 1), s.Wander(2.8, 2), s.Wander(0.8, 3)


# ---- the brook: broad and slow in front, bending away to the right behind a low bank
def middle(y):
    return -0.9 + 0.055 * np.maximum(0, y - 4) ** 1.75 - 0.9 * np.sin(y / 5.5) * smooth(2, 9, y)


def half(y):
    return 2.7 + 0.5 * np.sin(y / 2.7 + 2) - 0.7 * smooth(6, 16, y)


def floor(y):
    return 0.10 * smooth(8.2, 9.0, y) + 0.14 * smooth(14.2, 15.0, y) + 0.16 * smooth(20, 21, y) + 0.004 * y


def ground(x, y):
    d = np.abs(x - middle(y)) - half(y) - 0.4 * mid(x, y) * smooth(1, 4, y)
    channel = -0.42 * smooth(0.25, -1.5, d)
    bank = 0.34 * smooth(-0.05, 0.6, d) + 0.10 * np.clip(d - 0.3, 0, 4) + 0.022 * np.maximum(0, d - 4)
    return floor(y + 0.4 * mid(x, y)) + channel + bank + 0.035 * small(x, y) + 0.24 * big(x, y) * smooth(0.5, 5, d)


rocks = s.Rocks()
KINDS = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
KINDS += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]


def stone(x, y, size, turn, sink=0.4, kind=None):
    a, n = KINDS[kind if kind is not None else rng.integers(13)]
    return rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * sink * 0.5, size, turn, n, tuple(rng.normal(0, 0.1, 2)))


for x, y, size, turn, k in (
    (-3.6, 4.6, 1.5, 0.6, 2), (2.5, 5.4, 1.2, 2.2, 8), (-0.2, 6.8, 0.75, 4.0, 9), (-2.9, 7.7, 1.1, 1.0, 4), (1.7, 8.4, 0.9, 3.1, 11), (0.6, 8.7, 0.6, 5.0, 12),
    (-1.0, 8.6, 0.7, 0.2, 6), (-1.9, 9.0, 0.8, 2.6, 10), (3.1, 3.3, 0.7, 1.0, 9), (3.3, 12.0, 1.4, 2.0, 0), (-1.5, 13.0, 1.2, 1.5, 5),
):  # fmt: skip
    stone(x, y, size, turn, 0.42, k)
for at in (8.6, 14.6, 20.5):
    c, w = float(middle(np.array(at))), float(half(np.array(at)))
    for t in np.linspace(-1, 1, 11):
        stone(c + t * w + rng.normal(0, 0.1), at + rng.normal(0, 0.2), rng.uniform(0.25, 0.55), rng.uniform(0, 6.3), 0.8)
for _ in range(170):
    x, y = (float(v[0]) for v in s.sow(1, 1.7, 24, 0.6))
    d = abs(x - float(middle(np.array(y)))) - float(half(np.array(y)))
    if -0.7 < d < 0.5 or rng.uniform() < 0.1:
        stone(x, y, 0.10 + 0.35 * rng.uniform() ** 2.4, rng.uniform(0, 6.3), 0.5)

CELL, X0, Y0 = 0.035, -5.5, 1.0
gy, gx = np.meshgrid(Y0 + np.arange(690) * CELL, X0 + np.arange(400) * CELL, indexing="ij")
solid = rocks.over(ground(gx, gy), X0, Y0, CELL)
solid[:3] = np.maximum(solid[:3], -0.16)  # a sill below the eye keeps the near water deep and slow
full = ground(gx, gy) + 0.30 - 9 * (np.abs(gx - middle(gy)) > half(gy) - 0.2)
level = s.run("autumn-brook", solid, X0, Y0, CELL, 0.10, 20, full, foam=0.45, thread=1.0, life=0.6)
water = s.water_sheet(level)
water.data.materials.append(s.water_material(level, ridge=0.0009, ripple=0.0007, tint=(0.95, 0.90, 0.80), roughness=0.015))

# ---- its ground: a floor of leaves
heap, dirt = s.height_picture("leaves_forest_ground"), s.height_picture("ganges_river_pebbles")
x, y = s.view_grid(1.2, 260, int(1300 * fine), int(1500 * fine), 0.8, 2)
bed = 1 - smooth(-0.5, -0.08, np.abs(x - middle(y)) - half(y) + 0.2 * small(x, y))
z = ground(x, y) + smooth(40, 12, y) * ((1 - bed) * (s.lay(heap, x, y, 1.5) - 0.5) * 0.05 + bed * (s.lay(dirt, x, y, 1.4) - 0.5) * 0.06)
land = s.sheet("land", x, y, z, [("bed", bed), ("wild", 0.6 * mid(x + 9, y) + 0.5 * big(x, y + 5))])
p = s.Paint("land")
gold = p.mix(p.step(p.number("wild"), -0.7, 0.5), p.scan("leaves_forest_ground", "diff", 1.5), p.mix(1.0, p.scan("dry_decay_leaves", "diff", 1.3, 0.6), (1.0, 0.72, 0.42, 1), "MULTIPLY"))
moss = p.mix(1.0, p.scan("Ground037", "diff", 1.7), (0.55, 0.58, 0.40, 1), "MULTIPLY")
top = p.mix(p.step(p.number("wild"), 0.8, 1.2), p.mix(1.0, gold, (0.80, 0.72, 0.62, 1), "MULTIPLY"), moss)
p.put(p.mix(p.step(p.number("bed"), 0.4, 0.8), top, p.tone(p.scan("ganges_river_pebbles", "diff", 1.4), 0.8, 0.5)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.85
p.put(p.bump(p.scan("leaves_forest_ground", "disp", 1.5), 0.02, 0.7), p.body.inputs["Normal"])
s.wetted(p, level, (0.70, 0.46, 0.20), 0.5)
land.data.materials.append(p.m)
for m in rocks.materials:
    q = s.Paint("", m)
    q.put(q.tone(q.current("Base Color"), 0.45, 0.62), q.body.inputs["Base Color"])
    s.grained(q)
    s.mossy(q, 0.45, tint=(1.15, 1.0, 0.8))
    s.wetted(q, level, (0.70, 0.46, 0.20), 0.5)

# ---- leaves, one by one: on the banks, on the stones, on the water
DULL = (0.74, 0.62, 0.52)  # they have lain a week: the scans are of leaves picked fresh
maple = s.cut_leaves("LeafSet027", 0.115, 0.45, colour=DULL) + s.cut_leaves("LeafSet028", 0.100, 0.50, colour=DULL) + s.cut_leaves("LeafSet021", 0.10, 0.45, colour=DULL)
beech = s.cut_leaves("LeafSet007", 0.080, 0.45, colour=(0.70, 0.55, 0.42)) + s.cut_leaves("LeafSet008", 0.080, 0.45) + s.cut_leaves("LeafSet011", 0.085, 0.45)
fallen = maple + beech
weights = [2.0 / len(maple)] * len(maple) + [3.4 / len(beech)] * len(beech)

tops = s.Map("tops", (solid,), X0, Y0, CELL)
x, y = (np.concatenate(v) for v in zip(s.sow(150000, 1.3, 26, 0.72, 1.5), s.sow(110000, 6, 20, 0.72, 1.5, -1.0)))
inside = (x > X0) & (x < X0 + 400 * CELL) & (y < 24)
h = np.where(inside, tops.at(0, x, y), ground(x, y))
wet = np.where(inside, level.at(2, x, y), 0) > 0.012
ok = ~wet & (mid(x + 40, y) > -2.6 + rng.normal(0, 0.5, len(x)))
s.plant("fallen", fallen, x[ok], y[ok], h[ok] + 0.012 + 0.02 * rng.uniform(size=ok.sum()), 0.55, 1.35, weights, 0.6)
x, y = s.sow(330000, 18, 170, 0.72, 1.5, -0.1)
ok = np.abs(x - middle(y)) - half(y) > 0.1
s.plant("fallen far", fallen, x[ok], y[ok], ground(x[ok], y[ok]) + 0.02 + 0.03 * rng.uniform(size=ok.sum()), 1.0, 2.6, weights, 0.5)
# afloat: gathered in the slow water by the banks and behind the stones
x, y = s.sow(9000, 1.3, 22, 0.6, 1.5)
inside = (x > X0) & (x < X0 + 400 * CELL)
x, y = x[inside], y[inside]
wet = level.at(2, x, y) > 0.03
fast = np.hypot(*(s.map_coordinates(f, [(y - Y0) / level.cell, (x - X0) / level.cell], order=1, mode="nearest") for f in (level.u, level.v)))
d = np.abs(x - middle(y)) - half(y)
ok = wet & (rng.uniform(size=len(x)) < 0.05 + 0.75 * smooth(-0.9, -0.1, d) * smooth(0.35, 0.05, fast) * (mid(x * 1.7, y * 1.7) > -0.1))
afloat = s.plant("afloat", fallen, x[ok], y[ok], level.at(0, x[ok], y[ok]) + 0.004, 0.8, 1.2, weights, 0.05)


# ---- plants and trees in their autumn colours
def autumn(objects, words, low, high, saturation=1.1, value=1.15):
    """Turns only the leaves: each tree a little further along than the next."""
    for m in {m for o in objects for m in o.data.materials if m and any(w in m.name for w in words)}:
        p = s.Paint("", m)
        vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
        for n in [n for n in p.t.nodes if n.type == "TEX_IMAGE" and n.image and n.image.colorspace_settings.name == "sRGB" and "alpha" not in n.image.name]:
            for wire in list(n.outputs[0].links):
                p.t.links.new(p.tone(n.outputs[0], saturation, value, p.sum("ADD", low, p.sum("MULTIPLY", vary, high - low))), wire.to_socket)
    return objects


small_tree = autumn(kit.grab("tree_small_02", ["tree_small_02_LOD0"]), ("leaves",), 0.315, 0.40, 1.25, 1.9)
tall = autumn(kit.grab("jacaranda_tree", ["jacaranda_tree_LOD0"]), ("leaves", "leaf"), 0.33, 0.40, 1.2, 1.7)
gold_trees = s.leaves(small_tree + tall)
for x, y, size, k, turn in (
    (-5.6, 7.6, 2.9, 0, 0.4), (4.9, 8.6, 2.7, 0, 2.2), (-8.6, 14.5, 2.8, 0, 4.0), (-3.6, 17.0, 2.9, 0, 1.2), (10.8, 3.6, 3.1, 0, 5.2), (3.4, 30.0, 2.8, 0, 3.0),
    (-6.0, 48.0, 1.0, 1, 5.0),
):  # fmt: skip
    o = s.link(gold_trees[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.12), (size,) * 3, (0.03, 0.03, turn)
n = 420
x, y = rng.uniform(-70, 75, n), rng.uniform(-8, 105, n)
ok = (np.abs(x - middle(np.clip(y, 0, 26))) > 4.6) & (np.hypot(x, y) > 9) & ((y > 20) | (np.abs(x) > 8)) & (rng.uniform(size=n) < 0.22 + 0.55 * smooth(24, 50, y))
# the sun comes in low from the right: keep its way open
aside, along = x * math.cos(SUN) + (y - 6) * math.sin(SUN), -x * math.sin(SUN) + (y - 6) * math.cos(SUN)
ok &= ~((np.abs(aside) < 8) & (along > 0) & (along < 40))
s.plant("wood", small_tree, x[ok], y[ok], ground(x[ok], y[ok]) - 0.2, 2.0, 3.3, None, 0.03)
n = 900
x, y = rng.uniform(-190, 190, n), rng.uniform(100, 240, n)
s.plant("back wood", small_tree, x, y, ground(x, y) - 0.2, 2.2, 3.8, None, 0.03)
n = 5
x, y = rng.uniform(-70, 75, n), rng.uniform(75, 125, n)
s.plant("tall wood", tall, x, y, ground(x, y) - 0.2, 0.8, 1.15, None, 0.03)
ferns = s.leaves(s.tinted(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), 0.95, 1.1, 0.42))
x, y = s.sow(1800, 2.2, 50, 0.72, 1.5)
ok = (np.abs(x - middle(y)) - half(y) > 0.4) & (mid(x + 70, y) > 0.35)
s.plant("ferns", ferns, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.5, 1.1, None, 0.18)
# undergrowth between the trees, thicker further back
low = autumn(kit.grab("shrub_02", [f"shrub_02_{k}_LOD0" for k in "abcd"]), ("shrub",), 0.38, 0.47, 0.9, 1.0)
low = s.leaves(low)
x, y = s.sow(2600, 13, 150, 0.75, 3, 0.1)
ok = (np.abs(x - middle(np.minimum(y, 26))) - 2.7 > 1.2) & (big(x + 33, y) > -0.5)
s.plant("undergrowth", low, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.8, 1.9, None, 0.1)
x, y = s.sow(3000, 12, 90, 0.75, 3, 0.1)
ok = (np.abs(x - middle(np.minimum(y, 26))) - 2.7 > 0.8) & (mid(x + 70, y) > -0.1)
s.plant("far ferns", ferns, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.7, 1.5, None, 0.18)
grass = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c")]), 0.9, 1.1, 0.46))
x, y = s.sow(14000, 1.5, 40, 0.72, 1.5)
d = np.abs(x - middle(y)) - half(y)
ok = (d > 0.02) & (mid(x + 30, y) > 0.35 + rng.normal(0, 0.4, len(x)) - 0.9 * smooth(0.8, 0.0, d))
s.plant("grass", grass, x[ok], y[ok], ground(x[ok], y[ok]) - 0.01, 0.8, 1.5, None, 0.22)

s.focus(9.0, 8.0)
s.light_up(
    light,
    ("kloofendal_43d_clear_puresky", math.degrees(SUN), 33, 10.0, (1, 0.80, 0.62), 1.5),
    ("qwantani_moonrise_puresky", math.degrees(SUN), 40, 8.0, (1, 1, 1), 0.5),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
