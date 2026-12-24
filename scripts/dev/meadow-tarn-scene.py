"""The meadow tarn: one of the Nydiver Lakes under the Ritter Range, California, low in the summer grass. Measured land (US
Geological Survey, public domain); scanned grass, flowers, rock and trees (Poly Haven, CC0). public/places/meadow-tarn/CREDITS.md

    for l in day night; do python scripts/dev/meadow-tarn-scene.py $l /tmp/tarn/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py meadow-tarn /tmp/tarn eye=1.95 pitch=3.6 half=33 dusk=1 swell=0.0006 day=2.2 night=1.0 sky=41504703:0:1:0.7 nightsky=12773115:0:0.9:0.85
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
import lakes_flowers as flowers  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_trees  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng, Paint = lakes.kit, lakes.rng, lakes.Paint
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 1.95, 3.6, 33.0
DAY, DUSK = (2.2, "41504703:0:1:0.7"), (1.0, "12773115:0:0.9:0.85")  # as for lakes-plate.py: the water shows them


def tarn(z, x, y):
    return lakes.drowned(z, (z < 0.28) | ((y < 34) & (np.abs(x) < 30)), 3, 0.7)


# a laser scan of the range, every rib and gully as it is; 10 m land behind it, where the scan ends
box = -119.265, 37.635, -119.155, 37.72
scan, west, north, step = lakes.lidar("CA_SierraNevada_B22", "11_x30y418+11_x30y417", *box)
wide, w, n, coarse = lakes.usgs("n38w120", -119.35, 37.55, -119.0, 37.80)
scan = np.array(scan, "f4")  # 90 million heights: held once, and filled up only where the scan ends
row, column = (k.astype("f4") for k in np.nonzero(np.isnan(scan)))
scan[np.isnan(scan)] = map_coordinates(wide, [(n - north + (row + 0.5) * step) / coarse - 0.5, (west - w + (column + 0.5) * step) / coarse - 0.5], order=1).astype("f4")
source = scan, west, north, step
land = lakes.Land(source, 37.69349, -119.17397, 250, 3083.24, 5200, 7600, near=-60, cell=3, shape=tarn)
del scan, wide, row, column, source
land.snows(330, spread=420, steep=42, more=-0.10)
land.woods(150, steep=41, clumps=0.25, fade=120)
groups = lakes.soft(land.z.shape, (24, 9, 4), 21)
land.wood *= np.clip(0.80 + 1.2 * groups, 0.1, 1)
land.scree = np.clip(0.2 + (land.z - 190) / 260 + (land.lie - 27) / 24 + 0.22 * land.patchy, 0, 1)
GRASS = (0.80, 0.50, (0.74, 0.84, 0.46), (0.42, 0.58, 0.40))
paint = lakes.range_paint(0.36, (0.90, 0.99, 1.00), grass=GRASS, scale=0.30, shore=False, wet=0.5, under=True, bare=(0.62, 0.95), rock="marble_cliff_04", low=((0.012, 0.014, 0.006), (0.050, 0.048, 0.022)))
lakes.hills(land, 16, 7500, 0.76, fine, 0.12, 2400, 2700, blocks=((52, 5.5), (21, 3.0), (9, 1.4))).data.materials.append(paint)
trees = [lakes_trees.clothed(lakes.trees(k), 2, k) for k in (1, 2)]
for near in trees:
    lakes.tone(near[6:], 0.9, 0.9, (0.74, 1.05, 0.80))
pick = [4] * 6 + [2] * 6
lakes.grow("shore", land, trees[0], pick, 60, 420, 4.2, 0.2, 0.8, EYE, 0.75, shrink=900, most=0.95, full=8)
lakes.grow("slopes", land, trees[1], pick, 420, 2200, 4.8, 0.25, 0.8, EYE, 0.75, shrink=900, most=0.95, full=8)

# low shrubs between the groups of trees
shrubs = kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"])
lakes.tone(shrubs, 0.9, 0.40, (0.80, 1.0, 0.62))
n = 360000
y = 60 + 1100 * rng.uniform(size=n) ** 1.5
x = rng.uniform(-0.75, 0.75, n) * y
h = land.at(land.z, x, y)
heath = lakes.soft((700, 700), (7, 2.5), 33)
keep = (h > 0.8) & (land.at(land.lie, x, y) < 40) & (map_coordinates(heath, [y / 4 % 700, x / 4 % 700], order=1, mode="wrap") > -0.1)
x, y, h = x[keep], y[keep], h[keep]
size = rng.uniform(0.5, 1.5, len(x)) ** 1.4
kit.scatter("heath", shrubs, np.stack([x, y, h - 0.1 * size], -1), size, [1] * len(shrubs), 0.15)

# boulders the glacier left on the slopes
# tussocks and dark sedge, thick where the ground stays wet, so that no slope is one smooth cloth
tufts, _ = lakes.grasses()
lakes.tone(tufts, 0.8, 0.52, (0.92, 1.0, 0.58))
n = 1100000
y = 1 / rng.uniform(1 / 620, 1 / 52, n)
x = rng.uniform(-0.75, 0.75, n) * y
h = land.at(land.z, x, y)
runs = np.exp(-((map_coordinates(heath, [y / 9 % 700, x / 5 % 700], order=1, mode="wrap") / 0.22) ** 2))  # lines where water seeps down
wet = 0.8 * runs + 1.1 * np.clip(land.at(land.small, x, y), 0, 1) + 0.25 * map_coordinates(heath, [y / 1.7 % 700, x / 1.7 % 700], order=1, mode="wrap")
keep = (h > 0.35) & (land.at(land.lie, x, y) < 34) & (wet > rng.uniform(-0.25, 1.1, n))
x, y, h = x[keep], y[keep], h[keep]
kit.scatter("tussocks", tufts[3:9], np.stack([x, y, h - 0.05], -1), rng.uniform(1.2, 3.2, len(x)) * (0.9 + y / 500), [2, 2, 2, 3, 3, 3], 0.15)
drop = lakes.rocks("namaqualand_boulder_02", "namaqualand_boulder_04", "coast_rocks_05")
lakes.tone(drop, 0.3, 0.75, (0.96, 1.0, 1.05))
n = 9000
y = 60 + 900 * rng.uniform(size=n) ** 1.4
x = rng.uniform(-0.75, 0.75, n) * y
h = land.at(land.z, x, y)
fallen = map_coordinates(heath, [y / 7 % 700, x / 7 % 700], order=1, mode="wrap")  # they lie together where they came down
keep = (h > rng.uniform(0.8, 14, n)) & (fallen > rng.normal(1.7, 0.35, n))
x, y, h = x[keep], y[keep], h[keep]
size = 0.6 + 5 * rng.uniform(size=len(x)) ** 5
kit.scatter("erratics", drop, np.stack([x, y, h - size * 0.42], -1), size, [1] * len(drop), 0.25)

# the meadow: a bank of grass and flowers around the near end of the water
wander = lakes.soft(4096, (110, 40, 14), 2)


def edge(x):
    sides = np.clip((np.abs(x + 1.2) - 3.4) / 9, 0, 1)
    return 7.9 + 0.6 * np.interp((x + 60) * 30, np.arange(4096), wander) + 11 * sides**1.5


def bank(x, y):
    q = y - edge(x)
    dry = 0.13 + 0.30 * (1 - np.exp(q / 3.0)) + 0.035 * np.abs(x)
    return np.where(q < 0, np.minimum(dry, -q * 0.55 + 0.01), np.maximum(-0.10 * q - 0.02 * q * q, -3.0))


y, across = np.meshgrid(1 / np.linspace(1 / 1.0, 1 / 44, int(800 * fine)), np.linspace(-1, 1, int(1100 * fine)), indexing="ij")
x = across * (y * 0.85 + 2)
lumps = lakes.soft((300, 300), (9, 4), 8)
bumpy = lambda x, y: bank(x, y) + 0.035 * map_coordinates(lumps, [y * 9 % 300, x * 9 % 300], order=1, mode="wrap") * (bank(x, y) > -0.4)  # noqa: E731
meadow = lakes.sheet("meadow", x, y, bumpy(x, y))
p = Paint("meadow")
soil = p.node("ShaderNodeHueSaturation", None, 0.8, 0.5, 1.0, p.scan("leafy_grass", "diff", 1.6)).outputs[0]
p.put(soil, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
TARN = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.05, (0.45, 0.60, 0.50)), (0.15, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.15, (0.001, 0.003, 0.003)), (1.0, (0.001, 0.003, 0.004))))
lakes.wetted(p, look=TARN, colour=0.8, value=0.8)
meadow.data.materials.append(p.m)
lakes.deep(p.m, 7600, -3.0)


def strew(name, objects, often, n, near, far, low, high, back=0.02, lean=0.15, sink=0.02, gather=None, seed=1, shy=0.0):
    """Plants on the bank, thickest close by. `gather`: they stand in drifts, thick here and single there, with gaps between; the
    larger, the more gaps. `shy`: how many metres they keep from the water, but for a few."""
    y = 1 / rng.uniform(1 / far, 1 / near, n)
    x = rng.uniform(-1, 1, n) * (y * 0.75 + 0.8)
    keep = y - edge(x) < -back
    if gather is not None:
        drifts = lakes.soft((512, 512), (34, 13, 5), seed)
        thick = map_coordinates(drifts, [y * 11 % 512, x * 11 % 512], order=1, mode="wrap") - gather
        keep &= rng.uniform(size=n) < np.clip(0.10 + 0.75 * thick, 0.012, 1)
    if shy:
        keep &= rng.uniform(size=n) < np.clip((edge(x) - y) / shy, 0.10, 1)
    x, y = x[keep], y[keep]
    size = rng.uniform(low, high, len(x))
    kit.scatter(name, objects, np.stack([x, y, bumpy(x, y) - sink * size], -1), size, often, lean)


grass, often = lakes.grasses()
lakes.tone(grass, 1.1, 1.15, (0.80, 1.0, 0.62))
strew("grass", grass, often, 90000, 1.7, 40, 0.75, 1.45)
strew("sedge", grass[6:9], [1, 1, 1], 9000, 3.0, 30, 0.9, 1.6, back=-0.10, gather=-0.1, seed=5)
every = lambda asset, names: kit.grab(asset, [f"{asset}_{k}_LOD0" for k in names])  # noqa: E731
gold = every("celandine_01", "abcde") + every("dandelion_01", "abc")
lakes.tone(gold, 0.85, 0.72)
strew("yellow", gold, [3, 3, 3, 3, 3, 1, 1, 1], 7000, 1.9, 34, 0.9, 1.6, gather=-0.3, seed=3)
strew("pale", every("flower_heliophila", ("small",)), [1], 2600, 2.4, 34, 0.7, 1.1, gather=0.0, seed=4)
# what makes these meadows famous in July: lupin and scarlet paintbrush, in drifts
strew("lupin", flowers.lupins(flowers.BLUE, flowers.VIOLET, flowers.ROSE, old=True), [6, 3, 0.4, 4, 4, 2, 0.3, 3], 3400, 2.6, 34, 0.30, 0.82, lean=0.18, gather=0.15, seed=6, shy=1.8)
strew("paintbrush", flowers.paintbrushes(), [2, 2, 1], 4600, 2.2, 30, 0.7, 1.40, lean=0.18, gather=0.20, seed=11, shy=1.4)
stones = lakes.rocks("boulder_01", "namaqualand_boulder_03", "namaqualand_boulder_06", look=TARN, colour=0.7, value=0.45)
lakes.tone(stones, 0.35, 0.62, (0.96, 1.0, 1.04))
for k, (px, py, size, turn) in enumerate(((-6.4, 9.6, 1.9, 0.6), (-4.7, 7.7, 0.8, 2.0), (7.3, 11.8, 2.5, 4.2), (5.6, 9.0, 0.7, 1.0), (2.6, 12.5, 0.9, 3.0), (-1.5, 17.0, 1.3, 5.0), (-11.5, 16.5, 3.0, 2.6))):
    lakes.place(stones[k % 3], px, py, max(float(bank(np.array(px), np.array(py))) - size * 0.18, -size * 0.3), size, turn)

water.still(EYE, HALF, 20, wind=0)  # a perfect mirror: the breeze on it is live (broken() in lib/places/lake/water.ts)

if light == "night":
    kit.sky("qwantani_sunset_puresky", -142, 5, 8.5, (1, 0.34, 0.20), 1.15)
    # the ridge behind the camera: its shadow already fills the valley, and only the crest still has the sun
    a, b = np.meshgrid(np.linspace(-6000, 6000, 40), np.linspace(-20, 1, 2))
    lakes.sheet("ridge", a + 220, np.full(a.shape, -300.0), np.where(b < 0, -20, 345 + 40 * lakes.soft(40, (3, 1), 4)))
    lakes_sky.mirrored(HALF, PITCH, DUSK[1], DUSK[0], night="dusk")
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -72, 44, 5.6, (1, 0.94, 0.84), 0.6)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
land.__dict__.clear()
del land, x, y, h, keep, heath, lumps
# so many scanned plants and stones: their pictures at half size, or the renderer runs out of memory
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
