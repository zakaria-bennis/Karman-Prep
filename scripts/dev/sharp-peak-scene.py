"""Sharp peak: Mount Huntington in Alaska (US Geological Survey, 5 m, public domain) standing alone over a sea of lower
mountains, in deep snow, with scanned rock and snow (Poly Haven, CC0). By night, the last light has just left its tip.

It stands in for the Matterhorn, whose free survey is too coarse: it draws the summit as a smooth cone.

    python scripts/dev/heights-land.py huntington 62.9680 -150.8997
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 table_mountain_1_puresky qwantani_dawn_puresky
    for l in day night; do python scripts/dev/sharp-peak-scene.py $l /tmp/$l.exr 1920 1200 40; done
    PLACE_DUSK=1 python scripts/dev/places/plate.py sharp-peak /tmp/day.exr /tmp/night.exr 14 -1.5 18 1.2 0.72
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, grey_opening, median_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 14.0, -1.5, 18.0
kit.start()


def mended(z, step):
    """Takes out the few spikes and torn joins between the survey's sheets."""
    m = median_filter(z, 5)
    z = np.where(np.abs(z - m) > 16, m, z)
    if step > 30:
        return z
    # needles that stand more than 45 m out of a ridge are the survey's, not the mountain's
    low = gaussian_filter(grey_opening(z, int(110 / step)), 14 / step)
    return np.where(z - low > 45, low + 12, z)


land = h.Land("huntington", -505, 5778, 171.4)
land.layers = [(mended(z, at["step"]), at) for z, at in land.layers]
land.foot = 0.0
land.foot = land.at(0.0, 0.0)
print("feet", land.foot, "m above the sea")


def snow(x, y, z, flat):
    """Deep snow, even on the walls: only what is nearly upright, or blown clean by the wind, shows its rock."""
    up = land.above(z)
    lie = np.interp(flat, [0.30, 0.46, 0.60, 0.80], [-16, -5.0, -0.6, 3.5])
    return lie + 2.6 * patches(x, y, 330, 1) + 2.2 * patches(x, y, 70, 2) + np.interp(up, [600, 1400, 2400, 3600], [-14, -2, 1, 1])


def flutes(x, y, z, p, n):
    """The sharp ribs that sliding snow leaves down an Alaskan face."""
    return 1.6 * h.laid(h.relief("marble_cliff_01"), p, n, 95) + 1.6 * h.laid(h.relief("marble_cliff_05"), p, n, 48)


paint = h.stone_paint("granite", 95, (0.22, 0.42), (1.0, 0.97, 0.95), snow=(0.88, 0.91, 0.95), crack=0.75)
rock = ((26, "marble_cliff_03", 560), (14, "marble_cliff_01", 270), (11, "marble_cliff_05", 170), (6, "marble_cliff_05", 78), (2.6, "marble_cliff_03", 40))
walls = dict(rock=rock, snow=snow, raw=0.25, face=0.02, calm=flutes)
h.mountains(land, "near", 260, 3900, HALF, paint, rows=1500, cols=1500, fill=1.1, **walls)
# its face is seen nearly square on: rows close enough together to climb it in even steps
h.mountains(land, "peak", 3840, 6500, HALF, paint, rows=4000, cols=1900, fill=3.0, **walls)
h.mountains(land, "behind", 6380, 12000, HALF, paint, rows=2600, cols=1500, fill=1.4, **walls)
h.mountains(land, "range", 11900, 56000, HALF, paint, rows=2200, cols=1500, rock=((55, "marble_cliff_03", 1500), (26, "marble_cliff_05", 560)), snow=lambda *k: snow(*k) * 2, raw=0.2, face=0.0, fill=1.1)

if h.light == "night":
    kit.sky("qwantani_dawn_puresky", 128, 1.2, 1.9, (1, 0.40, 0.24), 0.13)
else:
    kit.sky("table_mountain_1_puresky", 68, 19, 5.6, (1, 0.90, 0.78), 0.55)
h.shoot(EYE, PITCH, HALF)
