"""The marigold creek: a clear spring creek through a wet meadow, its banks yellow with flowers, the wood behind just in leaf.

    python scripts/dev/marigold-creek-scene.py <day|night> <out.exr> <width> <height> <samples>

The flowers are the scan of a lesser celandine, grown to a marsh marigold's size: the two are cousins, with the same
glossy yellow cups over the same round leaves.

Dropped after two tries, 2026-12-24 (sure it is not a photograph: day 97 and 96, evening 95 and 93): one flower a hundred
times over, no mud at the water's edge, white holes between the trunks.
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN, LOW = 0.95, -4.0, 31.0, 62, 58
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(9, 1), s.Wander(2.4, 2), s.Wander(0.7, 3)


def middle(y):
    return 0.2 + 1.25 * np.sin((y - 1.0) / 3.6) * smooth(1.0, 6.0, y) + 0.05 * np.maximum(0, y - 14)


def half(y):
    return 1.25 + 0.25 * np.sin(y / 1.9 + 1) - 0.25 * smooth(10, 24, y)


def beside(x, y):
    """How far a point is beyond the water's edge (below 0: in the creek)."""
    return np.abs(x - middle(y)) - half(y) - 0.28 * mid(x, y) - 0.10 * small(x, y)


def ground(x, y):
    d = beside(x, y)
    bank = 0.17 * smooth(-0.15, 0.40, d) + 0.05 * np.clip(d, 0, 3) + 0.012 * np.maximum(0, d - 4) ** 1.5
    return 0.011 * y - 0.24 * smooth(0.12, -0.9, d) + bank + 0.035 * small(x, y) + 0.11 * mid(x + 9, y) * smooth(0.2, 1.5, d) + 7 * smooth(34, 95, y) * (1 + 0.3 * big(x, 0 * y))


rocks = s.Rocks()
STONES = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
STONES += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]
for _ in range(520):
    x, y = (float(v[0]) for v in s.sow(1, 1.6, 22, 0.5))
    if float(beside(np.array(x), np.array(y))) < 0.16:
        a, n = STONES[rng.integers(13)]
        size = 0.045 + 0.62 * rng.uniform() ** 4.5
        rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * 0.22, size, rng.uniform(0, 6.3), n, tuple(rng.normal(0, 0.1, 2)))

CELL, X0, Y0 = 0.03, -4.5, 0.7
gy, gx = np.meshgrid(Y0 + np.arange(860) * CELL, X0 + np.arange(330) * CELL, indexing="ij")
solid = rocks.over(ground(gx, gy), X0, Y0, CELL)
full = 0.011 * gy + 0.02 - 9 * (np.abs(gx - middle(gy)) > half(gy) + 0.3)
level = s.run("marigold-creek", solid, X0, Y0, CELL, 0.07, 16, full, foam=0.35, thread=0.4, life=0.4, rush=(1.2, 1.1, 1.3))
water = s.water_sheet(level)
water.data.materials.append(s.water_material(level, ridge=0.0022, ripple=0.0016, tint=(0.95, 0.95, 0.86), broken=0.4, threads=0.6, painted=0.2))

pebbles = s.height_picture("ganges_river_pebbles")
x, y = s.view_grid(0.9, 150, int(1100 * fine), int(1500 * fine), 0.85, 2)
bed = smooth(0.10, -0.15, beside(x, y))
z = ground(x, y) + smooth(26, 8, y) * bed * (s.lay(pebbles, x, y, 0.9) - 0.5) * 0.045
land = s.sheet("land", x, y, z, [("bed", bed), ("silt", 0.6 * mid(x * 1.6, y * 0.7 + 30) + 0.7 * small(x, y * 0.6 + 8))])
p = s.Paint("land")
soil = p.mix(1.0, p.mix(0.5, p.scan("brown_mud_02", "diff", 1.6), p.scan("leafy_grass", "diff", 2.0)), (0.30, 0.31, 0.17, 1), "MULTIPLY")
stones = p.mix(p.step(p.number("silt"), -0.3, 0.5), p.tone(p.scan("ganges_river_pebbles", "diff", 0.9), 0.8, 0.62), p.tone(p.scan("river_small_rocks", "diff", 1.7), 0.9, 0.7))
stones = p.mix(p.step(p.number("silt"), 0.55, 1.1, 0, 0.85), stones, p.tone(p.scan("brown_mud_02", "diff", 1.3), 0.9, 0.55))  # mud settles where the water is slow
p.put(p.mix(p.step(p.number("bed"), 0.35, 0.7), soil, stones), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.9
s.wetted(p, level, (0.66, 0.62, 0.40), 0.5)
land.data.materials.append(p.m)
for m in rocks.materials:
    q = s.Paint("", m)
    q.put(q.tone(q.current("Base Color"), 0.6, 0.75), q.body.inputs["Base Color"])
    s.grained(q)
    s.mossy(q, 0.28, tint=(0.62, 0.60, 0.40))
    s.wetted(q, level, (0.66, 0.62, 0.40), 0.5)


# ---- the flowers, in cushions along the water, fewer the farther from it
def spread(name, objects, n, near, far, low, high, where, lean=0.18, sink=0.01, extra=2.0):
    x, y = s.sow(n, near, far, 0.8, extra, 0.55)
    d = beside(x, y)
    ok = rng.uniform(size=n) < where(x, y, d)
    s.plant(name, objects, x[ok], y[ok], ground(x[ok], y[ok]) - sink, low, high, None, lean)


FULL = [f"celandine_01_{k}_LOD0" for k in "cd"]
flowers = s.leaves(s.tinted(kit.grab("celandine_01", FULL), (0.90, 1.10), (0.70, 1.05), (0.490, 0.506)))
greens = s.leaves(s.tinted(kit.grab("celandine_01", [f"celandine_01_{k}_LOD0" for k in "abe"]), (0.75, 1.05), (0.55, 1.0), (0.480, 0.508)))
faded = s.leaves(s.tinted(kit.grab("celandine_01", [f"celandine_01_{k}_LOD0" for k in "abe"]), 0.75, 0.6, 0.42))
clump, patch = s.Wander(0.62, 12), s.Wander(2.9, 13)


def cushion(x, y, d):
    """Tussocks: thick here, gone there, and fewer the drier the ground."""
    return smooth(0.0, 0.7, 0.9 * clump(x, y) + 1.0 * patch(x, y) + 0.45 - 0.62 * np.maximum(d, 0)) * (d > -0.16)


grown = lambda x, y: 0.62 + 0.38 * smooth(-1.0, 1.3, clump(x, y) + patch(x, y))  # noqa: E731


def tussocks(name, objects, n, far, low, high, share):
    x, y = s.sow(n, 1.4, far, 0.8, 2.0, 0.55)
    d = beside(x, y)
    ok = rng.uniform(size=n) < share * cushion(x, y, d)
    x, y = x[ok], y[ok]
    for part in range(5):  # each tussock as tall as its own ground lets it
        size = grown(x, y)
        own = (size * 5 - 3.1).clip(0, 1.89) // 0.38 == part
        k = 0.66 + 0.085 * part
        s.plant(f"{name} {part}", objects, x[own], y[own], ground(x[own], y[own]) - 0.015, low * k, high * k, None, 0.30)


tussocks("marigolds", flowers, 60000, 34, 1.0, 2.4, 0.55)
tussocks("marigold leaves", greens, 60000, 30, 0.9, 2.1, 0.70)
tussocks("faded", faded, 60000, 20, 0.9, 2.2, 0.07)
grass = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_b", "mid_c")]), (0.85, 1.15), (0.6, 1.1), (0.478, 0.505)))
straw = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c")]), 0.55, 1.1, 0.44))  # last year's
herbs = s.leaves(s.tinted(kit.grab("nettle_plant", [f"nettle_plant_{k}_LOD0" for k in ("tall_a", "tall_b", "medium_a")]) + kit.grab("periwinkle_plant", [f"periwinkle_plant_0{k}_LOD0" for k in (3, 4, 5)]), (0.8, 1.05), (0.6, 1.0), (0.48, 0.505)))
weeds = s.leaves(s.tinted(kit.grab("weed_plant_02", [f"weed_plant_02_{k}_LOD0" for k in "abc"]), (0.8, 1.0), (0.6, 0.95), 0.495))
spread("grass", grass, 120000, 1.3, 60, 0.6, 1.7, lambda x, y, d: (d > -0.05) * (0.45 + 0.55 * smooth(0.4, 2.2, d)), 0.28)
spread("tall grass", grass, 22000, 2.5, 50, 1.4, 2.6, lambda x, y, d: (d > 0.0) * smooth(-0.1, 0.9, mid(x + 40, y)) * 0.6, 0.3)
spread("straw", straw, 30000, 1.6, 40, 0.8, 2.0, lambda x, y, d: (d > -0.04) * smooth(0.0, 1.2, mid(x + 21, y + 5)) * 0.5, 0.6)
spread("herbs", herbs, 22000, 1.8, 30, 0.8, 1.9, lambda x, y, d: (d > 0.10) * smooth(0.1, 1.1, mid(x + 63, y + 9)) * 0.6, 0.2)
spread("weeds", weeds, 24000, 1.5, 16, 0.7, 1.6, lambda x, y, d: (d > -0.02) * (d < 0.8) * 0.4, 0.2)
# what lies on the wet edge: dead leaves, twigs, small stones
x, y = s.sow(26000, 1.4, 14, 0.8, 1.0)
d = beside(x, y)
ok = (d > -0.12) & (d < 0.9)
s.litter("edge", lambda x, y: ground(x, y) + 0.004, x[ok], y[ok], 0.5, 0.06, 0.12)

# ---- the edge of the wood, in its first leaves, and firs standing dark among them
young = s.leaves(s.tinted(kit.grab("tree_small_02", ["tree_small_02_LOD0"]), (0.95, 1.15), (0.95, 1.25), (0.488, 0.505)))
tall = s.leaves(s.tinted(kit.grab("jacaranda_tree", ["jacaranda_tree_LOD1"]), (0.85, 1.05), (0.75, 1.1), (0.488, 0.505)))
firs = s.leaves(s.tinted(kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD0" for k in "ab"]), (0.8, 1.0), (0.6, 0.85), 0.5))
bush = s.leaves(s.tinted(kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]), (0.8, 1.0), (0.7, 1.0), (0.48, 0.50)))
n = 1100
x, y = rng.uniform(-90, 90, n), 17 + 100 * rng.uniform(0, 1, n) ** 0.8
open_ = np.abs(x - middle(y)) > 6.5 + 0.10 * (y - 17) + 3 * big(x, y)
ok = (open_ | (y > 64 + 6 * big(x, 0 * y))) & (np.abs(x) < y * 0.9 + 8) & (y > 23 - 0.35 * np.abs(x))  # it closes in the distance
kind = rng.uniform(size=n) < 0.24
great = ok & (rng.uniform(size=n) < 0.16) & (y > 25)
s.plant("great trees", tall, x[great], y[great], ground(x[great], y[great]) - 0.2, 0.45, 0.85, None, 0.05)
s.plant("wood", young, x[ok & ~kind], y[ok & ~kind], ground(x[ok & ~kind], y[ok & ~kind]) - 0.2, 1.4, 3.0, None, 0.05)
s.plant("firs", firs, x[ok & kind], y[ok & kind], ground(x[ok & kind], y[ok & kind]) - 0.1, 0.9, 1.9, None, 0.02)
spread("bushes", bush, 12000, 15, 100, 0.8, 3.6, lambda x, y, d: (d > 2.5) * smooth(-0.6, 0.6, mid(x + 60, y) + (y - 24) / 14) * 0.8, 0.15, 0.04)

x, y = rng.uniform(-5, 7, 5000), rng.uniform(26.5, 62, 5000)  # beyond its last bend the creek is gone behind sedge and young bushes
low_ = rng.uniform(size=5000) < 0.12
s.plant("last bend", grass, x[~low_], y[~low_], ground(x[~low_], y[~low_]) - 0.02, 1.4, 3.2, None, 0.2)
s.plant("last bushes", bush, x[low_], y[low_], ground(x[low_], y[low_]) - 0.04, 0.8, 2.6, None, 0.15)

s.focus(4.6, 3.2)
s.light_up(
    light,
    ("kloofendal_48d_partly_cloudy_puresky", SUN, 38, 12.0, (1, 0.90, 0.74), 1.7),
    ("kloppenheim_06_puresky", LOW, 8, 3.2, (1, 0.62, 0.26), 0.30, (0.72, 0.95, 1.12)),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
