"""The larch lake: Colchuck Lake under Dragontail Peak and its glacier, Washington, on an October morning when the larches are
gold, and under the moon. Measured land (US Geological Survey, 1 m, public domain); scanned stones and trees (Poly Haven,
CC0). public/places/larch-lake/CREDITS.md

    for l in day night; do python scripts/dev/larch-lake-scene.py $l /tmp/larch/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py larch-lake /tmp/larch eye=4.2 pitch=6.5 half=33 day=1.7 night=1.7 swell=0.03 sky=29450760:0:1:0.6 stars=47.5:200:21:0.045:-95
"""
import importlib
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import map_coordinates

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_shore as shore  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_trees  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 4.2, 6.5, 33.0
DAY = 1.7, "29450760:0:1:0.6"  # as for lakes-plate.py: the water shows it


def lake(z, x, y):
    return lakes.drowned(z, (z < 0.5) | ((y < 60) & (np.abs(x) < 60)), 3, 0.7)


# a laser scan of the peaks, every rib and gully as it is
box = -120.90, 47.44, -120.79, 47.51
scan, west, north, step = lakes.lidar("WA_EasternCascades_2019_B19", "10_x66y527+10_x66y526+10_x67y527+10_x67y526", *box)
wide, w, n, coarse = lakes.usgs("n48w121", -120.93, 47.42, -120.76, 47.53)  # 10 m land where the scan ends
row, column = np.meshgrid(np.arange(scan.shape[0]), np.arange(scan.shape[1]), indexing="ij")
back = map_coordinates(wide, [(n - north + (row + 0.5) * step) / coarse - 0.5, (west - w + (column + 0.5) * step) / coarse - 0.5], order=1)
source = np.where(np.isnan(scan), back, scan), west, north, step
land = lakes.Land(source, 47.4975, -120.8330, 200, 1694.8, 4300, 5600, near=-60, cell=3, shape=lake)
land.snows(640, spread=500, steep=44, more=-0.04)
land.woods(330, steep=40, clumps=0.30, fade=170)
groups = lakes.soft(land.z.shape, (24, 9, 4), 21)
land.wood *= np.clip(0.80 + 1.2 * groups, 0.1, 1)
land.scree = np.clip(0.55 + (land.z - 120) / 300 + 0.25 * land.patchy, 0, 1)
HEATH = (0.50, 0.46, (0.92, 0.84, 0.62), (0.86, 0.60, 0.48))  # straw, and blueberry gone red in patches
paint = lakes.range_paint(0.50, (1.00, 0.98, 0.96), grass=HEATH, scale=0.30, shore=False, wet=0.4, under=True, bare=(0.55, 0.90), rock="marble_cliff_04", low=((0.016, 0.013, 0.006), (0.060, 0.042, 0.018)))
lakes.hills(land, 40, 5500, 0.76, fine, 0.12, 2400, 2700, blocks=((52, 5.5), (21, 3.0), (9, 1.4))).data.materials.append(paint)
firs = lakes_trees.clothed(lakes.trees(2), 2, 1)
larches = lakes_trees.clothed(lakes.trees(2, ("pine",)), 2, 4)
lakes.tone(firs, 0.9, 0.85, (0.80, 1.0, 0.86))
lakes.tone(larches, 1.0, 2.7, (1.25, 0.78, 0.20))  # what is green in the needles is gone, the gold is left
lakes.grow("firs", land, firs, [3] * 6 + [1] * 6, 60, 2600, 4.6, 0.25, 0.95, EYE, 0.75, shrink=800, most=0.62, full=5)
lakes.grow("larches", land, larches, [1] * 6, 60, 3000, 5.6, 0.25, 0.75, EYE, 0.75, shrink=1100, most=0.50, full=5)
drop = lakes.rocks("namaqualand_boulder_02", "namaqualand_boulder_04", "coast_rocks_05")
lakes.tone(drop, 0.3, 0.9, (1.0, 1.0, 1.02))
n = 5200
y = 60 + 1500 * rng.uniform(size=n) ** 1.4
x = rng.uniform(-0.75, 0.75, n) * y
h = land.at(land.z, x, y)
keep = h > rng.uniform(0.3, 9, n)
x, y, h = x[keep], y[keep], h[keep]
size = 0.7 + 8 * rng.uniform(size=len(x)) ** 5
kit.scatter("talus", drop, np.stack([x, y, h - size * 0.2], -1), size, [1] * len(drop), 0.25)

#: a glacier's flour in clear water: the stones stay in sight for a long way, then turquoise
FLOUR = dict(left=lakes.TURQUOISE["left"], own=((0.0, 0.0), (0.05, (0.010, 0.038, 0.046)), (0.16, (0.020, 0.120, 0.160)), (0.40, (0.016, 0.130, 0.200)), (1.0, (0.008, 0.070, 0.130))))
beach = shore.Beach(15.0, FLOUR, open_=5.5, over=9.0, out=11.0, dry=0.10, falls=(0.050, 0.0012), fine=fine, tint=(1.05, 1.0, 0.94))
beach.strew("cobbles", beach.small, 4200, 0.07, 0.30, 2.5, 7, 60, 0.12)
beach.strew("stones", beach.small + beach.big, 520, 0.30, 0.95, 2.4, 9, 70, 0.16)
beach.boulders((
    (-8.2, 19.0, 3.1, 0.4), (-13.8, 26.0, 4.2, 2.0), (-4.8, 16.5, 1.0, 1.2), (-5.6, 27.5, 1.9, 3.0),
    (9.6, 21.0, 2.7, 5.1), (15.8, 30.0, 4.6, 0.9), (5.4, 15.0, 0.8, 2.2), (6.2, 30.5, 1.7, 4.0),
    (1.2, 36.0, 1.6, 0.3), (-21.5, 44.0, 4.0, 1.0), (24.5, 47.0, 3.8, 3.3), (-0.4, 19.4, 0.7, 1.9),
))  # fmt: skip
# two larches stand in the picture, close enough to see their needles
near = lakes_trees.clothed(lakes.trees(1, ("pine",), "ac"), 1, 8)
lakes.tone(near, 1.0, 2.7, (1.25, 0.78, 0.20))
lakes.place(near[0], -13.2, 21.0, 0.9, 0.62, 0.7, (0.0, 0.04))
lakes.place(near[1], 15.6, 23.5, 0.9, 0.50, 2.1, (0.0, -0.03))

water.still(EYE, HALF, 16, wind=0.0016, shortest=0.10, longest=2.2, breath=35.0, calm=0.12)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", 95, 34, 2.4, (0.90, 0.95, 1.0), 0.25)
    import lakes_survey as survey

    survey.night_air(-95)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 98, 21, 7.0, (1, 0.86, 0.70), 0.7)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene  # so many scanned things: their pictures at half size, or the memory runs out
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
