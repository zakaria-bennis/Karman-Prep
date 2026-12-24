"""The lotus lake at sunrise: pink and white lotus standing high over their leaves, and beyond them wide still water to a low
shore of willows in thin mist; and the same before it, in the first pink. The lotus is modelled in lakes_lotus.py; trees: Poly Haven, CC0.
public/places/lotus-lake/CREDITS.md

    for l in day night; do python scripts/dev/lotus-lake-scene.py $l /tmp/lotus/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py lotus-lake /tmp/lotus eye=1.85 pitch=-4 half=31 day=1.7 night=1.0 swell=0.012 sky=12773115:1:1.05:0.8 dusk=1 nightsky=2847648:0:0.32:0.60
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_autumn as woods  # noqa: E402
import lakes_jungle as jungle  # noqa: E402
import lakes_lotus as lotus  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_water as water  # noqa: E402
from lakes_bank import Bank  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 1.85, -4.0, 31.0
DAY = 1.7, "12773115:1:1.05:0.8"  # as for lakes-plate.py: the water shows it
DUSK = 1.0, "2847648:0:0.32:0.60"

drift = lakes.soft((400, 400), (16, 6, 2.5), 31)


def crowd(x, y):
    """How thick the lotus stands: a great bed at the left that runs far out, a smaller one at the right, islands beyond."""
    bed = np.where(x < 0, 1.15 - np.abs(x + 0.60 * y - 0.6) / (0.9 + 0.30 * y), 1.05 - np.abs(x - 0.62 * y - 0.3) / (0.8 + 0.20 * y))
    far = np.clip((y - 26) / 12, 0, 1)
    bed = bed * (1 - far) + (drift[(y * 2.2).astype(int) % 400, (x * 0.8 + 90).astype(int) % 400] - 0.75) * far
    low = np.clip((7.5 - y) / 2.5, 0, 1) * np.clip(1.4 - np.abs(x) / 2.2, 0, 1)  # the middle stays open below the words
    return bed + 0.42 * drift[(y * 9).astype(int) % 400, (x * 9).astype(int) % 400] - low


def spots(n, start, end):
    y = 1 / rng.uniform(1 / end, 1 / start, n)
    x = rng.uniform(-1, 1, n) * (y * 0.70 + 0.8)
    return x, y, crowd(x, y)


standing, floating = lotus.leaves()
x, y, c = spots(26000, 2.6, 120)
keep = rng.uniform(size=len(x)) < np.clip(c - 0.12, 0, 1) * np.interp(y, [2.6, 8, 40, 120], [0.35, 0.55, 0.8, 1.0])
x, y = x[keep], y[keep]
jungle.alive("lotus", standing, x, y, 0 * x, rng.uniform(0.68, 1.22, len(x)), [4, 4, 3, 3, 3, 2, 3], 0.05)


def afloat():
    """Beside the standing leaves and a little way out into the open water."""
    while True:
        x, y, c = (float(v[0]) for v in spots(1, 3.4, 60))
        if -0.25 < c - 0.25 * rng.normal() < 0.75:
            return x, y


leaves = jungle.without_overlap(1500, np.clip(rng.normal(0.21, 0.06, 1500), 0.08, 0.34), afloat, rng, 0.96, 25)
jungle.alive("floating", floating, leaves[:, 0], leaves[:, 1], 0 * leaves[:, 0] + 0.001, leaves[:, 2] / 0.21, [3, 2, 3, 2], 0.004)
kinds, often = lotus.blooms()
x, y, c = spots(2600, 3.4, 110)
keep = rng.uniform(size=len(x)) < np.clip(c, 0, 1) * np.interp(y, [3, 10, 50], [0.20, 0.32, 0.45])
x, y = x[keep], y[keep]
jungle.alive("flowers", kinds, x, y, 0 * x, rng.uniform(0.82, 1.18, len(x)), often, 0.07)
# three where one looks first
jungle.alive("first flowers", kinds[:3], np.array([-1.75, 2.55, -3.1]), np.array([4.7, 5.6, 7.4]), np.zeros(3), np.array([1.0, 1.05, 1.1]), [1, 1, 1], 0.05)

# ---- the far shore: low, with willows and poplars in the first light
GREENS = np.array(((0.085, 0.120, 0.040), (0.105, 0.140, 0.050), (0.070, 0.100, 0.038), (0.130, 0.140, 0.055)))
for name, start, reach, x0, x1, high, seed, n, low, tall, bushes in (
    ("spit", 240, 60, -330, -60, 2.0, 5, 260, 7, 14, 2600),
    ("shore", 620, 140, -700, 700, 5.0, 6, 2600, 8, 18, 6000),
    ("land behind", 1500, 500, -1700, 1700, 26.0, 7, 5200, 12, 22, 0),
):
    land = Bank(name, start, reach, x0, x1, high, seed, (0.030, 0.034, 0.014))
    x, y, z = land.spots(n, 0.9)
    # they stand in groves, old ones over young ones, with gaps where the sky comes down to the reeds
    grove = drift[(y / start * 210).astype(int) % 400, (x / start * 190 + 200).astype(int) % 400] + 0.5 * rng.normal(size=len(x))
    keep = grove > -0.75
    x, y, z, grove = x[keep], y[keep], z[keep], grove[keep]
    size = np.clip(low * 0.5 + (tall * 1.15 - low * 0.5) * np.clip(0.30 + 0.30 * grove, 0, 1.2), 2.5, None)
    woods.broad(name + " trees", (x, y, z - 0.4, size), GREENS[rng.integers(0, 4, len(x))] * rng.uniform(0.7, 1.25, (len(x), 1)))
    if bushes:
        land.brush(bushes)

DARK = dict(left=((0.0, 0.0), (1.0, 0.0)), own=((0.0, (0.0045, 0.0060, 0.0040)), (1.0, (0.0045, 0.0060, 0.0040))))
lakes.deep(lakes.plain("floor", (0.05, 0.05, 0.04), look=DARK), 6000, -1.2)
water.still(EYE, HALF, 26, wind=0.00016, shortest=0.10, longest=2.6, breath=16.0, calm=0.04)
if light == "night":
    kit.sky("qwantani_dusk_2_puresky", -30, 5, 0.04, (1, 0.62, 0.60), 0.9)
    lakes_sky.mirrored(HALF, PITCH, DUSK[1], DUSK[0], night="dusk")
else:
    kit.sky("qwantani_morning_puresky", 47, 13, 7.0, (1, 0.78, 0.56), 1.0)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
