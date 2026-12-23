"""The meadow tarn: one of the Nydiver Lakes under the Ritter Range, California, low in the summer grass. Measured land (US
Geological Survey, public domain); scanned grass, flowers, rock and trees (Poly Haven, CC0). public/places/meadow-tarn/CREDITS.md

    for l in day night; do python scripts/dev/meadow-tarn-scene.py $l /tmp/tarn/$l.exr 1920 1200 48; done
    python scripts/dev/lakes-plate.py meadow-tarn /tmp/tarn eye=1.95 pitch=3.6 half=33 dusk=1 stars=0.3 day=1.7 night=0.6 soften=1.2
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import map_coordinates

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
kit, rng, Paint = lakes.kit, lakes.rng, lakes.Paint
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 1.95, 3.6, 33.0


def tarn(z, x, y):
    return lakes.drowned(z, (z < 0.28) | ((y < 34) & (np.abs(x) < 30)), 5, 2.6)


source = lakes.usgs("n38w120", -119.35, 37.55, -119.0, 37.80)
land = lakes.Land(source, 37.69349, -119.17397, 250, 3083.65, 5200, 7600, near=-60, cell=5, shape=tarn)
land.snows(330, spread=420, steep=42, more=-0.10)
land.woods(120, steep=36, clumps=0.7, fade=120)
GRASS = (1.0, 0.15, (0.95, 1.0, 0.62))
lakes.hills(land, 16, 7500, 0.76, fine, 1.5, 1900, 2000).data.materials.append(lakes.range_paint(0.42, (0.92, 0.97, 1.06), grass=GRASS, scale=0.30, shore=False, wet=0.7, low=((0.008, 0.011, 0.005), (0.040, 0.042, 0.018))))
pick = [4, 4, 4, 2, 2, 2]
lakes.grow("shore", land, lakes.trees(1), pick, 60, 420, 4.6, 0.2, 0.8, EYE, 0.75, shrink=900, most=0.95, full=8)
lakes.grow("slopes", land, lakes.trees(2), pick, 420, 2200, 5.2, 0.25, 0.8, EYE, 0.75, shrink=900, most=0.95, full=8)

# boulders the glacier left on the slopes
drop = lakes.rocks("namaqualand_boulder_02", "namaqualand_boulder_04", "coast_rocks_05")
lakes.tone(drop, 0.3, 0.75, (0.96, 1.0, 1.05))
n = 2600
y = 60 + 900 * rng.uniform(size=n) ** 1.4
x = rng.uniform(-0.75, 0.75, n) * y
h = land.at(land.z, x, y)
keep = h > rng.uniform(0.8, 14, n)
x, y, h = x[keep], y[keep], h[keep]
size = 0.6 + 5 * rng.uniform(size=len(x)) ** 5
kit.scatter("erratics", drop, np.stack([x, y, h - size * 0.2], -1), size, [1] * len(drop), 0.25)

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
TARN = dict(
    left=((0.0, (1.0, 1.0, 1.0)), (0.06, (0.55, 0.72, 0.60)), (0.2, (0.10, 0.22, 0.17)), (0.5, 0.0), (1.0, 0.0)),
    own=((0.0, 0.0), (0.06, (0.004, 0.009, 0.006)), (0.2, (0.004, 0.013, 0.012)), (0.5, (0.002, 0.008, 0.010)), (1.0, (0.001, 0.006, 0.009))),
)
lakes.wetted(p, look=TARN, colour=0.8, value=0.8)
meadow.data.materials.append(p.m)
lakes.deep(p.m, 7600, -3.0)


def strew(name, objects, often, n, near, far, low, high, back=0.02, lean=0.15, sink=0.02, gather=0.0, seed=1):
    """Plants on the bank, thickest close by; `gather` leaves bare places between drifts of them."""
    y = 1 / rng.uniform(1 / far, 1 / near, n)
    x = rng.uniform(-1, 1, n) * (y * 0.75 + 0.8)
    drifts = lakes.soft((256, 256), (11, 5), seed)
    keep = (y - edge(x) < -back) & (map_coordinates(drifts, [y * 11 % 256, x * 11 % 256], order=1, mode="wrap") > gather * 1.4 - 1.4)
    x, y = x[keep], y[keep]
    size = rng.uniform(low, high, len(x))
    kit.scatter(name, objects, np.stack([x, y, bumpy(x, y) - sink * size], -1), size, often, lean)


grass, often = lakes.grasses()
lakes.tone(grass, 1.1, 1.15, (0.80, 1.0, 0.62))
strew("grass", grass, often, 90000, 1.7, 40, 0.75, 1.45)
strew("sedge", grass[6:9], [1, 1, 1], 9000, 3.0, 30, 0.9, 1.6, back=-0.10, gather=0.7, seed=5)
every = lambda asset, names: kit.grab(asset, [f"{asset}_{k}_LOD0" for k in names])  # noqa: E731
gold = every("celandine_01", "abcde") + every("dandelion_01", "abc")
lakes.tone(gold, 0.85, 0.72)
strew("yellow", gold, [3, 3, 3, 3, 3, 1, 1, 1], 9000, 1.9, 34, 0.9, 1.6, gather=0.35, seed=3)
strew("pale", every("flower_heliophila", ("small",)), [1], 2600, 2.4, 34, 0.7, 1.1, gather=0.75, seed=4)
strew("orange", every("flower_ursinia", "abcde"), [1] * 5, 2200, 2.4, 28, 0.8, 1.3, gather=0.85, seed=6)
stones = lakes.rocks("boulder_01", "namaqualand_boulder_03", "namaqualand_boulder_06")
lakes.tone(stones, 0.35, 0.62, (0.96, 1.0, 1.04))
for k, (px, py, size, turn) in enumerate(((-6.4, 9.6, 1.9, 0.6), (-4.7, 7.7, 0.8, 2.0), (7.3, 11.8, 2.5, 4.2), (5.6, 9.0, 0.7, 1.0), (2.6, 12.5, 0.9, 3.0), (-1.5, 17.0, 1.3, 5.0), (-11.5, 16.5, 3.0, 2.6))):
    lakes.place(stones[k % 3], px, py, float(bank(np.array(px), np.array(py))) - size * 0.18, size, turn)

lakes.lake(waves=((2.1, 0.3, 0.0013), (7.0, -0.4, 0.0012), (31.0, 0.15, 0.0007)), rough=(0.006, 0.026), calm=0.53, gust=1.8, streak=(60, 26), far=400)

if light == "night":
    kit.sky("qwantani_sunset_puresky", -142, 5, 7.0, (1, 0.36, 0.22), 0.55)
    # the ridge behind the camera: its shadow already fills the valley, and only the crest still has the sun
    a, b = np.meshgrid(np.linspace(-6000, 6000, 40), np.linspace(-20, 1, 2))
    lakes.sheet("ridge", a + 220, np.full(a.shape, -300.0), np.where(b < 0, -20, 345 + 40 * lakes.soft(40, (3, 1), 4)))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -72, 44, 5.6, (1, 0.94, 0.84), 0.6)
kit.render(*picture, EYE, PITCH, HALF)
lakes.memory()
