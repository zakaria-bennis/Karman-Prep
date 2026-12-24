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
STEPS = ((7.3, 0.40), (10.0, 0.42), (13.2, 0.46), (16.6, 0.5), (20.4, 0.55), (24.0, 0.6))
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
    z = z + (0.018 * y + 3.1 * smooth(4, 26, y) - z) * smooth(-0.1, 1.5, d)  # the steps are the water's, not the banks'
    channel = -0.34 * smooth(0.25, -1.1, d)
    bank = 0.42 * smooth(-0.1, 0.9, d) + 0.17 * np.maximum(0, d - 0.3) + 0.0035 * np.maximum(0, d - 3) ** 2
    rough = 0.05 * small(x, y) + 0.12 * mid(x, y) * smooth(0, 1.5, d) + 0.38 * big(x, y) * smooth(1, 5, d)
    return z + channel + bank + rough


rocks = s.Rocks()
SHARP = ["boulder_01", "namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_04", "namaqualand_boulder_05", "namaqualand_boulder_06"]
bed_ = s.Bed(rocks, ground, middle, half, SHARP)
CHUTES = [(at, 0.45 * math.sin(k * 2.3 + 0.4), 0.42) for k, (at, _) in enumerate(STEPS)]

# the big ones by hand: they frame the water and leave it a way through
for x, y, size, turn, k, sink in (
    (-2.5, 4.9, 1.9, 0.6, 2, 0.16), (2.5, 5.6, 1.75, 2.9, 0, 0.16), (-1.9, 7.4, 1.5, 4.0, 0, 0.18), (2.3, 8.7, 1.7, 1.0, 1, 0.16), (-2.8, 10.6, 2.3, 3.1, 3, 0.16),
    (3.0, 12.2, 2.4, 5.0, 2, 0.16), (-2.9, 14.6, 2.4, 0.2, 0, 0.18), (1.6, 15.6, 1.8, 2.6, 3, 0.18), (0.15, 6.6, 0.95, 1.9, 4, 0.12), (0.95, 9.7, 0.9, 0.3, 0, 0.15),
):  # fmt: skip
    bed_.stone(x, y, size, sink + 0.05, 0.08, SHARP[k], turn)
# and midstream, where the water leaves the picture: it parts round them and settles
for x, y, size, k in ((0.75, 5.1, 0.75, 4), (1.45, 4.5, 0.62, 0), (0.15, 4.5, 0.55, 1), (0.95, 3.9, 0.66, 5), (-0.3, 3.7, 0.5, 2), (1.7, 3.7, 0.6, 3), (0.45, 3.3, 0.5, 0)):
    bed_.stone(x, y, size, 0.13, 0.12, SHARP[k])
# each step is a dam of stones across the stream, with gaps the water finds
for at, drop in STEPS:
    c, w = float(middle(np.array(at))), float(half(np.array(at)))
    for t in np.linspace(-1.1, 1.1, 7):
        size = rng.uniform(0.45, 0.95) * (0.8 + 0.45 * abs(t))
        if abs(t * w - dict((a, b) for a, b, _ in CHUTES)[at]) > 0.5:
            bed_.stone(c + t * w + rng.normal(0, 0.1), at + rng.normal(0.1, 0.16), size, 0.24)
bed_.pack(60, 0.6, 1.1, 3.4, 26, -1.0, 1.1, 0.9, 0.23, chutes=CHUTES)
bed_.pack(170, 0.32, 0.6, 2.7, 25, -1.5, 0.9, 0.85, 0.21, chutes=CHUTES)
bed_.pack(420, 0.16, 0.32, 2.4, 20, -1.6, 0.7, 0.8, 0.19, chutes=CHUTES)
bed_.pack(700, 0.08, 0.16, 2.3, 11, -1.6, 0.6, 0.75, 0.15, chutes=CHUTES)

# ---- the water, worked out over that bed
CELL, X0, Y0 = 0.035, -4.6, 0.2
gy, gx = np.meshgrid(Y0 + np.arange(700) * CELL, X0 + np.arange(255) * CELL, indexing="ij")
solid = rocks.over(ground(gx, gy), X0, Y0, CELL)
level = s.run("forest-stream", solid, X0, Y0, CELL, 0.30, 16, ground(gx, gy) + 0.20 - 9 * (np.abs(gx - middle(gy)) > half(gy) - 0.3), foam=0.8, thread=0.45, life=0.5, rush=(1.0, 0.95, 1.2))
water = s.water_sheet(level)
water.data.materials.append(s.water_material(level, ridge=0.0026, ripple=0.0018, broken=0.7, threads=1.1, painted=0.22))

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
litter = p.tone(p.mix(p.step(p.number("bare"), -0.2, 0.4), p.scan("forest_floor", "diff", 1.5, 0.5), p.scan("forest_leaves_02", "diff", 1.6, 1.9)), 0.62, 0.36)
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
    s.varied(q, (0.12, 0.42), (0.28, 0.60))
    s.mossy(q, 0.62, tint=(0.50, 0.47, 0.30), worn=0.6)
    s.wetted(q, level)

# ---- plants
rocks.moss("moss", 1000000, 10.5, level, (0.45, 1.8), 0.05)


def beside(x, y, by=0.25):
    return np.abs(x - middle(y)) - half(y) > by


def spread(name, objects, n, near, far, low, high, clump, by=0.3, sink=0.02, lean=0.12, cut=0.0, bend=1.0):
    x, y = s.sow(n, near, far, 0.68, 1.0, bend)
    ok = beside(x, y, by) & (clump(x, y) > cut + rng.normal(0, 0.35, n))
    x, y = x[ok], y[ok]
    return s.plant(name, objects, x, y, ground(x, y) - sink, low, high, None, lean)


ferns = s.leaves(s.tinted(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.60, 0.88), (0.45, 0.95), (0.445, 0.495)))
old_ferns = s.leaves(s.tinted(kit.grab("fern_02", ["fern_02_a", "fern_02_c"]), (0.55, 0.9), (0.45, 0.85), (0.385, 0.425)))  # last summer's, gone brown
spread("ferns", ferns, 5200, 3.2, 75, 0.35, 1.5, s.Wander(3.5, 11), 0.35, 0.03, 0.3, -0.1)
for x, y, size, turn, k in ((-2.05, 3.7, 1.25, 0.3, 1), (-2.6, 4.5, 1.4, 2.0, 2), (2.15, 3.45, 1.2, 4.0, 1), (2.75, 4.3, 1.35, 1.0, 2), (-1.75, 5.9, 1.1, 5.0, 1), (-1.5, 2.9, 0.9, 1.4, 2), (-3.1, 5.6, 1.4, 4.0, 1), (1.95, 6.9, 1.2, 3.0, 2),
    (-1.75, 5.45, 0.9, 1.2, 1), (-1.45, 5.75, 0.75, 3.3, 0), (-1.3, 5.45, 0.8, 5.1, 3), (-2.1, 4.75, 0.7, 2.2, 3), (-1.05, 6.6, 0.8, 0.2, 1), (-1.6, 5.1, 0.6, 4.4, 3)):
    o = s.link(ferns[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.02), (size,) * 3, (0.1, 0.05, turn)
spread("old ferns", old_ferns, 1500, 2.8, 40, 0.35, 1.1, s.Wander(2.4, 18), 0.3, 0.05, 0.45, 0.15)
spread("far ferns", ferns, 22000, 9, 95, 0.6, 1.6, s.Wander(5, 16), 0.5, 0.03, 0.16, -0.6, 0.15)
# the floor between them is grown over: moss in cushions, then a dozen small things, each in its own corner
x, y = s.sow(130000, 2.4, 13, 0.62, 0.8, 1.2)
cushion, tuft, hollow = s.Wander(0.9, 31), s.Wander(0.16, 32), s.Wander(2.1, 33)  # bare earth and needles lie between the cushions
ok = beside(x, y, 0.12) & (cushion(x, y) + 0.5 * tuft(x, y) + 0.5 * hollow(x, y) > 0.05)
x, y = x[ok], y[ok]
strands = s.tinted(kit.grab("moss_01", [f"moss_strand_{k}_LOD1" for k in ("tall_a", "tall_b", *"abcdefghij")]), 0.8, 0.72, 0.493)
s.plant("floor moss", s.tufts(strands, 24, 0.055, 8, 6), x, y, ground(x, y) + 0.012 * tuft(x, y) - 0.002, 0.9, 2.3, None, 0.15)


def grown(asset, names, saturation=0.85, value=0.8):
    """A plant whose copies differ: greener, yellower or darker, one from the next."""
    return s.leaves(s.tinted(kit.grab(asset, names), (saturation * 0.7, saturation), (value * 0.55, value * 1.1), (0.47, 0.505)))


bilberry = grown("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"], 0.9, 0.55)
spread("bilberry", bilberry, 3800, 3.0, 45, 0.35, 1.0, s.Wander(1.7, 12), 0.3, 0.03, 0.3, 0.3)
spread("periwinkle", grown("periwinkle_plant", [f"periwinkle_plant_0{k}_LOD1" for k in range(1, 7)], 0.8, 0.6), 2600, 2.6, 30, 0.5, 1.3, s.Wander(1.3, 41), 0.15, 0.02, 0.3, 0.55)
spread("celandine", grown("celandine_01", [f"celandine_01_geonodes_{k}_LOD1" for k in "abcde"], 0.8, 0.6), 1800, 2.6, 26, 0.6, 1.5, s.Wander(1.1, 42), 0.1, 0.02, 0.25, 0.6)
spread("nettles", grown("nettle_plant", [f"nettle_plant_{k}_LOD1" for k in ("tall_a", "tall_b", "small_a", "small_b")], 0.8, 0.6), 700, 3.4, 40, 0.4, 0.9, s.Wander(1.9, 43), 0.5, 0.02, 0.2, 0.8)
grass = s.leaves(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c", "small_a", "small_b")]))
spread("grass", grass, 34000, 2.4, 48, 0.4, 1.0, s.Wander(1.6, 13), 0.1, 0.01, 0.3, 0.45)
spread("far grass", grass, 30000, 9, 60, 0.9, 2.0, s.Wander(3, 17), 0.3, 0.01, 0.2, -0.3, 0.4)

# what the firs have dropped: on the ground, and on the stones as well
lies = s.Map("lies", (solid,), X0, Y0, CELL)


def on_top(x, y):
    inside = (x > X0 + 0.1) & (x < X0 + 254 * CELL) & (y > Y0) & (y < Y0 + 698 * CELL)
    return np.where(inside, lies.at(0, x, y), ground(x, y))


x, y = s.sow(110000, 2.5, 26, 0.62, 1.2)
ok = beside(x, y, 0.0) | (on_top(x, y) > ground(x, y) + 0.25)
s.litter("dropped", on_top, x[ok], y[ok], 0.8, 0.004)
# ---- the trees
trunk = kit.grab("fir_tree_01", ["fir_tree_01_b_LOD0"])[0]
bark = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "ab"])
for x, y, size, turn in ((-5.1, 9.0, 1.5, 0.4), (5.0, 8.2, 1.45, 2.0), (4.0, 14.5, 1.25, 4.0), (-4.6, 16.5, 1.7, 3.3)):
    o = s.link(trunk.copy())
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.15), (size,) * 3, (0.02, 0.02, turn)
n, thin = 2600, s.Wander(9, 21)
x, y = rng.uniform(-90, 90, n * 3), rng.uniform(-14, 135, n * 3)
ok = (np.abs(x - middle(np.clip(y, 0, 30))) > np.where(y > 32, 0.0, 3.4)) & ((y > 17) | (np.abs(x) > 6.5)) & (y > np.abs(x) * 0.6 - 14)
# the sun comes in over the stream: thin the wood along its way
aside = (x - 0.3) * math.cos(math.radians(SUN)) + (y - 7) * math.sin(math.radians(SUN))
along = -(x - 0.3) * math.sin(math.radians(SUN)) + (y - 7) * math.cos(math.radians(SUN))
ok &= ~((aside > -8.0) & (aside < 4.6) & (along > 0) & (along < 27))
ok &= ~((aside > -16.0) & (aside < -8.0) & (along > 0) & (along < 34) & (thin(x * 1.7, y * 1.7) > -0.35))  # flecks of sun on the left bank
ok &= ~((y > 0) & (y < 60) & (thin(x, y) > 0.05))  # and other gaps, for shafts
x, y = x[ok][:n], y[ok][:n]
far = y > 24
old = lambda k: np.clip(rng.normal(1.35, 0.33, k), 0.45, 2.0)  # noqa: E731  all ages, some leaning
kit.scatter("wood", bark, np.stack([x, y, ground(x, y) - 0.5], -1)[~far], old((~far).sum()), [1, 1], 0.045)
mixed = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "abc"]) + kit.grab("pine_tree_01", [f"pine_tree_01_{k}_LOD2" for k in "ab"])
kit.scatter("far wood", mixed, np.stack([x, y, ground(x, y) - 0.5], -1)[far], old(far.sum()), [3, 3, 3, 1, 1], 0.05)
# half-grown firs between them, their branches down to the ground
half_grown = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD1" for k in "abc"])
x, y = rng.uniform(-60, 60, 900), rng.uniform(12, 95, 900)
aside, along = (x - 0.3) * math.cos(math.radians(SUN)) + (y - 7) * math.sin(math.radians(SUN)), -(x - 0.3) * math.sin(math.radians(SUN)) + (y - 7) * math.cos(math.radians(SUN))
ok = (np.abs(x - middle(np.clip(y, 0, 30))) > np.where(y > 34, 0, 4.2)) & (big(x + 15, y * 0.8) > -0.1) & ~((np.abs(aside) < 3.5) & (along < 22))
s.plant("half-grown", half_grown, x[ok], y[ok], ground(x[ok], y[ok]) - 0.1, 0.35, 1.1, None, 0.05)
young = s.leaves(kit.grab("fir_sapling", [f"fir_sapling_{k}" for k in "abc"]))
spread("young", young, 420, 7, 70, 0.8, 1.9, s.Wander(5, 15), 1.2, 0.03, 0.04, 0.0)
# what has fallen lies on the ground, where it fell
fallen_ = kit.grab("dead_tree_trunk_02", ["dead_tree_trunk_02_LOD0"]) + kit.grab("dead_tree_trunk", ["dead_tree_trunk"])
for m in {m for o in fallen_ for m in o.data.materials}:
    s.mossy(s.Paint("", m), 0.42, tint=(0.62, 0.60, 0.42), worn=0.5)
for k, x, y, size, turn, tip in ((0, 5.0, 11.4, 1.3, 0.35, 0.10), (1, 3.6, 19.0, 1.9, 0.9, 0.06), (1, -5.5, 22.0, 2.2, 0.3, 0.05), (1, 7.5, 24.0, 2.4, -0.4, 0.08), (0, -7.0, 28.0, 1.5, 2.4, 0.1)):
    o = s.link(fallen_[k].copy())
    o.parent = None
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) + 0.05), (size,) * 3, (0.0, tip, turn)

# roots come up through the banks, and a mossy stump
roots = kit.grab("pine_roots", ["pine_roots_a", "pine_roots_b"]) + kit.grab("single_root", ["single_root_LOD1"]) + kit.grab("tree_stump_01", ["tree_stump_01"])
for m in {m for o in roots for m in o.data.materials}:
    s.mossy(s.Paint("", m), 0.30, tint=(0.62, 0.60, 0.42), worn=0.5)
for k, x, y, size, turn, up in ((0, -2.35, 4.25, 1.0, 0.7, 0.02), (1, -3.3, 5.2, 1.2, 2.4, 0.03), (2, -1.75, 5.05, 0.8, 1.1, 0.02), (0, -4.7, 8.2, 1.5, 1.9, 0.02), (1, 4.6, 7.4, 1.4, 5.0, 0.02), (2, 2.75, 5.1, 0.9, 4.2, 0.02), (3, -3.7, 6.7, 0.75, 1.0, -0.06)):
    o = s.link(roots[k].copy())
    o.parent = None
    dx, dy = (float(ground(np.array(x + a), np.array(y + b)) - ground(np.array(x - a), np.array(y - b))) / 0.8 for a, b in ((0.4, 0), (0, 0.4)))
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) + up), (size,) * 3, (math.atan(dy), -math.atan(dx), turn)

s.focus(7.5, 7.0)
s.light_up(
    light,
    ("kloofendal_28d_misty_puresky", SUN, 50, 15.0, (1, 0.86, 0.68), 4.4),
    ("qwantani_moonrise_puresky", SUN, 46, 11.0, (1, 1, 1), 1.35),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
