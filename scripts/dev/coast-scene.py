"""The coast: tall scanned sea cliffs (Poly Haven, CC0) one behind another into the haze, seen from a clifftop above a
long low swell.

    A=scripts/dev/places/assets.py
    python $A 8k coastal_cliff_02 coastal_cliff_04
    python $A 4k coastal_cliff_01 aerial_grass_rock coast_sand_rocks_02 belfast_sunset_puresky table_mountain_1_puresky
    python $A 2k grass_medium_01 grass_medium_02 coast_rocks_05
    python scripts/dev/coast-scene.py day /tmp/day.exr 1920 1200 64
    python scripts/dev/coast-scene.py day /tmp/film-day 1280 800 16 <first> <last>    the moving water, FPS a second
Then scripts/dev/coasts-film.py.
"""
import math
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as land  # noqa: E402
import coasts_sea as sea  # noqa: E402
import scene_kit as kit  # noqa: E402
from coasts_water import Water, wet  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
frames = range(int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 6 else None
EYE, PITCH, HALF = 23.0, -5.5, 27.0
FPS, BAND = 15, 0.40  # the moving water: pictures a second, and where its band starts (0 is the top)
scene = kit.start()

# the shore: headlands one behind another, from beside the camera into the distance
SHORE = np.array([(96, 40), (78, 95), (50, 150), (44, 185), (82, 235), (96, 300), (60, 372), (18, 420), (14, 462), (70, 540), (100, 660), (40, 790), (-28, 860), (-30, 930), (60, 1060), (90, 1300), (-20, 1560), (-120, 1660), (-110, 1800), (80, 2100)], float) - (8, 0)
stands = land.cliffs(SHORE, lambda at: "coastal_cliff_02" if at < 700 or 900 < at < 1200 else "coastal_cliff_04", 3.3)
for x, y, turn, size, z, tall in ((22, 196, 20, 5.5, -2.6, 1.6), (34, 168, 140, 3.0, -1.3, 1.2), (-6, 446, 80, 7, -3.4, 2.0), (56, 262, 200, 4, -2, 1.1), (-52, 905, 10, 11, -5, 2.2)):
    land.put("coast_rocks_05", x, y, turn, size, z, tall=tall)
clouds = land.points()
land.grass_edge(lambda x: 3.3 + 0.95 * np.maximum(x + 0.2, 0) ** 0.8 + 0.25 * land.roll(x, 0 * x, 11), lambda x, y: EYE - 1.75 + 0.10 * x + 0.06 * land.roll(x, y, 7), -3.5, 6.5)

# the land behind the cliffs, rising to low hills
X, Y, back = land.behind(stands, 3, 900, soften=4)
Z = 25.0 + 12 * (1 - np.exp(-(back - 3) / 9)) + 46 * (1 - np.exp(-np.maximum(back - 30, 0) / 260)) * (1 + 0.35 * land.roll(X, Y, 2600))
Z += land.roll(X, Y, 420) * 3.2 * np.clip(back / 60, 0, 1) + land.roll(X, Y, 90) * 0.7
Z = land.meet(clouds, X, Y, Z)
Z[:, 0] = -2  # its near edge goes down behind the cliffs
land.sheet("hills", X, Y, Z).data.materials.append(land.turf("turf"))

sea.region(-70, 130, 60, 520, 0.2)
waves = sea.waves(((88, 0.15), (66, 0.10), (47, 0.05)), (0.42, -0.90), wind=0.020)
moments = [n / FPS for n in range(int(sea.LOOP * FPS))]
water = Water(clouds, EYE, HALF, moments if frames else moments[:1], waves, (20, 100, 80, 200), kit.ASSETS, bool(frames), down=26,
              foam=dict(strong=3.2, reach=4.2, fade=0.22, churn=0.8), fine=(0.03, 0.08))
away = np.load(f"{water.kept}/away.npy")
land.bed(lambda x, y: sea.read(away, x, y, 60.0), lambda d: -0.5 - 9 * (1 - np.exp(-d / 26)), -70, 130, 60, 520)
for o in land.SCANS.values():
    for skin in o.data.materials:
        wet(skin, 2.2)

if light == "night":
    kit.sky("belfast_sunset_puresky", 12, 4, 0.7, (1, 0.50, 0.24), 0.17)
    land.tint_sky(9.0, (1.0, 0.89, 1.12))
    land.sun(11, 3.5)
    land.graze(52, 9, 2.4, (1, 0.50, 0.27))
    bpy.data.objects["sun"].visible_transmission = False
else:
    kit.sky("table_mountain_1_puresky", 46, 38, 6.5, (1, 0.92, 0.80), 1.1)
    land.tint_sky(30.0)
    land.sun(72, 38)

scene.render.use_persistent_data = True
scene.view_layers[0].use_pass_object_index = True
if frames:
    os.makedirs(out, exist_ok=True)
    r = scene.render
    r.use_border = r.use_crop_to_border = True
    r.border_min_y, r.border_max_y = 0, 1 - BAND
    ready = False
    for n in frames:
        path = f"{out}/{n:04d}.exr"
        if os.path.exists(path):
            continue
        began = time.time()
        water.at(moments[n % len(moments)])
        if ready:
            r.filepath = path
            bpy.ops.render.render(write_still=True)
        else:
            kit.render(path, width, height, samples, EYE, PITCH, HALF)
            ready = True
        print("frame", n, round(time.time() - began, 1), "s", flush=True)
else:
    kit.render(out, width, height, samples, EYE, PITCH, HALF)
