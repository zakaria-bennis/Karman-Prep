"""The river bend: Horseshoe Bend of the Colorado in Arizona, as measured (US Geological Survey, 1 m). The river goes
round a tower of Navajo sandstone three hundred metres down; scanned sandstone lies on it all.

    python scripts/dev/river-bend-scene.py day /tmp/day.exr 1920 1200 40
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
E, N, BEARING, EYE, PITCH, HALF = 454470.0, 4080862.0, 285.0, 1276.0, -20.0, 38.0
SIDE = canyon.spread(HALF, PITCH)
WATER = 953.5
SURVEYS, TILES = ["AZ_NorthEast_D23", "AZ_CentralCoconino_B22"], ["n37w112", "n37w113", "n38w112"]


def sheet(name, west, south, east, north, step, far):
    box = tuple(round(v / 10) * 10 for v in (E - west, N - south, E + east, N + north))
    return canyon.survey(f"bend-{name}", box, step, 26912, SURVEYS, TILES), box, step, far


ground = canyon.Ground(E, N, BEARING, [
    sheet("near", 2300, 1300, 500, 2100, 1, 2100),
    sheet("far", 16000, 7000, 3000, 14000, 6, 13000),
    sheet("wide", 60000, 30000, 12000, 50000, 40, 1e9),
])
kit.start()
BEDS = (
    (0, (0.175, 0.082, 0.047)),
    (985, (0.225, 0.105, 0.058)),
    (1040, (0.290, 0.140, 0.074)),
    (1085, (0.215, 0.098, 0.055)),
    (1130, (0.300, 0.148, 0.080)),
    (1190, (0.245, 0.115, 0.064)),
    (1225, (0.325, 0.170, 0.095)),
    (1265, (0.345, 0.195, 0.115)),
)
SCANS = [canyon.relief(k, 1024) for k in ("marble_cliff_05", "marble_cliff_06")]
rock = canyon.stone("rock", (("marble_cliff_04", 34), ("marble_cliff_03", 90), ("marble_cliff_03", 420)),
                    (("aerial_ground_rock", 31), ("coast_land_rocks_01", 140), ("aerial_ground_rock", 560)), 0.8)
canyon.land(ground, EYE, SIDE, 70.0, 50000, (2700 / fine, 2100 / fine), kit.rng, rock, BEDS, SCANS,
            dust=(0.290, 0.155, 0.085), green=(0.16, 0.135, 0.075), sizes=(46, 200, 900), rough=0.8, gentle=0.02, scale=700, level=(0.70, 0.90), much=0.40, low=-1.35)
canyon.shadow(ground, 3000, 20000, 1500, 60, 3)
canyon.river(kit.rng, ground, EYE, SIDE, 200, 9000, WATER, (0.005, 0.028, 0.017), (0.050, 0.075, 0.036), 5.0)

# tamarisk and willow in a green line along the water, thin scrub elsewhere
bushes = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abc"])
canyon.scrub("bank", bushes, ground, SIDE, 250, 2600, 3.4, 1.5, 3.8, kit.rng,
             lambda x, y, z, level: np.clip((z - WATER - 0.4) / 0.6, 0, 1) * np.clip((WATER + 9 - z) / 6, 0, 1) * 0.9)
canyon.scrub("scrub", bushes, ground, SIDE, 150, 2600, 6.5, 0.5, 1.6, kit.rng,
             lambda x, y, z, level: np.clip((level - 0.8) / 0.1, 0, 1) * (z > WATER + 6) * (0.35 + 0.4 * np.sin(x / 47 + np.sin(y / 31)) * np.sin(y / 59)))

# the broken edge underfoot
warm = ((1.22, 0.80, 0.55), 0.1, 0.95)
cliff = canyon.scan("namaqualand_cliff_02", ["namaqualand_cliff_02_LOD1"], *warm)[0]
face = canyon.scan("rock_face_01", ["rock_face_01"], *warm)[0]
stones = [canyon.scan(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD1"], *warm)[0] for k in (2, 3, 4)]
canyon.put(cliff, (-19.5, 17.5, EYE - 22.5), (0, 3, 40), 1.2)
canyon.put(cliff, (20.5, 18.0, EYE - 24.0), (0, -3, -48), 1.2)
canyon.put(face, (16.0, 14.5, EYE - 19.6), (0, 0, -20), 1.5)
canyon.put(stones[1], (-14.0, 15.5, EYE - 14.6), (0, 0, 30), 1.1)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 64, 13, 3.4, (1, 0.40, 0.16), 0.15)
    canyon.tinted_sky((0.72, 0.84, 1.25))
else:
    kit.sky("kloofendal_43d_clear_puresky", 84, 34, 5.6, (1, 0.86, 0.68), 0.55)
import bpy  # noqa: E402

bpy.context.scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
