"""Granite dome: Half Dome in Yosemite from the high side (US Geological Survey, 10 m, public domain), its bare rock
streaked by water, pines on the ridge below it and the great valley opening behind, with scanned rock and trees (Poly
Haven, CC0). It took the place of a glacier that could not be made to look real.

    python scripts/dev/heights-land.py halfdome 37.7460 -119.5332
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 aerial_grass_rock gray_rocks wasteland_clouds_puresky kloppenheim_02_puresky
    for l in day night; do python scripts/dev/granite-dome-scene.py $l /tmp/$l.exr 1920 1200 40; done
    python scripts/dev/heights-night.py /tmp/night.exr /tmp/stars.exr 1 20 1.9 0.42 0.4
    PLACE_DUSK=1 python scripts/dev/places/plate.py granite-dome /tmp/day.exr /tmp/stars.exr 25 1 20 1.5 1.2
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 25.0, 1.0, 20.0
kit.start()
land = h.Land("halfdome", 1951, 1219, 237)
print("feet", land.foot, "m above the sea")
steep = land.map(lambda z, step: np.hypot(*np.gradient(gaussian_filter(z, 14 / step), step)))


def bare(x, y):
    """Where no soil holds: the dome, the walls, and slabs here and there."""
    crown = smooth(2430, 2500, land.above(land.at(x, y))) * smooth(520, 380, np.hypot(x - 90, y - 2300))  # nothing grows on the dome
    return np.maximum(crown, smooth(0.62, 0.95, steep(x, y) + 0.16 * patches(x, y, 130, 5) + 0.10 * patches(x, y, 40, 6)))


def streaks(x, y, z, flat):
    """Water runs straight down, so its dark stains hang in long lines from every edge."""
    thin = patches(x, y, 9, 11) + 0.8 * patches(x, y, 26, 12) + 0.5 * patches(x, y, 4, 13)
    long = smooth(-1.2, 1.0, patches(x, y + 0.7 * z, 170, 14))
    return smooth(-0.1, 1.3, thin) * long * (1 - smooth(0.55, 0.85, flat))


def green(x, y, z, flat):
    return (1 - bare(x, y)) * smooth(-1.6, 0.0, patches(x, y, 60, 7))


paint = h.stone_paint("granite", 140, (0.22, 0.34), (1.0, 0.97, 0.93), loose=("gray_rocks", 26, (0.25, 0.50), (1.0, 0.97, 0.92)), green=("aerial_grass_rock", 40, (0.6, 0.30), (0.95, 1.0, 0.80)), crack=0.35)
before = paint.body.inputs["Base Color"].links[0].from_socket
paint.set(Base_Color=paint.mix(paint.number("streaks"), before, paint.tone(before, 0.8, 0.30, (0.96, 0.98, 1.04))))
# granite peels in broad curved shells: low steps far apart, and otherwise nearly smooth
shells = ((5.0, "marble_cliff_05", 620), (2.6, "marble_cliff_01", 240), (1.2, "marble_cliff_03", 90), (0.6, "marble_cliff_05", 34))
rough = dict(rock=shells, green=green, raw=0.25, face=0.02, more=lambda x, y, z, flat: [("streaks", streaks(x, y, z, flat))])
h.mountains(land, "ridge", 60, 1500, HALF, paint, rows=1700, cols=1600, **rough)
h.mountains(land, "dome", 1490, 2700, HALF, paint, rows=3600, cols=1900, **rough)
h.mountains(land, "valley", 2660, 14000, HALF, paint, rows=2000, cols=1700, rock=((13, "marble_cliff_03", 520), (7, "marble_cliff_01", 240), (3, "marble_cliff_05", 90)), green=green, raw=0.15, face=0.0, more=rough["more"])
h.mountains(land, "range", 13900, 60000, HALF, paint, rows=700, cols=1300, rock=((30, "marble_cliff_03", 1300), (12, "aerial_rocks_04", 500)), green=lambda x, y, z, flat: 0.95 - 0.8 * smooth(0.2, 1.5, patches(x, y, 900, 9)), raw=0.6, more=rough["more"])

if h.ONLY != "land":
    mix = [2, 2, 2, 4, 4, 4]
    wood = lambda x, y, z: np.clip((1 - bare(x, y)) * (0.68 + 0.35 * patches(x, y, 110, 8)), 0, 0.92)  # noqa: E731
    h.grow(land, "pines", h.conifers(1), mix, 70, 1100, 8, 0.6, 1.4, HALF, EYE, wood)
    far = h.conifers(2)
    h.grow(land, "far pines", far, mix, 1100, 4200, 9, 0.7, 1.5, HALF, EYE, wood)
    h.grow(land, "farthest pines", far, mix, 4200, 13000, 17, 1.1, 2.1, HALF, EYE, wood)

if h.light == "night":
    kit.sky("kloppenheim_02_puresky", 74, 24, 1.3, (0.62, 0.76, 1), 0.4)
else:
    kit.sky("wasteland_clouds_puresky", 72, 24, 6.0, (1, 0.86, 0.68), 0.62)
h.shoot(EYE, PITCH, HALF)
