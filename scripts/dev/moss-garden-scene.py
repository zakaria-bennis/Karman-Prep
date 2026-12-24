"""The moss garden: a stone lantern by a small dark pond, moss over everything, red maples hanging above.

    python scripts/dev/moss-garden-scene.py <day|night> <out.exr> <width> <height> <samples>

Trees, stones, moss and leaves are scans; the lantern is our own, built below and covered with scanned stone and moss.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
m_, still = importlib.import_module("streams-maples"), importlib.import_module("streams-still")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN, MOON = 1.35, -3.5, 29.0, 34, 40
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(8, 1), s.Wander(2.2, 2), s.Wander(0.6, 3)


# ---- the garden: a pond like a bean, and soft mounds round it
def outside(x, y):
    """How far a point is beyond the water's edge (below 0: in the water)."""
    a = (np.hypot((x + 0.3) / 2.9, (y - 7.6) / 3.3) - 1) * 2.9
    b = (np.hypot((x - 2.0) / 2.2, (y - 10.2) / 2.0) - 1) * 2.0
    return np.minimum(a, b) + 0.38 * mid(x, y) + 0.10 * small(x, y)


def ground(x, y):
    d = outside(x, y)
    swell = 0.26 * smooth(0.2, 2.5, d) * (1 + mid(x + 9, y)) * smooth(26, 8, d) + 0.32 * smooth(1, 7, d) * (1 + 0.5 * big(x, y + 5))
    return -0.75 * smooth(0.10, -1.4, d) + 0.10 * smooth(-0.1, 0.25, d) + swell + 0.02 * small(x + 3, y) + 11 * smooth(7, 60, d)


rocks = s.Rocks()
KINDS = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
KINDS += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]


def stone(x, y, size, turn, sink=0.4, kind=None, squash=1.0):
    a, n = KINDS[kind if kind is not None else rng.integers(13)]
    return rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * sink * 0.5, size, turn, n, tuple(rng.normal(0, 0.07, 2)), squash)


# the big ones by hand, in the groups of three a gardener would set
for x, y, size, turn, k in (
    (-3.1, 6.1, 1.15, 0.6, 2), (-3.6, 7.0, 0.75, 2.0, 8), (-2.75, 5.35, 0.5, 4.0, 9), (2.95, 8.0, 0.95, 1.0, 4), (3.5, 7.5, 0.6, 3.1, 11),
    (-1.4, 11.1, 1.25, 5.0, 0), (-0.4, 11.5, 0.75, 0.2, 5), (-2.3, 10.7, 0.6, 2.6, 6), (4.6, 11.2, 1.3, 1.0, 1),
):  # fmt: skip
    stone(x, y, size, turn, 0.45, k)
# smaller ones along the water, some of it left to the moss
for a in np.linspace(0, math.tau, 150, endpoint=False):
    r = np.linspace(0.5, 7, 300)
    x, y = 0.4 + r * np.cos(a), 8.2 + r * np.sin(a)
    k = int(np.argmax(outside(x, y) > 0.02))
    if mid(x[k] * 1.6 + 30, y[k] * 1.6) > -0.15:
        stone(float(x[k]), float(y[k]), 0.10 + 0.34 * rng.uniform() ** 1.7, rng.uniform(0, 6.3), 0.55)
# stepping stones, worn flat, going round the water to the lantern
PATH = [(1.05, 2.5), (1.55, 3.1), (1.85, 3.85), (2.45, 4.45), (2.75, 5.2), (3.35, 5.8), (3.75, 6.55), (4.4, 7.1), (4.75, 7.9)]
for k, (x, y) in enumerate(PATH):
    stone(x, y, rng.uniform(0.50, 0.64), rng.uniform(0, 6.3), -0.10, (2, 5, 0, 4)[k % 4], 0.30)

CELL, X0, Y0 = 0.05, -8.0, 1.0
gy, gx = np.meshgrid(Y0 + np.arange(340) * CELL, X0 + np.arange(340) * CELL, indexing="ij")
deep = np.maximum(0, -ground(gx, gy))
level = s.Map("water", (np.zeros_like(gx) - 9 * (deep <= 0) * (outside(gx, gy) > 0.4), np.zeros_like(gx), deep, np.zeros_like(gx)), X0, Y0, CELL)
still.pond(EYE, 0.62, level, far=22.0, n=int(1400 * fine), steep=0.0022, calm=0.10)

moss_scan = s.height_picture("Moss003")
x, y = s.view_grid(1.5, 120, int(1200 * fine), int(1400 * fine), 0.72, 2)
bed = 1 - smooth(-0.12, 0.02, outside(x, y))
z = ground(x, y) + smooth(30, 8, y) * (1 - bed) * (s.lay(moss_scan, x, y, 0.8) - 0.5) * 0.03
land = s.sheet("land", x, y, z, [("bed", bed), ("wild", 0.6 * mid(x + 9, y) + 0.5 * big(x, y + 5))])
p = s.Paint("land")
green = p.mix(0.5, p.scan("Moss003", "diff", 0.8), p.scan("Ground037", "diff", 1.7, 0.7))
green = p.mix(1.0, green, (0.36, 0.50, 0.20, 1), "MULTIPLY")
p.put(p.mix(p.step(p.number("bed"), 0.4, 0.8), green, p.tone(p.scan("ganges_river_pebbles", "diff", 1.4), 0.5, 0.10)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.92
p.put(p.bump(p.scan("Moss003", "disp", 0.8), 0.02, 0.8), p.body.inputs["Normal"])
land.data.materials.append(p.m)
for m in rocks.materials:
    q = s.Paint("", m)
    q.put(q.tone(q.current("Base Color"), 0.45, 0.75), q.body.inputs["Base Color"])
    s.grained(q)
    s.mossy(q, 0.42, tint=(0.85, 0.80, 0.55))


# ---- the lantern: a round foot, a post, a table, the fire box with its windows, a roof with raised corners, a bud
def turned(rings, at, corners=1.0, lift=0.0, seed=1):
    """A stone turned on `rings` (radius, height), six-sided as far as `corners` says, its edges knocked about by time."""
    n, r = 240, np.random.default_rng(seed)
    rr, zz = np.array(rings, float).T
    t = np.concatenate([[0], np.cumsum(np.hypot(np.diff(rr), np.diff(zz)))])
    u = np.unique(np.concatenate([np.linspace(0, t[-1], 90), t, t[1:-1] - 0.004, t[1:-1] + 0.004]))
    rad, high = np.interp(u, t, rr)[:, None], np.interp(u, t, zz)[:, None]
    a = np.linspace(0, math.tau, n, endpoint=False)[None]
    side = (a + math.pi / 6) % (math.pi / 3) - math.pi / 6
    six = math.cos(math.pi / 6) / np.cos(side)
    six = 1 + (np.minimum(six, 0.985) / 0.93 - 1) * corners
    corner = (np.abs(side) / (math.pi / 6)) ** 5
    x_, y_ = rad * six * np.cos(a), rad * six * np.sin(a)
    z_ = high + lift * corner * (rad / rr.max()) ** 3
    rough = s.Wander(0.09, 60 + seed)(x_ + 3 * z_, y_ - 2 * z_) * 0.0035 + s.Wander(0.025, 80 + seed)(x_ + 2 * z_, y_ + z_) * 0.0014
    x_, y_ = x_ * (1 + rough / np.maximum(rad, 0.03)), y_ * (1 + rough / np.maximum(rad, 0.03))
    verts = np.stack([x_, y_, z_ + rough * 0.6], -1).reshape(-1, 3) + at
    i, j = np.meshgrid(np.arange(len(u) - 1), np.arange(n), indexing="ij")
    k = lambda i, j: i * n + j % n  # noqa: E731
    faces = np.stack([k(i, j), k(i, j + 1), k(i + 1, j + 1), k(i + 1, j)], -1).reshape(-1, 4)
    o = kit.mesh(f"lantern {seed}", verts, faces)
    o.data.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    o.data.materials.append(STONE)
    o.data.update()
    return o


q = s.Paint("lantern stone")
q.put(q.tone(q.scan("Rock030", "diff", 0.7, 0.2, True), 0.45, 0.72), q.body.inputs["Base Color"])
q.body.inputs["Roughness"].default_value = 0.9
s.grained(q, "Rock030", 0.45, 0.5)
s.mossy(q, 0.40, metres=0.30, tint=(0.85, 0.80, 0.55), wander=5.0)
STONE = q.m
LX, LY = 2.45, 6.75
foot = float(ground(np.array(LX), np.array(LY))) - 0.05
here = np.array([LX, LY, foot])
turned([(0.0, 0.0), (0.31, 0.0), (0.31, 0.10), (0.27, 0.15), (0.17, 0.20), (0.14, 0.23)], here, 0.9, 0, 1)
turned([(0.13, 0.20), (0.115, 0.26), (0.108, 0.50), (0.130, 0.52), (0.130, 0.56), (0.108, 0.58), (0.115, 0.84), (0.13, 0.88)], here, 0.0, 0, 2)
turned([(0.12, 0.86), (0.17, 0.90), (0.255, 0.955), (0.27, 1.00), (0.27, 1.035), (0.23, 1.05), (0.0, 1.05)], here, 1.0, 0, 3)
for k in range(6):  # the six posts of the fire box, and two closed sides
    a = k * math.pi / 3
    post = here + [0.150 * math.cos(a), 0.150 * math.sin(a), 0]
    turned([(0.0, 1.04), (0.032, 1.04), (0.032, 1.30), (0.0, 1.30)], post, 1.0, 0, 10 + k)
turned([(0.13, 1.04), (0.172, 1.04), (0.172, 1.085), (0.13, 1.085)], here, 1.0, 0, 4)
turned([(0.13, 1.255), (0.172, 1.255), (0.172, 1.30), (0.0, 1.30)], here, 1.0, 0, 5)
turned([(0.0, 1.285), (0.20, 1.285), (0.335, 1.30), (0.355, 1.33), (0.33, 1.365), (0.21, 1.42), (0.12, 1.50), (0.08, 1.56), (0.0, 1.57)], here, 1.0, 0.075, 6)
turned([(0.0, 1.55), (0.065, 1.56), (0.075, 1.59), (0.05, 1.615), (0.058, 1.64), (0.078, 1.675), (0.068, 1.715), (0.03, 1.75), (0.0, 1.775)], here, 0.0, 0, 7)
# a small oil flame in it: hardly seen by day, the one warm thing at night
flame = bpy.data.lights.new("flame", "POINT")
flame.energy, flame.color, flame.shadow_soft_size = (3.0 if light.startswith("day") else 9.0), (1.0, 0.48, 0.16), 0.022
o = s.link(bpy.data.objects.new("flame", flame))
o.location = here + [0, 0, 1.16]

# ---- moss, everywhere: cushions of real strands, thinner only where one walks
steps = np.array(PATH)


def free(x, y):
    """Not on a stepping stone, nor under the lantern."""
    near = np.min([np.hypot(x - a, y - b) for a, b in PATH], 0)
    return (near > 0.31) & (np.hypot(x - LX, y - LY) > 0.30) & (outside(x, y) > 0.03)


x, y = s.sow(330000, 1.9, 26, 0.62, 0.8, 0.8)
cushion, tuft = s.Wander(0.7, 31), s.Wander(0.14, 32)
ok = free(x, y) & (cushion(x, y) + 0.6 * tuft(x, y) > -1.3)
x, y = x[ok], y[ok]
names = [f"moss_strand_{k}_LOD1" for k in ("tall_a", "tall_b", *"abcdefghij")]
strands = s.tinted(kit.grab("moss_01", names), (0.70, 0.90), (0.62, 0.92), (0.478, 0.497))
s.plant("floor moss", s.tufts(strands, 30, 0.05, 10, 6), x, y, ground(x, y) + 0.016 * tuft(x, y) + 0.012 * cushion(x, y) - 0.004, 0.8, 1.9, None, 0.12)
rocks.moss("moss", 500000, 12.5, level, (0.8, 1.8), -0.1)
ferns = s.leaves(s.tinted(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.65, 0.9), (0.5, 0.9), (0.465, 0.495)))
x, y = s.sow(6500, 2.6, 45, 0.68, 1.2, 0.7)
ok = free(x, y) & (outside(x, y) > 0.25) & (mid(x + 70, y) > 0.35 - 0.8 * smooth(9, 15, y))
s.plant("ferns", ferns, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.35, 0.95, None, 0.2)
bush = s.leaves(s.tinted(kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]), (0.7, 0.95), (0.28, 0.5), (0.475, 0.50)))
x, y = s.sow(5200, 10.8, 70, 0.7, 2, 0.3)
ok = (outside(x, y) > 1.2) & (big(x + 60, y) > -0.35)
s.plant("bushes", bush, x[ok], y[ok], ground(x[ok], y[ok]) - 0.04, 0.8, 1.9, None, 0.1)

# ---- maples over it, dark firs behind
trees = m_.Maples(ground)
for x, y, size, k, turn in (
    (-4.6, 8.8, 2.1, m_.RED, 0.4), (4.9, 9.3, 2.2, m_.ORANGE, 2.2), (0.6, 14.6, 2.3, m_.RED, 4.0), (-9.0, 13.0, 2.6, m_.GOLD, 1.2), (6.6, 14.8, 2.5, m_.RED, 5.2),
    (-2.6, 18.5, 2.5, m_.ORANGE, 3.0), (3.2, 20.0, 2.6, m_.YELLOW, 5.0), (-10.0, 20.0, 2.8, m_.RED, 1.0), (10.5, 21.0, 2.7, m_.GOLD, 2.0), (-4.3, 3.4, 2.1, m_.ORANGE, 2.6),
):  # fmt: skip
    trees.at(x, y, size, k, turn)
n = 60
x, y = rng.uniform(-34, 34, n), rng.uniform(23, 60, n)
trees.grove(x, y, 2.2, 3.2, (0.35, 0.30, 0.20, 0.15))
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "bc"])
n = 1500
x, y = rng.uniform(-80, 80, n), rng.uniform(24, 120, n)
s.plant("firs", firs, x, y, ground(x, y) - 0.4, 0.75, 1.35, None, 0.03)

young = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD1" for k in "abc"])
x, y = rng.uniform(-60, 60, 800), rng.uniform(19, 75, 800)
s.plant("young", young, x, y, ground(x, y) - 0.1, 0.35, 1.1, None, 0.05)

# ---- their leaves: a few on the moss and the stones, some drifting on the pond
WORN = (1.0, 0.62, 0.50)
fallen = s.cut_leaves("LeafSet028", 0.075, 0.5, colour=WORN) + s.cut_leaves("LeafSet027", 0.080, 0.5, colour=(1.0, 0.52, 0.42))
tops = s.Map("tops", (rocks.over(ground(gx, gy), X0, Y0, CELL),), X0, Y0, CELL)
x, y = s.sow(15000, 1.8, 17, 0.66, 1.2)
inside = (x > X0 + 0.1) & (x < X0 + 339 * CELL) & (y < Y0 + 338 * CELL)
x, y = x[inside], y[inside]
ok = (outside(x, y) > 0.05) & (np.hypot(x - LX, y - LY) > 0.36) & (mid(x + 40, y) > -0.5 + rng.normal(0, 0.6, len(x)))
s.plant("fallen", fallen, x[ok], y[ok], tops.at(0, x[ok], y[ok]) + 0.045 + 0.012 * rng.uniform(size=ok.sum()), 0.6, 1.15, None, 0.45)
x, y = rng.uniform(-3.4, 4.2, 900), rng.uniform(4.2, 12, 900)
d = outside(x, y)
ok = (d < -0.12) & (rng.uniform(size=900) < 0.10 + 0.8 * smooth(-1.2, -0.2, d) * (small(x, y * 0.6) > 0))
s.plant("afloat", fallen, x[ok], y[ok], np.full(ok.sum(), 0.006), 0.6, 1.0, None, 0.05)

s.focus(6.8, 7.0)
s.light_up(
    light,
    ("kloofendal_43d_clear_puresky", SUN, 50, 16.0, (1, 0.88, 0.74), 2.8),
    ("qwantani_moonrise_puresky", MOON, 42, 7.0, (1, 1, 1), 0.55),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
