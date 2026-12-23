"""Lone volcano: Mount Hood in Oregon from the west (US Geological Survey, 3 m, public domain), standing alone over
its forests, with scanned rock, snow, firs, heath and flowers (Poly Haven, CC0).

    python scripts/dev/heights-land.py hood 45.3735 -121.6959 15 6
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium grass_medium_01 grass_medium_02 periwinkle_plant wild_rooibos_bush
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 aerial_grass_rock gray_rocks aerial_rocks_04 wasteland_clouds_puresky kloppenheim_02_puresky
    for l in day night; do python scripts/dev/lone-volcano-scene.py $l /tmp/$l.exr 1920 1200 40; done
    python scripts/dev/heights-night.py /tmp/night.exr /tmp/night2.exr 1.5 28 1.9 0.42
    python scripts/dev/places/plate.py lone-volcano /tmp/day.exr /tmp/night2.exr 1.8 1.5 28 1.65 1.4
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 1.8, 1.5, 28.0
kit.start()
a, b = math.radians(267), math.radians(87)


def rolling(x, y, z):
    return z + (1 - smooth(100, 400, y)) * (0.4 * patches(x, y, 26, 3) + 0.12 * patches(x, y, 7, 4)) * smooth(0, 20, np.hypot(x, y))


land = h.Land("hood", 7000 * math.sin(a) + 60 * math.sin(b) + 80 * math.cos(b), 7000 * math.cos(a) + 60 * math.cos(b) - 80 * math.sin(b), 87, change=rolling)
print("feet", land.foot, "m above the sea")


def snow(x, y, z, flat):
    """Glaciers and old snow, more of it the higher it is."""
    up = land.above(z) + 90 * patches(x, y, 700, 1) + 60 * patches(x, y, 180, 2)
    lie = np.interp(flat, [0.45, 0.65, 0.80, 0.93], [-14, -6, -0.5, 2.0])
    return lie + np.interp(up, [1900, 2150, 2500, 3100], [-16, -5.5, 0.5, 4.5])


def tree_line(x, y, z):
    return 1 - smooth(1560, 1880, land.above(z) + 70 * patches(x, y, 260, 5) + 45 * patches(x, y, 80, 6))


def green(x, y, z, flat):
    return smooth(0.62, 0.86, flat) * (1 - smooth(1750, 2150, land.above(z) + 80 * patches(x, y, 200, 6)))


paint = h.stone_paint("lava", 110, (0.40, 0.36), (1.0, 0.93, 0.88), loose=("gray_rocks", 30, (0.30, 0.56), (1.0, 0.95, 0.90)), green=("aerial_grass_rock", 40, (0.7, 0.42), (0.92, 1.0, 0.70)))
rock = ((9, "marble_cliff_03", 340), (5, "marble_cliff_01", 190), (5.0, "marble_cliff_05", 110), (2.4, "marble_cliff_05", 44))
h.mountains(land, "volcano", 240, 10500, HALF, paint, rows=2700, cols=1750, rock=rock, snow=snow, green=green, raw=0.05, face=-0.05)

# ---- the slope we stand on: heath, grass and flowers
h.ground(land, "slope", 270, HALF, "aerial_grass_rock", 15, (0.7, 0.26), (0.85, 1.0, 0.72), 0.4)
blades = h.grasses()
h.recolour(blades, 0.85, 1.7, (0.94, 1.0, 0.74))
flowers = h.whole("periwinkle_plant")
h.recolour(flowers, 1.25, 1.5)
heath = h.whole("wild_rooibos_bush")
h.recolour(heath, 0.8, 0.9, (0.85, 1.0, 0.75))
tufts = lambda x, y, z: np.clip(0.62 + 0.3 * patches(x, y, 8, 7), 0.05, 1)  # noqa: E731
bright = lambda x, y, z: smooth(0.0, 1.3, patches(x, y, 16, 8)) * 0.95  # noqa: E731
h.grow(land, "grass", blades, [1] * len(blades), 3, 60, 0.18, 0.7, 1.7, HALF, EYE, tufts, 0.4, 0.03, 0.1)
h.grow(land, "grass far", blades, [1] * len(blades), 60, 265, 0.5, 1.1, 2.4, HALF, EYE, tufts, 0.5, 0.03, 0.1)
h.grow(land, "flowers", flowers, [1] * len(flowers), 3, 60, 0.36, 0.8, 1.5, HALF, EYE, bright, 0.4, 0.02, 0.1)
h.grow(land, "flowers far", flowers, [1] * len(flowers), 60, 240, 0.8, 1.3, 2.4, HALF, EYE, bright, 0.4, 0.02, 0.1)
h.grow(land, "heath", heath, [1] * len(heath), 3, 240, 1.0, 0.7, 1.7, HALF, EYE, lambda x, y, z: smooth(0.1, 1.2, patches(x, y, 13, 9)) * 0.8, 0.5, 0.06, 0.1)
stones = h.boulders(0.25, 0.62, (1.0, 0.95, 0.92))
h.grow(land, "stones", stones, [1] * len(stones), 5, 200, 4.0, 0.2, 1.4, HALF, EYE, lambda x, y, z: smooth(0.5, 2.0, patches(x, y, 24, 10)) * 0.6, 1, 0.1, 0.3)
for k, (x, y, size, turn) in enumerate(((-4.2, 8.5, 1.5, 0.4), (-6.4, 12.5, 2.6, 2.2), (5.6, 10.0, 1.9, 5.0), (4.0, 7.6, 0.6, 3.1), (9.5, 19, 2.9, 0.9))):
    h.put(stones[k % len(stones)], x, y, land.at(x, y) - size * 0.16, size, turn, (0.05, 0.08))

if h.ONLY != "land":
    small = [o for o in h.whole("fir_sapling_medium") if o.name[:-5].endswith(("m_a", "m_b", "m_c"))]
    sides = lambda x, y, z: 0.6 * smooth(0.30, 0.55, np.abs(x) / y) * smooth(-0.6, 0.8, patches(x, y, 30, 11))  # noqa: E731
    h.grow(land, "young firs", small, [1] * len(small), 14, 130, 4.5, 0.4, 1.0, HALF, EYE, sides, 8, 0.15)
    mix = [4, 4, 4, 1, 1, 1]
    # the slope we stand on is open; the forest begins below it
    clear = lambda x, y, z: np.maximum(smooth(330, 480, y), smooth(-35, -70, z)) + 0.5 * smooth(0.40, 0.55, x / y)  # noqa: E731
    wood = lambda x, y, z: np.clip(np.minimum(clear(x, y, z), 1) * tree_line(x, y, z) * (0.95 + 0.22 * np.minimum(patches(x, y, 90, 12) + 0.6, 0)), 0, 0.97)  # noqa: E731
    h.grow(land, "firs", h.conifers(1), mix, 130, 650, 6.5, 0.7, 1.6, HALF, EYE, wood)
    far = h.conifers(2)
    h.grow(land, "far firs", far, mix, 650, 3200, 7.5, 0.8, 1.7, HALF, EYE, wood)
    h.grow(land, "farthest firs", far, mix, 3200, 8000, 11, 1.0, 2.0, HALF, EYE, wood)

if h.light == "night":
    kit.sky("kloppenheim_02_puresky", 100, 26, 1.3, (0.62, 0.76, 1), 0.4)
else:
    kit.sky("wasteland_clouds_puresky", 98, 13, 6.0, (1, 0.76, 0.50), 0.62)
h.shoot(EYE, PITCH, HALF)
