"""Blue ridges: the Great Smoky Mountains from their highest top (US Geological Survey, public domain), forest ridge
behind forest ridge to the edge of sight, with scanned firs, pines and heath (Poly Haven, CC0). The mist between the
ridges moves, so the site draws it.

    python scripts/dev/heights-land.py smokies 35.5629 -83.4985
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium shrub_02 grass_medium_01 grass_medium_02
    python scripts/dev/places/assets.py 4k aerial_grass_rock marble_cliff_01 marble_cliff_05 snow_02 qwantani_sunrise_puresky rosendal_park_sunset_puresky
    for l in day night; do python scripts/dev/blue-ridges-scene.py $l /tmp/$l.exr 2560 1600 128; done
    python scripts/dev/heights-night.py /tmp/night.exr /tmp/stars.exr -3.5 14 1 1 0.22 172 30
    PLACE_DUSK=1 python scripts/dev/places/plate.py blue-ridges /tmp/day.exr /tmp/stars.exr 70 -3.5 14 1.3 0.42
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 70.0, -3.5, 14.0  # a long lens from well above the trees lays ridge on ridge
kit.start()
land = h.Land("smokies", 0, 0, 276)
print("feet", land.foot, "m above the sea")
paint = h.stone_paint("forest floor", 120, (0.3, 0.3), (0.9, 0.95, 1.0), green=("aerial_grass_rock", 60, (0.8, 0.13), (0.72, 1.0, 0.70)))
all_green = lambda x, y, z, flat: np.ones(z.shape)  # noqa: E731
h.mountains(land, "ridges", 110, 20000, HALF, paint, eye=EYE, rows=2600, cols=1400, rock=((2.0, "aerial_grass_rock", 130),), green=all_green, raw=1)
# beyond the last planted tree, the treetops are a scan's relief: at this distance a crown is less than a dot
h.mountains(land, "far ridges", 20000, 50000, HALF, paint, eye=EYE, rows=1100, cols=1500, rock=((16, "aerial_rocks_04", 900), (10, "aerial_grass_rock", 260)), green=all_green, raw=1)

mix = [4, 4, 4, 1, 1, 1]
wood = lambda x, y, z: np.clip(0.97 + 0.16 * np.minimum(patches(x, y, 120, 2) + 1.1, 0), 0.2, 0.97)  # noqa: E731
if h.ONLY != "land":
    # spruce, fir, pine and the grayer dead among them; crown against crown to the edge of sight
    greens = ((0.75, 0.60, (0.80, 0.98, 0.80)), (0.60, 0.46, (0.86, 1.0, 0.90)), (0.85, 0.78, (0.94, 1.0, 0.68)), (0.66, 0.66, (0.98, 0.98, 0.76)))
    h.slim(h.grow(land, "near firs", h.varied(h.wild(h.conifers(0, ("fir",)), 1), greens), [1, 1, 1], 130, 420, 4.8, 0.6, 1.5, HALF, EYE, wood), 0.65, 0.95)
    h.slim(h.grow(land, "firs", h.varied(h.wild(h.conifers(1), 2), greens), [4] * 6 + [1] * 6, 420, 1500, 5.0, 0.6, 1.5, HALF, EYE, wood), 0.65, 0.95)
    far = h.varied(h.wild(h.conifers(2), 4, 1), greens)
    mix = [12, 12, 12, 12, 1] * 3 + [3, 3, 3, 3, 1] * 3
    h.slim(h.grow(land, "far firs", far, mix, 1500, 6000, 6.0, 0.7, 1.6, HALF, EYE, wood), 0.7, 1.0)
    h.grow(land, "farther firs", far, mix, 6000, 12000, 9.0, 0.9, 1.9, HALF, EYE, wood)
    h.grow(land, "farthest firs", far, mix, 12000, 20000, 15, 1.3, 2.6, HALF, EYE, wood)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 50, 1.5, 0.02, (1, 0.6, 0.45), 0.42)
else:
    kit.sky("qwantani_sunrise_puresky", 48, 9, 5.0, (1, 0.72, 0.46), 0.4)
h.shoot(EYE, PITCH, HALF, clear=True)
