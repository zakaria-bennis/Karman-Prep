"""The coast: tall scanned sea cliffs (Poly Haven, CC0) one behind another into the haze, seen from a clifftop above a
long low swell.

    A=scripts/dev/places/assets.py
    python $A 8k coastal_cliff_02 coastal_cliff_04
    python $A 8k belfast_sunset_puresky pizzo_pernice_puresky
    python $A 4k coastal_cliff_01 coast_land_rocks_02 coast_land_rocks_03 aerial_grass_rock coast_sand_rocks_02 coast_land_rocks_01 marble_cliff_05
    python $A 2k grass_medium_01 grass_medium_02
    python $A 1k shrub_02
    python $A 2k searsia_lucida namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    for l in day night; do python scripts/dev/coast-scene.py $l /tmp/coast/$l.exr 2560 1600 192; done
"""
import importlib
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
from scipy.ndimage import grey_dilation  # noqa: E402

import coasts_land as land  # noqa: E402
import coasts_sea as sea  # noqa: E402
import scene_kit as kit  # noqa: E402
from coasts_water import Water, wet  # noqa: E402

more = importlib.import_module("heights-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 23.0, -5.5, 27.0
scene = kit.start()
rng = land.rng

# the shore: headlands one behind another, from beside the camera into the distance
SHORE = np.array([(96, 40), (78, 95), (50, 150), (44, 185), (82, 235), (96, 300), (60, 372), (18, 420), (14, 462), (70, 540), (100, 660), (40, 790), (-28, 860), (-30, 930), (60, 1060), (90, 1300), (-20, 1560), (-120, 1660), (-110, 1800), (80, 2100)], float) - (8, 0)
land.cliffs(SHORE, lambda at: "coastal_cliff_02" if at < 60 or 330 < at < 640 or 900 < at < 1200 else "coastal_cliff_04", 3.3, talls=(1.0, 1.22, 0.85, 1.1))
land.put("coastal_cliff_04", 34, 236, -40, 1.7, -4.5)  # a low shelf of fallen rock between two headlands
clouds = land.points()
land.grass_edge(lambda x: 3.3 + 0.95 * np.maximum(x + 0.2, 0) ** 0.8 + 0.25 * land.roll(x, 0 * x, 11), lambda x, y: EYE - 1.75 + 0.10 * x + 0.06 * land.roll(x, y, 7), -3.5, 6.5)

# the land behind the cliffs, rising to low hills
def hill(x, y, back):
    z = 20 + 24 * (1 - np.exp(-np.maximum(back - 4, 0) / 11)) + 46 * (1 - np.exp(-np.maximum(back - 35, 0) / 260)) * (1 + 0.35 * land.roll(x, y, 2600))
    return z + (land.roll(x, y, 420) * 3.2 + land.roll(x, y, 90) * 0.7) * np.clip(back / 60, 0, 1)


X, Y, Z = land.joined(clouds, hill, 620, 2150)
# no steep sheet anywhere: rock is always a scan, and what joins two scans is a slope that plants can hold on to
j, i = np.mgrid[-14:15, -14:15]
Z = np.where(np.isfinite(Z), -grey_dilation(-np.where(np.isfinite(Z), Z, 999.0).astype("f4"), structure=-(np.hypot(i, j) * 1.6 * 0.62).astype("f4")), np.nan)
Z = np.where(np.isfinite(Z), Z + 0.35 * land.roll(X, Y, 6) + 0.6 * land.roll(X, Y, 17), np.nan)
land.sheet("hills", X, Y, Z).data.materials.append(land.turf("turf"))


# what grows there, plant by plant: a hill that is only a picture from the air looks like cloth
def strew(name, things, apart, size, weights, where, near=0, far=2100, lean=0.1):
    n = int((X.max() - X.min()) * (far - near) / apart**2)
    q = np.stack([rng.uniform(X.min(), X.max(), n), rng.uniform(near, far, n)], -1)
    q = q[(np.abs(q[:, 0]) < q[:, 1] * 0.62 + 12) & (rng.uniform(size=n) < where(q[:, 0], q[:, 1]))]
    cell = X[0, 1] - X[0, 0]
    r, c = ((q[:, 1] - Y[0, 0]) / cell).round().astype(int).clip(1, len(Z) - 2), ((q[:, 0] - X[0, 0]) / cell).round().astype(int).clip(1, Z.shape[1] - 2)
    z = Z[r, c]
    steep = np.hypot(Z[r, c + 1] - Z[r, c - 1], Z[r + 1, c] - Z[r - 1, c]) / (2 * cell)
    ok = np.isfinite(z) & np.isfinite(steep) & (steep < 2.2)
    q, z = q[ok], z[ok]
    print(name, len(q), flush=True)
    kit.scatter(name, things, np.stack([q[:, 0], q[:, 1], z - 0.1], -1), rng.uniform(*size, len(q)), weights, lean)["not_rock"] = True


gorse = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcdef"])
more.recolour(gorse, 0.8, 0.55, (1.0, 1.0, 0.8))
heath = kit.grab("shrub_02", [f"shrub_02_{k}_LOD0" for k in "abcd"])
more.recolour(heath, 0.7, 0.8, (1.15, 1.0, 0.75))
tufts = kit.grab("grass_medium_02", [f"grass_medium_02_{k}" for k in "bcde"])
patchy = lambda metres, more_: lambda x, y: np.clip(0.5 * land.roll(x, y, metres) + 0.4 * land.roll(x + 50, y, metres / 5) + more_, 0, 1)  # noqa: E731
strew("gorse", gorse, 3.2, (0.35, 1.1), [1] * 6, patchy(260, -0.02))
strew("heath", heath, 2.0, (0.5, 1.5), [1] * 4, patchy(130, 0.15), far=1100)
strew("tufts", tufts, 0.8, (1.2, 2.6), [1] * 4, patchy(60, 0.55), far=560)
strew("stones", more.boulders(0.4, 0.8, (1.0, 0.97, 0.92)), 9.0, (0.3, 1.5), [1] * 5, patchy(90, -0.3), far=900, lean=0.6)

# fallen rock at the cliffs' feet, half in the water
for x, y, size in ((23, 112, 1.5), (30, 121, 1.1), (18, 126, 0.9), (37, 108, 1.3), (27, 134, 1.6), (46, 101, 1.0), (15, 139, 0.8), (33, 146, 1.2), (57, 92, 1.4), (66, 84, 1.0), (21, 152, 0.7)):
    land.put(rng.choice(["coast_land_rocks_02", "coast_land_rocks_03"]), x, y, rng.uniform(0, 360), size, -0.55 * size)
clouds = land.points()

sea.region(-70, 130, 60, 520, 0.2)
# two swells from two storms, crossing: one alone lies on the sea in ruled lines
waves = np.concatenate([sea.waves(((88, 0.13), (61, 0.10)), (0.42, -0.90), wind=0.022, longest=9.0), sea.waves(((37, 0.05), (24, 0.03)), (-0.35, -0.94), wind=0.006, longest=14.0)])
water = Water(clouds, EYE, HALF, [0.0], waves, (20, 100, 80, 200), kit.ASSETS, False, down=26, foam=dict(strong=3.6, reach=6.0, fade=0.20, churn=1.7), fine=(0.03, 0.08))
away = np.load(f"{water.kept}/away.npy")
land.bed(lambda x, y: sea.read(away, x, y, 60.0), lambda d: -0.5 - 9 * (1 - np.exp(-d / 26)), -70, 130, 60, 520)
for o in land.SCANS.values():
    for skin in o.data.materials:
        land.cracked(skin)
        wet(skin, 3.4)

if light == "night":
    land.sky("belfast_sunset_puresky", 12, 4, 0.09, (1, 0.50, 0.24), 0.075, 40.0, (1.0, 0.80, 1.16), 1.12)
    land.sun(11, 3.5)
    land.graze(52, 9, 1.1, (1, 0.55, 0.42))
    bpy.data.objects["sun"].visible_transmission = False
else:
    land.sky("pizzo_pernice_puresky", 52, 38, 6.5, (1, 0.92, 0.80), 1.15)
    land.sun(72, 38)

scene.view_layers[0].use_pass_object_index = True
land.photograph(out, width, height, samples, EYE, PITCH, HALF)  # both with their own sky: the night here is a dusk
