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
import canyons_photo as photo  # noqa: E402
import canyons_rock as cut  # noqa: E402
import canyons_stream as stream  # noqa: E402
import canyons_truth as truth  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
E, N, BEARING, PITCH, HALF = 326302.0, 4124292.0, 14.0, 7.0, 33.0
SURVEYS, TILES = ["UT_ZionNP_QL1_2016", "UT_ZionNP_QL2_2016"], ["n38w113", "n38w114"]
WATER = 1296.6
EYE = WATER + 3.6


def sheet(name, west, south, east, north, step, far):
    box = tuple(round(v / 10) * 10 for v in (E - west, N - south, E + east, N + north))
    z = canyon.survey(f"zion-{name}", box, step, 26912, SURVEYS, TILES)
    return cut.mended(z, step) if step < 5 else z, box, step, far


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


beds = cut.Beds(23, 1100, 3400, thick=(8.0, 24.0, 70.0), share=(0.3, 0.35, 0.35), slant=24)
kit.start()
# the beds, from the river up: Kayenta ledges, red Navajo sandstone in walls hundreds of metres high, pale above
HIGH = np.array([1290, 1420, 1500, 1660, 1790, 1880, 1960, 2150], float)
ROCK = np.array([(0.250, 0.115, 0.068), (0.265, 0.110, 0.062), (0.310, 0.118, 0.064), (0.335, 0.140, 0.080),
                 (0.400, 0.220, 0.142), (0.455, 0.335, 0.240), (0.470, 0.385, 0.290), (0.330, 0.190, 0.120)])


above = truth.Seen("12/S/UG/2022/6/S2A_12SUG_20220601_0_L2A", (320000, 4119000, 334000, 4139000), measured)
flown = photo.Photo((325000, 4123200, 328000, 4127700), 1.0, measured, dark=0.03)


def colour(x, y, z, n, steep, bed, field):
    lit = flown.at(flown.lit, x, y)[..., None]
    seen = above.ground_colour(x, y, rich=1.3)
    z = z + 16 * field(x, y, 260) + 6 * field(x, y, 40)
    rock = np.stack([np.interp(z, HIGH, ROCK[:, k]) for k in range(3)], -1)
    shade = beds.shade[bed]
    rock = rock * np.exp(0.10 * shade[..., :1] + np.stack([0.02 * shade[..., 1], -0.02 * shade[..., 1], -0.05 * shade[..., 1]], -1))
    # slopes as a satellite sees them, woods and all; finer than it can see, as photographed from an aeroplane
    loose = seen * (lit * flown.grain(x, y) + (1 - lit) * np.exp(0.14 * field(x, y, 11) + 0.12 * field(x, y, 4))[..., None])
    beyond = np.clip((np.hypot(x, y) - 9000) / 3000, 0, 1)[..., None]
    loose = loose * (1 - beyond) + beyond * np.array([0.20, 0.135, 0.085])
    return loose * (1 - steep[..., None]) + rock * steep[..., None]


SCANS = [canyon.relief(k, 1024) for k in ("marble_cliff_03", "rock_face_03")]
rock = cut.stone("rock", (("marble_cliff_03", 30), ("cliff_side", 150), ("cliff_side", 560)),
                 (("aerial_rocks_04", 19), ("aerial_ground_rock", 45), ("aerial_ground_rock", 260)), drip=(8.0, 190.0), layers=0.8, calm=0.35, stony=0.014)
shown = cut.land(cut.Cut(ground, beds, much=0.35, slope=(0.8, 1.7)), beds, EYE, HALF, 6.0, 30000, (3000 / fine, 2500 / fine), rock, colour, SCANS, -0.75,
                 sizes=(50, 240, 1000), scale=600, ways=(12, 74, 128), apart=30.0, out=2.2, block=3.2, crack=4.0, rough=0.7)
cut.shadow(measured, shown, 4000, 12000, 1500, 5)

# the river
TONE = ((1.02, 0.90, 0.78), 0.38, 0.85)
DEPTH = dict(clear=(1.2, 0.75, 1.15), body=(0.042, 0.072, 0.042))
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
willow = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcde"]), (0.80, 0.74, 0.62), 0.4)
kit.scatter("willow", willow, at[luck >= 0.93], r.uniform(0.7, 1.7, (luck >= 0.93).sum()), [1] * 5, 0.10)
trees = canyon.scan("tree_small_02", ["tree_small_02_LOD1"], (1.05, 0.97, 0.80), 0.2, 0.9) + canyon.scan("island_tree_02", ["island_tree_02_LOD1"], (1, 1, 0.9), 0.2, 0.9)
cut.vary(trees, (0.82, 0.76, 0.66), 0.35, share=0.12)
n = 900
y = 26 + 1100 * r.random(n) ** 1.7
u = r.choice([-1, 1], n) * (13 + (12 + 0.16 * y) * r.random(n) + 0.03 * y)
x = middle(y) + u
z = ground(x, y)
ok = z < WATER + 26
kit.scatter("cottonwoods", trees, np.stack([x, y, z - 0.2], -1)[ok], r.uniform(2.0, 3.6, ok.sum()), [3, 1], 0.06)
shrubs = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abc"]), (0.55, 0.52, 0.44), 0.4)


def bushy(x, y, z, level):
    """They stand where the photograph shows them; where it shows only shade, by chance."""
    lit = flown.at(flown.lit, x, y)
    chance = 0.35 * (0.35 + 0.45 * np.sin(x / 51 + np.sin(y / 37)) * np.sin(y / 67))
    return np.clip((level - 0.58) / 0.14, 0, 1) * (z > WATER + 8) * (lit * flown.at(flown.bush, x, y) + (1 - lit) * chance)


canyon.scrub("slopes", shrubs, ground, HALF, 160, 2600, 3.6, 0.9, 4.2, r, bushy)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", -118, 17, 4.6, (1, 0.40, 0.16), 0.20)
    canyon.tinted_sky((0.66, 0.82, 1.22))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -112, 43, 6.0, (1, 0.90, 0.74), 0.75)
cut.only(os.environ.get("CROP"))
bpy.context.scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
