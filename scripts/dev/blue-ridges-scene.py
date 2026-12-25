"""Blue ridges: the Great Smoky Mountains from their highest top (US Geological Survey, public domain), forest ridge
behind forest ridge to the edge of sight, with scanned firs, pines and heath (Poly Haven, CC0). The mist between the
ridges moves, so the site draws it.

    python scripts/dev/heights-land.py smokies 35.5629 -83.4985
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium shrub_02 grass_medium_01 grass_medium_02
    python scripts/dev/places/assets.py 4k aerial_grass_rock marble_cliff_01 marble_cliff_05 snow_02 qwantani_sunrise_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/blue-ridges-scene.py $l /tmp/$l.exr 2560 1600 72; done
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/d.exr <16k>/qwantani_sunrise_puresky.hdr -3.5 14 60 7 0.17 1.12,0.93,1.02 0.6
    python scripts/dev/heights-sky.py /tmp/night.exr /tmp/n.exr <16k>/qwantani_dusk_2_puresky.hdr -3.5 14 86 5 0.16 1,1,1 0.6
    PLACE_DUSK=1 python scripts/dev/places/plate.py blue-ridges /tmp/d.exr /tmp/n.exr 70 -3.5 14 2.8 0.6
    python scripts/dev/places/sky.py blue-ridges qwantani_dusk_2_puresky night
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
paint = h.stone_paint("forest floor", 120, (0.3, 0.3), (0.9, 0.95, 1.0), green=("aerial_grass_rock", 60, (0.8, 0.07), (0.78, 1.0, 0.66)))
distant = h.stone_paint("treetops", 120, (0.3, 0.2), (0.9, 0.95, 1.0), green=("aerial_grass_rock", 260, (0.7, 0.045), (0.74, 1.0, 0.78)))
all_green = lambda x, y, z, flat: np.ones(z.shape)  # noqa: E731
h.mountains(land, "ridges", 110, 20000, HALF, paint, eye=EYE, rows=2600, cols=1400, rock=((2.0, "aerial_grass_rock", 130),), green=all_green, raw=1)
# beyond the last planted tree, the treetops are a scan's relief: at this distance a crown is less than a dot
h.mountains(land, "far ridges", 20000, 50000, HALF, distant, eye=EYE, rows=1100, cols=1500, rock=((16, "aerial_rocks_04", 900), (10, "aerial_grass_rock", 260)), green=all_green, raw=1)

def oaks(x, y):
    """Where broad crowns stand instead of firs: in the coves and on the lower slopes, in stands with ragged edges."""
    return smooth(-0.35, 0.75, patches(x, y, 420, 3) + 0.55 * patches(x, y, 90, 4) + 0.10 * np.clip(land.hollow(x, y, 120), -6, 6) + 0.95)


def age(x, y):
    """Old stands and young ones, and a giant here and there."""
    n = h.rng.random(np.shape(x))
    return np.clip(0.92 + 0.26 * patches(x, y, 170, 6) + 0.16 * patches(x, y, 45, 7), 0.45, 1.5) * np.where(n > 0.94, 1.45, 1.0)


stand = lambda x, y, z: np.clip(0.97 + 0.22 * np.minimum(patches(x, y, 70, 2) + 1.1, 0), 0.45, 0.97)  # noqa: E731
firs = lambda x, y, z: stand(x, y, z) * (1 - 0.90 * oaks(x, y))  # noqa: E731
broad = lambda x, y, z: stand(x, y, z) * np.minimum(1.25 * oaks(x, y), 1)  # noqa: E731
if h.ONLY != "land":
    # spruce, fir, pine and the grayer dead among them, oak and beech between: crown against crown to the edge of sight
    greens = ((0.75, 0.60, (0.80, 0.98, 0.80)), (0.60, 0.46, (0.86, 1.0, 0.90)), (0.85, 0.78, (0.94, 1.0, 0.68)), (0.66, 0.66, (0.98, 0.98, 0.76)))
    # the middle of October: red oak and maple, orange beech, gold birch, and a few still green
    leaves = ((1.25, 1.5, (1.0, 0.20, 0.09)), (1.25, 1.9, (1.0, 0.42, 0.10)), (1.2, 2.1, (1.0, 0.68, 0.14)), (1.2, 1.3, (0.86, 0.26, 0.10)), (1.1, 1.0, (0.78, 0.86, 0.34)))
    crowns = h.varied(h.whole("shrub_02", 1), leaves)
    tall = max(o.dimensions.z for o in crowns)
    print("crowns", len(crowns), round(tall, 2), "m,", sum(len(o.data.polygons) for o in crowns), "faces")
    kinds = h.varied(h.wild(h.conifers(1), 2), greens)
    share = [2, 2] * 3 + [1, 1] * 3
    far = h.varied(h.wild(h.thin(h.conifers(2), 0.3), 5, 1), greens)
    mix = [12, 12, 12, 12, 12, 2] * 3 + [5, 5, 5, 5, 5, 1] * 3
    for name, among, how, start, end, apart, low, high in (("near", kinds, share, 130, 1500, 4.4, 0.65, 1.55), ("far", far, mix, 1500, 6000, 5.6, 0.7, 1.7), ("farther", far, mix, 6000, 12000, 9.5, 0.8, 1.9), ("farthest", far, mix, 12000, 20000, 15, 1.2, 2.6)):
        h.slim(h.grow(land, name + " firs", among, how, start, end, apart, low, high, HALF, EYE, firs), 0.75, 1.35, age)
        wide = apart * 1.2
        h.slim(h.grow(land, name + " oaks", crowns, [1] * len(crowns), start, end, wide, 0.9 * wide * 2.1 / tall, 1.35 * wide * 2.1 / tall, HALF, EYE, broad, sink=1.2), 0.85, 1.35, age)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 50, 1.5, 0.02, (1, 0.6, 0.45), 0.42)
else:
    kit.sky("qwantani_sunrise_puresky", 104, 13, 7.0, (1, 0.70, 0.42), 0.4)
h.shoot(EYE, PITCH, HALF, clear=True)
