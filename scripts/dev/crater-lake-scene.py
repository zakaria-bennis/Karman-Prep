"""Crater Lake, Oregon, from the Watchman on its western rim: an island in a drowned volcano. Measured land (US Geological
Survey, public domain); scanned rock and trees (Poly Haven, CC0). public/places/crater-lake/CREDITS.md

    for l in day night; do python scripts/dev/crater-lake-scene.py $l /tmp/crater/$l.exr 1920 1200 48; done
    python scripts/dev/lakes-plate.py crater-lake /tmp/crater eye=347 pitch=-8 half=33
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
EYE, PITCH, HALF = 347.0, -8.0, 33.0



def open_view(z, x, y):
    # the summit's own shoulder is cut back, so the lake lies open
    away = np.hypot(x, y)
    z = np.where(away < 1000, np.minimum(z, 300 - 0.42 * away), z)
    return lakes.drowned(z, z < 1.2, 8)


source = lakes.usgs("n44w123+n43w123", -122.32, 42.85, -121.93, 43.12)
land = lakes.Land(source, 42.9428, -122.16897, 105, 1882.6, 12000, 16500, near=-40, cell=8, shape=open_view)
land.snows(430, spread=500, steep=40, more=-0.16)
land.woods(600, steep=36, clumps=0.9, fade=300)
paint = lakes.range_paint(0.40, (1.06, 0.98, 0.90), low=((0.012, 0.012, 0.009), (0.060, 0.052, 0.040)))
lakes.hills(land, 26, 16300, 0.74, fine, 0.7, 1700, 1700).data.materials.append(paint)
pick = [5, 5, 5, 1, 1, 1]
lakes.grow("near", land, lakes.trees(1), pick, 40, 700, 8.0, 0.4, 0.95, EYE, 0.7, most=0.4)
far = lakes.trees(2)
lakes.grow("island", land, far, pick, 700, 3600, 5.6, 0.45, 1.1, EYE, 0.7, most=0.9, full=3.2)
lakes.grow("rim", land, far, pick, 3600, 11000, 12.0, 0.9, 1.6, EYE, 0.7, most=0.92, full=3.5)

# where one stands: broken lava and pumice on the rim, with twisted pines at the sides
earth, x, y, z = lakes.ledge(EYE, 3.3, 6.2, fine=fine)
p = Paint("pumice")
scree = p.node("ShaderNodeHueSaturation", None, 0.6, 0.75, 1.0, p.scan("rocky_trail", "diff", 2.0)).outputs[0]
p.put(p.mix(1.0, scree, (1.12, 0.98, 0.84, 1), "MULTIPLY"), p.body.inputs["Base Color"])
bump = p.node("ShaderNodeBump", 0.8, 0.06)
p.put(p.scan("rocky_trail", "disp", 2.0), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
earth.data.materials.append(p.m)
lava = lakes.rocks("boulder_01", "namaqualand_boulder_03", "namaqualand_boulder_04", "namaqualand_boulder_06")
small = lakes.rocks("rock_07", "rock_09", "namaqualand_boulder_05")
lakes.tone(lava + small, 0.45, 0.62, (1.05, 0.98, 0.92))
ground = lambda px, py: float(z[np.unravel_index(np.argmin((x - px) ** 2 + (y - py) ** 2), x.shape)])  # noqa: E731
for k, (px, py, size, turn) in enumerate((
    (-5.4, 6.9, 2.6, 0.3), (-3.6, 5.9, 1.2, 1.9), (-7.2, 8.4, 3.0, 4.0), (4.9, 6.3, 2.0, 2.8), (6.6, 7.8, 3.2, 5.3), (2.9, 5.6, 0.8, 0.9), (-1.7, 5.4, 0.55, 3.3),
)):  # fmt: skip
    lakes.place(lava[k % len(lava)], px, py, ground(px, py) - size * 0.16, size, turn)
n = 5200
i = rng.integers(0, x.size, n)
kit.scatter("stones", small, np.stack([x.ravel()[i], y.ravel()[i], z.ravel()[i] - 0.03], -1), 0.03 + 0.36 * rng.uniform(size=n) ** 6, [1] * len(small), 0.3)
grass, often = lakes.grasses(tall=False)
lakes.tone(grass, 0.7, 0.9, (1.15, 1.0, 0.7))
i = rng.integers(0, x.size, 700)
kit.scatter("grass", grass, np.stack([x.ravel()[i], y.ravel()[i], z.ravel()[i] - 0.02], -1), rng.uniform(0.5, 1.0, 700), often, 0.2)
near = lakes.trees(1, ("pine",)) + lakes.trees(0, ("fir",), "b")
for k, px, py, size, turn in ((0, -7.6, 9.6, 0.42, 0.4), (3, -9.4, 11.5, 0.50, 2.0), (1, 8.3, 10.8, 0.36, 3.6)):
    lakes.place(near[k], px, py, ground(px, py) - 0.3, size, turn, (0.05, 0.06))

COBALT = dict(
    left=((0.0, (1.0, 1.0, 1.0)), (0.2, (0.10, 0.45, 0.62)), (0.6, (0.0, 0.08, 0.2)), (1.0, 0.0)),
    own=((0.0, 0.0), (0.2, (0.004, 0.110, 0.200)), (0.6, (0.003, 0.028, 0.085)), (1.0, (0.002, 0.017, 0.058))),
)
lakes.deep(lakes.plain("floor", (0.1, 0.1, 0.1), look=COBALT), 17000)
lakes.lake(waves=((19.0, 0.3, 0.016), (61.0, -0.4, 0.014), (240.0, 0.15, 0.006)), rough=(0.12, 0.20), calm=0.50, gust=1.2, streak=(900, 1400), far=17000)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 13, 27, 1.5, (0.70, 0.80, 1), 0.13)
else:
    kit.sky("kloofendal_43d_clear_puresky", 118, 38, 6.0, (1, 0.93, 0.82), 0.55)
kit.render(*picture, EYE, PITCH, HALF)
lakes.memory()
