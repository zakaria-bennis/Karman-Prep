"""The forest stream: a small stream coming down mossy steps through old firs, seen from just above the water.

    python scripts/dev/forest-stream-scene.py <day|night> <out.exr> <width> <height> <samples>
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
EYE, PITCH, HALF, SUN = 1.55, -4.5, 29.0, 24
kit.start()
fine = 1.0 if width > 1200 else 0.6

# ---- the land: a small valley with the stream in its floor, coming down in steps
STEPS = ((6.3, 0.26), (9.6, 0.34), (13.6, 0.42), (17.6, 0.5), (22.0, 0.6))
big, mid, small = s.Wander(9, 1), s.Wander(2.6, 2), s.Wander(0.8, 3)


def middle(y):
    return 0.15 + 0.85 * np.sin((y - 3.0) / 3.9) - 0.010 * np.maximum(0, y - 13) ** 2


def half(y):
    return 1.5 + 0.35 * np.sin(y / 1.9 + 1) - 0.25 * smooth(8, 20, y)


def floor(y):
    z = 0.018 * y
    for at, drop in STEPS:
        z = z + drop * smooth(at - 0.25, at + 0.3, y)
    return z


def ground(x, y):
    d = np.abs(x - middle(y)) - half(y) - 0.28 * mid(x, y) * smooth(2, 5, y)
    z = floor(y + 0.35 * mid(x, y))
    z = z + (0.018 * y + 2.12 * smooth(4, 25, y) - z) * smooth(-0.1, 1.5, d)  # the steps are the water's, not the banks'
    channel = -0.34 * smooth(0.25, -1.1, d)
    bank = 0.42 * smooth(-0.1, 0.9, d) + 0.17 * np.maximum(0, d - 0.3) + 0.0035 * np.maximum(0, d - 3) ** 2
    rough = 0.05 * small(x, y) + 0.12 * mid(x, y) * smooth(0, 1.5, d) + 0.38 * big(x, y) * smooth(1, 5, d)
    return z + channel + bank + rough


rocks = s.Rocks()
KINDS = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
KINDS += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]


def stone(x, y, size, turn, sink=0.3, kind=None, tilt=0.12):
    a, n = KINDS[kind if kind is not None else rng.integers(len(KINDS))]
    return rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * sink * 0.55, size, turn, n, tuple(rng.normal(0, tilt, 2)))


# the big ones by hand: they frame the water
for x, y, size, turn, k in (
    (-2.35, 5.0, 1.9, 0.6, 0), (2.6, 5.7, 2.1, 2.2, 3), (-1.9, 7.6, 1.5, 4.0, 8), (2.35, 8.6, 1.7, 1.0, 4), (-2.7, 10.4, 2.3, 3.1, 2),
    (2.9, 12.2, 2.4, 5.0, 1), (-3.0, 14.4, 2.4, 0.2, 6), (1.5, 15.4, 1.8, 2.6, 10), (-1.75, 3.9, 0.75, 1.0, 9), (1.95, 4.1, 0.8, 2.0, 11), (0.75, 3.7, 0.7, 0.7, 9), (1.3, 3.2, 0.5, 2.7, 12),
    # and a loose row where the water leaves the picture, so it parts and runs on instead of lying flat
    (-1.05, 3.55, 0.55, 1.1, 8), (-0.55, 3.05, 0.42, 4.1, 10), (-0.05, 3.45, 0.62, 2.2, 7), (0.35, 2.85, 0.40, 0.4, 11), (1.05, 3.65, 0.58, 5.2, 6), (1.5, 3.8, 0.95, 3.3, 9), (1.75, 3.25, 0.6, 0.3, 7), (0.75, 2.60, 0.34, 1.9, 12), (-0.35, 2.55, 0.36, 2.9, 8),
):  # fmt: skip
    stone(x, y, size, turn, 0.75 if x < -2.2 and y < 6 else 0.4, k)
# each step is a dam of stones across the stream
for at, drop in STEPS:
    c, w = float(middle(np.array(at))), float(half(np.array(at)))
    for t in np.linspace(-1.1, 1.1, 9):
        size = rng.uniform(0.38, 0.85) * (0.8 + 0.5 * abs(t))
        stone(c + t * w + rng.normal(0, 0.1), at + rng.normal(0.05, 0.16), size, rng.uniform(0, 6.3), 0.62)
# and loose ones in and beside the water
for _ in range(240):
    x, y = (float(v[0]) for v in s.sow(1, 2.6, 24, 0.5))
    d = abs(x - float(middle(np.array(y)))) - float(half(np.array(y)))
    if -0.9 < d < 0.7 or rng.uniform() < 0.12:
        stone(x, y, 0.12 + 0.5 * rng.uniform() ** 2.4, rng.uniform(0, 6.3), 0.45)

# ---- the water, worked out over that bed
CELL, X0, Y0 = 0.035, -4.6, 1.6
gy, gx = np.meshgrid(Y0 + np.arange(660) * CELL, X0 + np.arange(255) * CELL, indexing="ij")
solid = rocks.over(ground(gx, gy), X0, Y0, CELL)
level = s.run("forest-stream", solid, X0, Y0, CELL, 0.15, 15, ground(gx, gy) + 0.20 - 9 * (np.abs(gx - middle(gy)) > half(gy) - 0.3), foam=0.42, thread=0.6, life=0.8, rush=(1.7, 0.22, 0.62), heap=1.2, quiet=((1.5, 4.8, 0.75), (1.3, 4.1, 0.45)))
water = s.water_sheet(level)
water.data.materials.append(s.water_material(level, ridge=0.0026, ripple=0.0018, broken=0.7, threads=1.1))

# ---- its ground: moss, needles and wet stones
moss_scan, dirt = s.height_picture("Ground037"), s.height_picture("ganges_river_pebbles")
x, y = s.view_grid(2.3, 90, int(1300 * fine), int(1500 * fine), 0.72, 1.6)
z = ground(x, y)
bed = 1 - smooth(-0.25, 0.25, np.abs(x - middle(y)) - half(y) + 0.15 * small(x, y))
near = smooth(40, 12, y)
z += near * ((1 - bed) * (s.lay(moss_scan, x, y, 1.7) - 0.5) * 0.05 + bed * (s.lay(dirt, x, y, 1.6) - 0.5) * 0.075)
land = s.sheet("land", x, y, z, [("bed", bed), ("bare", big(x + 40, y) * 0.5 + mid(x, y + 30) * 0.5)])
p = s.Paint("land")
green = p.mix(0.5, p.scan("Ground037", "diff", 1.7), p.scan("Moss003", "diff", 0.9, 0.7))
green = p.mix(1.0, green, (0.44, 0.52, 0.40, 1), "MULTIPLY")
litter = p.tone(p.scan("forest_leaves_02", "diff", 2.2, 0.5), 0.75, 0.62)
torn = p.sum("ADD", p.number("bare"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("Ground037", "disp", 1.7), 0.5), -2.5))
top = p.mix(p.step(torn, -0.9, 0.5), green, litter)
stones = p.tone(p.scan("ganges_river_pebbles", "diff", 1.6), 0.8, 0.75)
p.put(p.mix(p.step(p.number("bed"), 0.35, 0.65), top, stones), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.92
p.put(p.bump(p.sum("ADD", p.scan("Ground037", "disp", 1.7), p.scan("Moss003", "disp", 0.45)), 0.02, 0.7), p.body.inputs["Normal"])
s.wetted(p, level)
land.data.materials.append(p.m)

for m in rocks.materials:
    q = s.Paint("", m)
    q.put(q.tone(q.current("Base Color"), 0.55, 0.62), q.body.inputs["Base Color"])
    s.grained(q)
    s.mossy(q, 0.55, tint=(0.80, 0.70, 0.56), worn=0.55)
    s.wetted(q, level)

# ---- plants
def beside(x, y, by=0.25):
    return np.abs(x - middle(y)) - half(y) > by


def spread(name, objects, n, near, far, low, high, clump, by=0.3, sink=0.02, lean=0.12, cut=0.0, bend=1.0):
    x, y = s.sow(n, near, far, 0.68, 1.0, bend)
    ok = beside(x, y, by) & (clump(x, y) > cut + rng.normal(0, 0.35, n))
    x, y = x[ok], y[ok]
    return s.plant(name, objects, x, y, ground(x, y) - sink, low, high, None, lean)


ferns = s.leaves(s.tinted(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), 0.9, 0.85, 0.485))
spread("ferns", ferns, 5200, 3.2, 75, 0.6, 1.35, s.Wander(3.5, 11), 0.35, 0.03, 0.16, -0.1)
for x, y, size, turn, k in ((-2.05, 3.7, 1.25, 0.3, 1), (-2.6, 4.5, 1.4, 2.0, 2), (2.15, 3.45, 1.2, 4.0, 1), (2.75, 4.3, 1.35, 1.0, 2), (-1.75, 5.9, 1.1, 5.0, 1), (-1.5, 2.9, 0.9, 1.4, 2), (-3.1, 5.6, 1.4, 4.0, 1), (1.95, 6.9, 1.2, 3.0, 2)):
    o = s.link(ferns[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.02), (size,) * 3, (0.1, 0.05, turn)
spread("far ferns", ferns, 7000, 9, 60, 0.6, 1.4, s.Wander(5, 16), 0.5, 0.03, 0.16, -0.35, 0.35)
herbs = s.leaves(s.tinted(kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]), 0.95, 0.9))
spread("herbs", herbs, 2600, 3.0, 45, 0.5, 1.1, s.Wander(2.2, 12), 0.3, 0.02, 0.2, 0.2)
grass = s.leaves(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c", "small_a", "small_b")]))
spread("grass", grass, 26000, 2.6, 48, 0.6, 1.2, s.Wander(1.6, 13), 0.1, 0.01, 0.2, 0.0)
spread("far grass", grass, 30000, 9, 60, 0.9, 2.0, s.Wander(3, 17), 0.3, 0.01, 0.2, -0.3, 0.4)
twigs = kit.grab("dry_branches_medium_01", [f"dry_branches_medium_01_{k}" for k in "abc"])
spread("twigs", twigs, 220, 3, 24, 0.5, 1.0, s.Wander(3, 14), 0.2, 0.0, 0.1, 0.0)

# what the firs have dropped: on the ground, and on the stones as well
lies = s.Map("lies", (solid,), X0, Y0, CELL)


def on_top(x, y):
    inside = (x > X0 + 0.1) & (x < X0 + 254 * CELL) & (y > Y0) & (y < Y0 + 658 * CELL)
    return np.where(inside, lies.at(0, x, y), ground(x, y))


x, y = s.sow(110000, 2.5, 26, 0.62, 1.2)
ok = beside(x, y, 0.0) | (on_top(x, y) > ground(x, y) + 0.25)
s.litter("dropped", on_top, x[ok], y[ok], 0.8, 0.012)
# ---- the trees
bark = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD0" for k in "abc"])
for name, x, y, size, turn in (("a", -5.1, 9.0, 1.5, 0.4), ("b", 5.0, 8.2, 1.45, 2.0), ("c", 4.0, 14.5, 1.5, 4.0), ("a", -4.6, 16.5, 1.6, 3.3)):
    o = s.link(bark["abc".index(name)].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.15), (size,) * 3, (0.02, 0.02, turn)
n, thin = 1000, s.Wander(9, 21)
x, y = rng.uniform(-75, 75, n * 3), rng.uniform(-14, 100, n * 3)
ok = (np.abs(x - middle(np.clip(y, 0, 30))) > np.where(y > 32, 0.0, 3.4)) & ((y > 17) | (np.abs(x) > 6.5)) & (y > np.abs(x) * 0.6 - 14)
# the sun comes in over the stream: thin the wood along its way
aside = (x - 0.3) * math.cos(math.radians(SUN)) + (y - 7) * math.sin(math.radians(SUN))
along = -(x - 0.3) * math.sin(math.radians(SUN)) + (y - 7) * math.cos(math.radians(SUN))
ok &= ~((np.abs(aside) < 4.6) & (along > 0) & (along < 27))
ok &= ~((y > 0) & (y < 60) & (thin(x, y) > 0.25))  # and other gaps, for shafts
x, y = x[ok][:n], y[ok][:n]
far = y > 34
kit.scatter("wood", bark, np.stack([x, y, ground(x, y) - 0.5], -1)[~far], rng.uniform(1.1, 1.75, (~far).sum()), [1, 1, 1], 0.02)
kit.scatter("far wood", kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "abc"]), np.stack([x, y, ground(x, y) - 0.5], -1)[far], rng.uniform(1.1, 1.75, far.sum()), [1, 1, 1], 0.02)
young = s.leaves(kit.grab("fir_sapling", [f"fir_sapling_{k}" for k in "abc"]))
spread("young", young, 420, 7, 70, 0.8, 1.9, s.Wander(5, 15), 1.2, 0.03, 0.04, 0.0)
log = kit.grab("dead_tree_trunk_02", ["dead_tree_trunk_02_LOD0"])[0]
s.link(log)
log.location, log.scale, log.rotation_euler = (2.2, 10.9, float(floor(np.array(10.9))) + 0.72), (1.25,) * 3, (0.1, -0.12, 0.5)
for m in log.data.materials:
    s.mossy(s.Paint("", m), 0.6, tint=(0.8, 0.86, 0.7))

s.light_up(
    light,
    ("kloofendal_28d_misty_puresky", SUN, 46, 15.0, (1, 0.84, 0.62), 1.3),
    ("qwantani_moonrise_puresky", SUN, 46, 5.0, (0.62, 0.76, 1), 0.35),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
