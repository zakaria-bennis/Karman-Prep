"""The Zion valley: the Virgin River on the floor of Zion Canyon, Utah, looking up to its towers, all as measured
(US Geological Survey, 1 m). The river's bed, stones, grass and cottonwoods are scans.

    python scripts/dev/zion-valley-scene.py day /tmp/day.exr 1920 1200 40
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import canyons_stream as stream  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
E, N, BEARING, PITCH, HALF = 326302.0, 4124292.0, 14.0, 7.0, 33.0
SURVEYS, TILES = ["UT_ZionNP_QL1_2016", "UT_ZionNP_QL2_2016"], ["n38w113", "n38w114"]
WATER = 1296.6
EYE = WATER + 3.6


def sheet(name, west, south, east, north, step, far):
    box = tuple(round(v / 10) * 10 for v in (E - west, N - south, E + east, N + north))
    return canyon.survey(f"zion-{name}", box, step, 26912, SURVEYS, TILES), box, step, far


measured = canyon.Ground(E, N, BEARING, [
    sheet("near", 1100, 500, 1500, 2000, 1, 1900),
    sheet("far", 4000, 1500, 6000, 9000, 3, 8000),
    sheet("wide", 16000, 6000, 20000, 34000, 20, 1e9),
])


def middle(y):
    y = np.asarray(y, float)
    return 0.8 + 2.2 * np.sin(y / 19 + 0.4) + 0.0032 * np.maximum(0, y - 25) ** 2 * np.exp(-np.maximum(0, y - 25) / 160)


def half(y):
    return 5.2 + 0.8 * np.sin(np.asarray(y) / 13 + 1)


def ground(x, y):
    """The measured land, with the river's own channel let into the valley floor."""
    z = measured(x, y)
    away = np.abs(x - middle(y))
    bank = WATER + 0.72 + 0.055 * np.clip(away - 13, 0, 60)
    mix = np.clip((away - 26) / 55, 0, 1) + np.clip((y - 380) / 120, 0, 1)
    mix = np.clip(mix, 0, 1)
    floor = bank * (1 - mix) + np.maximum(z, WATER + 0.6) * mix
    under = np.clip((13 - away) / 2.6, 0, 1) * np.clip((430 - y) / 20, 0, 1)
    return floor - 2.4 * under * under * (3 - 2 * under)


kit.start()
BEDS = (
    (0, (0.230, 0.120, 0.075)),
    (1420, (0.285, 0.130, 0.075)),  # Kayenta ledges
    (1500, (0.330, 0.150, 0.085)),  # Navajo sandstone: red below
    (1680, (0.365, 0.185, 0.110)),
    (1800, (0.420, 0.275, 0.185)),  # pink
    (1900, (0.500, 0.390, 0.285)),  # and white above
    (2080, (0.350, 0.200, 0.130)),
)
SCANS = [canyon.relief(k, 1024) for k in ("marble_cliff_03", "marble_cliff_04")]
rock = canyon.stone("rock", (("marble_cliff_04", 44), ("marble_cliff_04", 130), ("marble_cliff_03", 520)),
                    (("aerial_ground_rock", 18), ("coast_land_rocks_01", 90), ("coast_land_rocks_01", 420)), 0.9)
canyon.land(ground, EYE, HALF, 6.0, 30000, (2700 / fine, 2100 / fine), kit.rng, rock, BEDS, SCANS,
            dust=(0.300, 0.165, 0.095), green=(0.085, 0.100, 0.040), sizes=(50, 210, 900), rough=1.35, gentle=0.02, scale=600, much=0.75)
canyon.shadow(measured, 4000, 12000, 1500, 100, 5)

# the river
TONE = ((1.10, 0.92, 0.76), 0.15, 1.0)
DEPTH = dict(clear=(1.1, 0.42, 0.62), body=(0.045, 0.150, 0.095))
run = stream.Stream(middle, half, lambda y: 0.75 + 0.25 * np.sin(np.asarray(y) / 11), WATER, 13, (3.0, 425), (TONE, DEPTH), 0.8)
run.floor("ganges_river_pebbles", 2.9, grid=(int(1000 / fine), int(500 / fine), int(800 / fine)))
run.water(kit.rng, 8.5, grid=(int(1100 / fine), int(600 / fine), int(700 / fine)), strong=1.25)
wet = lambda asset, names: stream.scan(asset, names, *TONE, level=WATER, **DEPTH)
big = [wet(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD1"])[0] for k in (2, 3, 4, 5, 6)] + wet("boulder_01", ["boulder_01_LOD1"])
small = wet("namaqualand_rocks_01", [f"namaqualand_rocks_01_{k}_LOD3" for k in "abcd"]) + wet("namaqualand_boulders_01", [f"namaqualand_boulders_01_{k}_LOD0" for k in "ab"])
run.strew(kit.rng, "boulders", big, 90, (8, 170), 0.35, 1.25, 0.25, 0.9)
run.strew(kit.rng, "stones", small, 2600, (4, 120), 0.6, 2.4, 0.05, 0.7)

# grass and willow on the banks, then the cottonwoods
r = kit.rng
n = 26000
y = 4 + 190 * r.random(n) ** 1.5
u = r.choice([-1, 1], n) * (half(y) * 1.5 + 34 * r.random(n) ** 1.7)
x = middle(y) + u
z = np.where(np.abs(u) < 11, run.bed(u, y), ground(x, y))
ok = (z > WATER + 0.22) & (r.random(n) < np.clip(0.65 + 0.4 * run.rough(x, y, 9), 0.05, 1))
at = np.stack([x, y, z - 0.03], -1)[ok]
luck = r.random(len(at))
grass = kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("large_a", "large_b", "tall_a", "tall_b", "tall_c")])
kit.scatter("grass", grass, at[luck < 0.93], r.uniform(2.2, 4.8, (luck < 0.93).sum()), [1] * 5, 0.12)
willow = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcde"])
kit.scatter("willow", willow, at[luck >= 0.93], r.uniform(0.7, 1.7, (luck >= 0.93).sum()), [1] * 5, 0.10)
trees = canyon.scan("tree_small_02", ["tree_small_02_LOD1"], (1.05, 0.97, 0.80), 0.2, 0.9) + canyon.scan("island_tree_02", ["island_tree_02_LOD1"], (1, 1, 0.9), 0.2, 0.9)
n = 900
y = 26 + 1100 * r.random(n) ** 1.7
u = r.choice([-1, 1], n) * (13 + (12 + 0.16 * y) * r.random(n) + 0.03 * y)
x = middle(y) + u
z = ground(x, y)
ok = z < WATER + 26
kit.scatter("cottonwoods", trees, np.stack([x, y, z - 0.2], -1)[ok], r.uniform(2.0, 3.6, ok.sum()), [3, 1], 0.06)
shrubs = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abc"])
canyon.scrub("slopes", shrubs, ground, HALF, 160, 2200, 8.0, 1.0, 3.4, r,
             lambda x, y, z, level: np.clip((level - 0.62) / 0.14, 0, 1) * (z > WATER + 8) * (0.35 + 0.45 * np.sin(x / 51 + np.sin(y / 37)) * np.sin(y / 67)))

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", -118, 17, 4.6, (1, 0.40, 0.16), 0.20)
    canyon.tinted_sky((0.66, 0.82, 1.22))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -112, 43, 6.0, (1, 0.90, 0.74), 0.75)
bpy.context.scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
