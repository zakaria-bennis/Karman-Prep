"""The beaver pond in October: a lodge of sticks in still water, drowned silver spruces, gold birches and red blueberry round it, in
the morning sun and under the moon. Lodge, dam and dead trees are built in lakes_beaver.py; trees, grass and wood: Poly Haven, CC0.
public/places/beaver-pond/CREDITS.md

    for l in day night; do python scripts/dev/beaver-pond-scene.py $l /tmp/beaver/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py beaver-pond /tmp/beaver eye=1.9 pitch=-2 half=31 day=1.7 night=2.2 swell=0.012 sky=767991:1:1:0.65 stars=47.5:80:21:0.045:-125
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_autumn as autumn  # noqa: E402
import lakes_beaver as beaver  # noqa: E402
import lakes_flowers as flowers  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402
import lakes_swamp as swamp  # noqa: E402
import lakes_trees  # noqa: E402
import lakes_water as water  # noqa: E402
from lakes_bank import Bank  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 1.9, -2.0, 31.0
DAY = 1.7, "767991:1:1:0.65"  # as for lakes-plate.py: the water shows it

beaver.lodge(-4.6, 21.0)
beaver.dam([(1.3, 3.4), (2.5, 5.2), (4.5, 7.0), (7.5, 8.6), (12.5, 9.8)])

# ---- the drowned spruces, in two loose companies with open water between
dead = [beaver.snag(f"snag_{k}", 20 + k, tall, k in (2, 5)) for k, tall in enumerate((11.0, 8.5, 4.2, 9.6, 6.8, 5.4))]
for o in dead:
    o.hide_render = True
spots = [(-11.5, 27, 0, 1.0), (-14.0, 33, 1, 1.0), (-9.6, 36, 3, 1.0), (9.5, 30, 3, 1.05), (12.8, 34, 0, 0.9), (11.0, 41, 2, 1.0), (6.9, 45, 4, 1.0)]
for _ in range(400):
    x, y = rng.uniform(-60, 60), rng.uniform(44, 112)
    group = lakes.soft((64, 64), (9,), 77)[int(y) % 64, int(x) % 64]
    if group > 0.25 and abs(x) < 0.62 * y and min(np.hypot(x - a, y - b) for a, b, *_ in spots) > 2.6:
        spots.append((x, y, int(rng.integers(6)), rng.uniform(0.7, 1.15)))
for x, y, k, size in spots[:52]:
    swamp.stand(dead[k], x, y, size, rng.uniform(0, 6.3))
    o = bpy.context.scene.collection.objects[-1]
    o.rotation_euler = (*rng.normal(0, 0.045, 2), o.rotation_euler[2])

# ---- the shores: gold sedge at the water, red blueberry behind it, then birches and spruces
trees = lakes_trees.clothed(lakes.trees(2), 2, 1)
lakes.tone(trees, 0.85, 0.75, (0.86, 1.0, 0.86))
grass, often = lakes.grasses()
lakes.tone(grass, 0.9, 1.15, (1.30, 0.98, 0.44))
GOLD, AMBER, FLAME, GREEN = (0.50, 0.33, 0.055), (0.46, 0.215, 0.040), (0.38, 0.080, 0.030), (0.15, 0.17, 0.045)


def leaves(n, share, r):
    own = np.array((GOLD, AMBER, FLAME, GREEN))[r.choice(4, n, p=share)]
    return own * r.uniform(0.65, 1.25, (n, 1)) * r.uniform(0.92, 1.08, (n, 3))


for name, start, reach, x0, x1, high, seed, pines, birches, bushes, sedge in (
    ("left shore", 52, 40, -110, -24, 4.0, 1, 130, 150, 900, 5000),
    ("far shore", 118, 70, -190, 190, 9.0, 2, 1100, 700, 5200, 26000),
    ("behind", 330, 160, -420, 420, 38.0, 3, 5200, 3800, 0, 0),
    ("ridge", 950, 500, -1000, 1000, 120.0, 4, 14000, 9000, 0, 0),
):
    land = Bank(name, start, reach, x0, x1, high, seed, (0.030, 0.022, 0.010))
    land.trees(trees, pines, 0.85, 1.0)
    x, y, z = land.spots(birches, 1.15, 0.5)
    autumn.broad(name + " birches", (x, y, z, rng.uniform(6.5, 13.0, len(x))), leaves(len(x), (0.62, 0.20, 0.06, 0.12), rng), level=1 if start < 200 else 2)
    if bushes:
        x, y, z = land.spots(bushes, 1.6, 0.02, 26)
        autumn.broad(name + " blueberry", (x, y, z + 0.1, rng.uniform(0.7, 2.0, len(x))), leaves(len(x), (0.10, 0.25, 0.55, 0.10), rng), level=2)
        x, y, z = land.spots(sedge, 1.6, -0.25, 14)
        kit.scatter(name + " sedge", grass[6:9], np.stack([x, y, np.maximum(z, -0.1) - 0.05], -1), rng.uniform(1.8, 3.6, len(x)), [1, 1, 1], 0.10)

# ---- where one stands: sedge at both corners
n = 5200
y = 1 / rng.uniform(1 / 13, 1 / 2.3, n)
x = rng.uniform(-1, 1, n) * (y * 0.72 + 0.8)
drift = lakes.soft((256, 256), (10, 4), 12)[(y * 12 % 256).astype(int), (x * 12 % 256).astype(int)]
keep = np.where(x < 0, -x > 0.7 + 0.46 * y + 0.4 * drift, x > 1.5 + 0.50 * y + 0.4 * drift)
x, y = x[keep], y[keep]
kit.scatter("sedge", grass[6:9], np.stack([x, y, 0 * x - 0.10], -1), rng.uniform(1.4, 2.9, len(x)), [1, 1, 1], 0.12)

# leaves that have come down on the water
fallen = 2600
y = 1 / rng.uniform(1 / 40, 1 / 2.8, fallen)
x = rng.uniform(-1, 1, fallen) * (y * 0.7 + 0.6)

leaf = []
for k, c in enumerate((GOLD, AMBER, FLAME)):
    h = flowers.Heap(90 + k)
    h.blade(np.array([-0.025, 0, 0.004]), np.array([1.0, 0, 0.04]), flowers.UP, 0.042, 0.028, np.array(c) * 0.75, droop=0.04, fold=0.06, rows=6)
    leaf.append(h.plant(f"fallen_{k}"))
drift = lakes.soft((256, 256), (12, 4), 41)[(y * 6 % 256).astype(int), (x * 2.2 % 256).astype(int)]
keep = drift > rng.normal(0.7, 0.5, fallen)
x, y = x[keep], y[keep]
kit.scatter("fallen", leaf, np.stack([x, y, 0 * x + 0.004], -1), rng.uniform(0.7, 1.3, len(x)), [5, 2, 1], 0.03)

DARK = dict(left=((0.0, 0.0), (1.0, 0.0)), own=((0.0, (0.0050, 0.0042, 0.0022)), (1.0, (0.0050, 0.0042, 0.0022))))
lakes.deep(lakes.plain("floor", (0.05, 0.05, 0.04), look=DARK), 4000, -1.4)
water.still(EYE, HALF, 23, wind=0.00012, shortest=0.10, longest=2.6, breath=14.0, calm=0.05)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", 125, 36, 2.6, (0.90, 0.95, 1.0), 0.28)
    survey.night_air(-125)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 112, 24, 6.0, (1, 0.88, 0.70), 0.75)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
