"""The blue crater: Crater Lake and Wizard Island, Oregon, from the pines on its western rim, on a summer evening and under
the moon. Measured land (US Geological Survey, 1 m, public domain); scanned stones and trees (Poly Haven, CC0).
public/places/blue-crater/CREDITS.md

    for l in day night; do python scripts/dev/blue-crater-scene.py $l /tmp/crater/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py blue-crater /tmp/crater eye=278 pitch=-8 half=33 day=1.6 night=2.0 swell=0.3 sky=479511:0:1:0.7:0.56 stars=42.93:62:21:0.045:-120
"""
import importlib
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import distance_transform_edt

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402
import lakes_trees  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF, LEVEL = 278.0, -8.0, 33.0, 1880.5
DAY = 1.6, "479511:0:1:0.7:0.56"  # as for lakes-plate.py: the water shows it


def crater(z, x, y):
    """The bottom falls away from every shore: a pale ledge first, then nothing but blue."""
    off = distance_transform_edt(z < 0.6) * 5
    return np.where(z < 0.6, -np.minimum(0.4 + off * 0.16, 9.5), z)


source = lakes.lidar("OR_SouthEast_D22", "+".join(f"10_x{x}y{y}" for x in (56, 57, 58) for y in (475, 476, 477)), -122.20, 42.89, -122.03, 43.00)
source = np.where(np.isnan(source[0]), LEVEL, source[0]), *source[1:]
land = lakes.Land(source, 42.93073, -122.16783, 62, LEVEL, 7600, 11500, near=-60, cell=5, shape=crater)
land.snows(620, spread=900, steep=44, more=-0.22)
land.woods(560, steep=41, clumps=0.42, fade=520)
groups = lakes.soft(land.z.shape, (15, 6, 3), 21)
land.wood *= np.clip(0.86 + 0.8 * groups, 0.15, 1)
land.scree = np.clip(0.86 + 0.2 * land.patchy, 0, 1)
PUMICE = (0.30, 0.70, (1.10, 0.90, 0.78))
paint = lakes.range_paint(0.44, (1.14, 0.96, 0.86), grass=PUMICE, scale=0.45, shore=False, wet=0.3, bare=(0.62, 0.95), rock="marble_cliff_04", low=((0.030, 0.026, 0.018), (0.085, 0.072, 0.050)))
#: the clearest and bluest water there is
BLUE = dict(
    left=((0.0, (1.0, 1.0, 1.0)), (0.06, (0.35, 0.75, 0.75)), (0.2, (0.05, 0.30, 0.40)), (0.6, 0.0), (1.0, 0.0)),
    own=((0.0, 0.0), (0.06, (0.004, 0.050, 0.055)), (0.2, (0.005, 0.055, 0.085)), (0.6, (0.005, 0.026, 0.066)), (1.0, (0.005, 0.019, 0.050))),
)
lakes.wetted(lakes.Paint("", paint), look=BLUE)
lakes.hills(land, 2, 11400, 0.76, fine, 0.12, 2500, 2700, blocks=((52, 5.5), (21, 3.0))).data.materials.append(paint)
lakes.deep(paint, 10500)

trees = lakes_trees.clothed(lakes.trees(2), 2, 1)
lakes.tone(trees, 0.85, 0.80, (0.84, 1.0, 0.84))
pick = [3] * 6 + [2] * 6
lakes.grow("island", land, trees, pick, 700, 3600, 5.6, 0.35, 1.05, EYE, 0.75, shrink=1200, most=0.90, full=4.5)
lakes.grow("rim", land, trees, pick, 3600, 11000, 13.0, 0.5, 1.2, EYE, 0.75, shrink=1500, most=0.7, full=3.2)

# where one stands: pumice, lava stones and the bent pines of the rim
ground = lambda x, y: land.at(land.z, *np.atleast_1d(x, y))  # noqa: E731
drop = lakes.rocks("namaqualand_boulder_02", "namaqualand_boulder_04", "coast_rocks_05", "boulder_01")
lakes.tone(drop, 0.35, 0.72, (1.04, 0.98, 0.92))
n = 900
y = 7 + 90 * rng.uniform(size=n) ** 1.6
x = rng.uniform(-0.9, 0.9, n) * (y + 3)
size = 0.15 + 1.8 * rng.uniform(size=n) ** 5
kit.scatter("lava", drop, np.stack([x, y, ground(x, y) - size * 0.25], -1), size, [1] * len(drop), 0.3)
near = lakes_trees.clothed(lakes.trees(1, ("fir",)), 1, 8)
lakes.tone(near, 0.95, 0.85, (0.84, 1.0, 0.80))
for k, (x, y, size, turn) in enumerate(((-9.4, 13.5, 0.62, 0.7), (-14.5, 19.0, 0.86, 2.2), (13.6, 18.0, 0.70, 4.0), (-7.6, 17.0, 0.52, 3.1), (21.0, 25.0, 0.95, 1.2))):
    lakes.place(near[k % 3], x, y, float(ground(x, y)[0]) - 0.3, size, turn, (0.02, 0.06))

water.still(EYE, HALF, 31, wind=0.0034, shortest=0.8, longest=12.0, breath=300.0, calm=0.02, far=1.55)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", 120, 36, 2.6, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(-120)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 118, 27, 5.6, (1, 0.90, 0.76), 0.7)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
print("pines", [[round(float(v), 1) for v in o.dimensions] for o in near], [round(float(ground(x, y)[0]), 1) for x, y in ((-9.4, 13.5), (13.6, 18.0))])
print("ground", float(ground(0.0, 0.0)[0]), [round(float(ground(0.0, float(q))[0]), 1) for q in (5, 10, 20, 40, 80, 200)])
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
