"""The island lake: the Narrows of Lake George, New York, from a granite slab under a pine. Measured land (US Geological
Survey, public domain); scanned rock and trees (Poly Haven, CC0). public/places/island-lake/CREDITS.md

    for l in day night; do python scripts/dev/island-lake-scene.py $l /tmp/island/$l.exr 1920 1200 48; done
    python scripts/dev/lakes-plate.py island-lake /tmp/island eye=3.4 pitch=2.5 half=33 stars=1.5
"""
import importlib
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
kit, rng, Paint = lakes.kit, lakes.rng, lakes.Paint
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 3.4, 2.5, 33.0

source = lakes.usgs("n44w074", -73.75, 43.45, -73.45, 43.72)
land = lakes.Land(source, 43.57016, -73.59958, 27, 97.0, 8200, 11500, near=60, cell=7, shape=lambda z, x, y: np.where(z < 0.25, -30, z * np.where(y < 2500, 1.25, 1.1)))
land.woods(900, steep=52, clumps=0.12, fade=300)
low = ((0.010, 0.012, 0.006), (0.034, 0.034, 0.018))
lakes.hills(land, 70, 11000, 0.76, fine, 0.4, 1700, 1300).data.materials.append(lakes.range_paint(0.42, (1.0, 0.98, 0.94), low=low))
pick = [2, 2, 2, 3, 3, 3]
lakes.grow("islands", land, lakes.trees(1), pick, 90, 1100, 5.0, 0.6, 1.25, EYE, 0.75, most=0.9, full=4)
far = lakes.trees(2)
lakes.grow("shores", land, far, pick, 1100, 3600, 6.4, 0.7, 1.3, EYE, 0.75, most=0.95, full=4)
lakes.grow("hills", land, far, pick, 3600, 9500, 12.0, 0.9, 1.7, EYE, 0.75, most=0.95, full=4)

TEA = dict(
    left=((0.0, (1.0, 1.0, 1.0)), (0.06, (0.62, 0.62, 0.42)), (0.2, (0.16, 0.17, 0.09)), (0.5, 0.0), (1.0, 0.0)),
    own=((0.0, 0.0), (0.06, (0.006, 0.010, 0.006)), (0.2, (0.006, 0.018, 0.013)), (0.5, (0.004, 0.014, 0.014)), (1.0, (0.003, 0.012, 0.014))),
)
# where one stands: slabs of rock going down into the water
slabs = lakes.rocks("coast_land_rocks_02", "coast_land_rocks_03")
round_ones = lakes.rocks("boulder_01", "namaqualand_boulder_04", "namaqualand_boulder_06", "rock_07", "rock_09")
lakes.tone(slabs, 0.35, 0.62, (0.98, 1.0, 1.03))
lakes.tone(round_ones, 0.35, 0.60, (0.98, 1.0, 1.03))
for o in slabs + round_ones:
    for m in o.data.materials:
        if m and not m.get("wet"):
            m["wet"] = True
            lakes.wetted(Paint("", m), look=TEA, colour=1.0, value=1.0)
for k, x, y, z, size, turn, lean in (
    (0, -3.4, 8.2, -0.75, 9.5, 0.35, (0.04, 0.10)), (1, 3.6, 7.6, -1.10, 8.5, 2.9, (0.05, -0.06)), (0, 9.4, 12.6, -1.05, 10.0, 1.9, (0.0, 0.02)), (1, -10.2, 13.5, -0.80, 11.0, 4.0, (0.03, 0.05)),
):  # fmt: skip
    lakes.place(slabs[k], x, y, z, size, turn, lean)
for k, x, y, z, size, turn in ((0, -7.6, 18.5, -0.55, 2.0, 0.4), (1, 7.4, 21.0, -0.6, 1.9, 2.0), (2, 1.5, 15.5, -0.30, 0.9, 4.4), (0, 12.8, 27.0, -0.8, 2.7, 1.1), (3, -1.2, 12.4, -0.12, 0.5, 0.0), (4, 3.4, 13.4, -0.1, 0.45, 3.0)):
    lakes.place(round_ones[k], x, y, z, size, turn)
pines = lakes.trees(0, ("pine",), "c") + lakes.trees(1, ("pine",), "ab") + lakes.trees(0, ("fir",), "a")
lakes.place(pines[0], -8.6, 10.6, 0.5, 0.62, 2.2, (0.02, 0.10))
lakes.place(pines[1], -13.5, 17.5, 0.5, 0.70, 0.7, (0.0, 0.04))
lakes.place(pines[3], 12.8, 16.0, 0.2, 0.45, 0.7, (0.0, -0.03))

lakes.deep(lakes.plain("floor", (0.12, 0.11, 0.08), look=TEA), 12000, -3.2)
lakes.lake(waves=((2.7, 0.3, 0.0018), (9.0, -0.4, 0.0018), (43.0, 0.15, 0.0010)), rough=(0.010, 0.050), calm=0.52, gust=1.8, streak=(300, 90), far=12000)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 100, 30, 1.2, (0.64, 0.77, 1), 0.28)
else:
    kit.sky("qwantani_sunset_puresky", -31, 9, 5.0, (1, 0.70, 0.42), 0.62)
kit.render(*picture, EYE, PITCH, HALF)
lakes.memory()
