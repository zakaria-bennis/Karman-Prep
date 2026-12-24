"""The marigold creek: a clear spring creek through a wet meadow, its banks yellow with flowers, the wood behind just in leaf.

    python scripts/dev/marigold-creek-scene.py <day|night> <out.exr> <width> <height> <samples>

The flowers are the scan of a lesser celandine, grown to a marsh marigold's size: the two are cousins, with the same
glossy yellow cups over the same round leaves.
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN, MOON = 0.95, -4.0, 31.0, 62, -20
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
    return 0.011 * y - 0.24 * smooth(0.12, -0.9, d) + bank + 0.03 * small(x, y) + 0.07 * mid(x + 9, y) * smooth(0.2, 1.5, d)


rocks = s.Rocks()
STONES = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
STONES += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]
for _ in range(150):
    x, y = (float(v[0]) for v in s.sow(1, 1.6, 22, 0.5))
    if float(beside(np.array(x), np.array(y))) < 0.05:
        a, n = STONES[rng.integers(13)]
        size = 0.07 + 0.42 * rng.uniform() ** 2.6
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
land = s.sheet("land", x, y, z, [("bed", bed)])
p = s.Paint("land")
soil = p.mix(1.0, p.mix(0.5, p.scan("brown_mud_02", "diff", 1.6), p.scan("leafy_grass", "diff", 2.0)), (0.30, 0.31, 0.17, 1), "MULTIPLY")
p.put(p.mix(p.step(p.number("bed"), 0.35, 0.7), soil, p.tone(p.scan("ganges_river_pebbles", "diff", 0.9), 1.0, 0.72)), p.body.inputs["Base Color"])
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
flowers = s.leaves(s.tinted(kit.grab("celandine_01", FULL), (0.95, 1.10), (0.85, 1.05), (0.496, 0.504)))
greens = s.leaves(s.tinted(kit.grab("celandine_01", [f"celandine_01_{k}_LOD0" for k in "abe"]), (0.85, 1.05), (0.75, 1.0), (0.49, 0.505)))
clump, patch = s.Wander(0.9, 12), s.Wander(3.4, 13)
cushion = lambda x, y, d: smooth(-0.35, 0.5, clump(x, y) + 0.7 * patch(x, y) + 0.9 - 0.55 * np.maximum(d, 0)) * (d > -0.06)  # noqa: E731
spread("marigolds", flowers, 60000, 1.4, 34, 1.25, 2.3, lambda x, y, d: 0.75 * cushion(x, y, d))
spread("marigold leaves", greens, 60000, 1.4, 30, 1.3, 2.4, lambda x, y, d: 0.8 * cushion(x, y, d))
grass = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_b", "mid_c")]), (0.95, 1.2), (0.75, 1.1), (0.485, 0.505)))
spread("grass", grass, 120000, 1.3, 60, 0.7, 1.5, lambda x, y, d: (d > 0.0) * (0.35 + 0.65 * smooth(0.4, 2.2, d)))
spread("tall grass", grass, 16000, 4, 50, 1.4, 2.4, lambda x, y, d: (d > 0.05) * (big(x + 40, y) > 0.1), 0.25)

# ---- the edge of the wood, in its first leaves, and firs standing dark among them
young = s.leaves(s.tinted(kit.grab("tree_small_02", ["tree_small_02_LOD0"]) + kit.grab("island_tree_02", ["island_tree_02_LOD0"]), (0.95, 1.15), (0.95, 1.25), (0.488, 0.505)))
firs = s.leaves(s.tinted(kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD0" for k in "ab"]), (0.8, 1.0), (0.6, 0.85), 0.5))
bush = s.leaves(s.tinted(kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]), (0.8, 1.0), (0.7, 1.0), (0.48, 0.50)))
n = 640
x, y = rng.uniform(-90, 90, n), rng.uniform(17, 110, n)
open_ = np.abs(x - middle(y)) > 4.5 + 0.10 * (y - 17) + 3 * big(x, y)
ok = (open_ | (y > 74 + 6 * big(x, 0 * y))) & (np.abs(x) < y * 0.9 + 8) & (y > 23 - 0.35 * np.abs(x))  # it closes in the distance
kind = rng.uniform(size=n) < 0.30
s.plant("wood", young, x[ok & ~kind], y[ok & ~kind], ground(x[ok & ~kind], y[ok & ~kind]) - 0.2, 1.4, 3.0, None, 0.05)
s.plant("firs", firs, x[ok & kind], y[ok & kind], ground(x[ok & kind], y[ok & kind]) - 0.1, 0.9, 1.9, None, 0.02)
spread("bushes", bush, 5000, 13, 80, 0.8, 2.4, lambda x, y, d: (d > 2.5) * (big(x + 60, y) > 0.2) * 0.8, 0.1, 0.04)

s.focus(5.0, 6.3)
s.light_up(
    light,
    ("kloofendal_48d_partly_cloudy_puresky", SUN, 38, 12.0, (1, 0.90, 0.74), 1.7),
    ("qwantani_moonrise_puresky", MOON, 26, 7.0, (0.94, 0.97, 1), 0.7),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
