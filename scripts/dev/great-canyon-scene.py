"""The great canyon: the Grand Canyon as measured, from Hopi Point on the south rim, looking down the river to the
west. Rock is scanned and lies in the canyon's own beds: white Kaibab at the rim, red Supai and Redwall, the grey-green
shelf of the Tonto, dark Vishnu schist by the river.

    python scripts/dev/great-canyon-scene.py day /tmp/day.exr 1920 1200 40
"""
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import canyons_near as near_by  # noqa: E402
import canyons_photo as photo  # noqa: E402
import canyons_ridge as ridge  # noqa: E402
import canyons_rock as cut  # noqa: E402
import canyons_truth as truth  # noqa: E402
import scene_kit as kit  # noqa: E402

began = time.time()
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
E, N, BEARING, UP, PITCH, HALF = 395990.0, 3992830.0, 300.0, 5.0, -8.0, 31.0
FINE_SURVEYS = ["AZ_GrandCanyonNP_2019_B19", "AZ_CentralCoconino_B22"]
TILES = ["n37w113", "n37w112", "n37w114", "n36w113"]


def sheet(name, west, south, east, north, step, far):
    box = (E - west, N - south, E + east, N + north)
    box = tuple(round(v / 10) * 10 for v in box)
    z = canyon.survey(f"grand-{name}", box, step, 26912, FINE_SURVEYS, TILES)
    return cut.mended(z, step) if step < 5 else z, box, step, far


ground = canyon.Ground(E, N, BEARING, [
    sheet("near", 1700, 500, 700, 1800, 1, 1500),
    sheet("middle", 7000, 3000, 2500, 7000, 3, 6000),
    sheet("far", 24000, 9000, 9000, 22000, 9, 20000),
    sheet("wide", 62000, 30000, 20000, 60000, 40, 1e9),
])
kit.start()
EYE = float(ground(np.zeros(1), np.zeros(1))[0]) + UP
print("eye", EYE, round(time.time() - began), "s", flush=True)

# heights above the sea where one bed of rock gives way to the next, as geologists have them here
BEDS = (
    (0, (0.130, 0.098, 0.088)),  # Vishnu schist
    (1075, (0.215, 0.145, 0.100)),  # Tapeats sandstone
    (1135, (0.270, 0.190, 0.125)),  # Bright Angel shale: the Tonto shelf
    (1260, (0.320, 0.200, 0.125)),  # Muav limestone
    (1345, (0.345, 0.185, 0.118)),  # Redwall limestone
    (1500, (0.330, 0.165, 0.105)),  # Supai: red ledges
    (1540, (0.390, 0.220, 0.140)),
    (1600, (0.305, 0.150, 0.098)),
    (1650, (0.400, 0.235, 0.155)),
    (1690, (0.300, 0.142, 0.092)),
    (1790, (0.325, 0.140, 0.085)),  # Hermit shale
    (1868, (0.480, 0.350, 0.220)),  # Coconino sandstone: the pale band
    (1965, (0.365, 0.260, 0.170)),  # Toroweap
    (2040, (0.425, 0.325, 0.215)),  # Kaibab limestone
)
SCANS = [canyon.relief(k, 1024) for k in ("marble_cliff_03", "rock_face_03")]
beds = cut.Beds(31, 500, 3200, thick=(5.0, 14.0, 40.0), share=(0.4, 0.35, 0.25), slant=3)
above = truth.Seen("12/S/UF/2022/6/S2A_12SUF_20220601_0_L2A", (371000, 3990300, 405000, 4018000), ground)
flown = photo.Photo((391000, 3991500, 396250, 3996750), 1.75, ground, dark=0.105, even=40)
far_off = photo.Photo((384000, 3990298, 397002, 4003300), 6.0, ground, dark=0.105, even=90)


def colour(x, y, z, n, steep, bed, field):
    """Faces by the bed they are cut in, slopes and shelves as a satellite sees them."""
    shade = beds.shade[bed]
    rock = canyon.beds(z + 7 * field(x, y, 300), BEDS)
    rock = rock * np.exp(0.13 * shade[..., :1] + np.stack([0.02 * shade[..., 1], -0.02 * shade[..., 1], -0.05 * shade[..., 1]], -1))
    seen = above.ground_colour(x, y, 0.70, 1.15)
    near, wide = (f.at(f.lit, x, y)[..., None] for f in (flown, far_off))
    other = wide * far_off.grain(x, y) + (1 - wide) * np.exp(0.10 * field(x, y, 14) + 0.10 * field(x, y, 5))[..., None]
    seen = seen * (near * flown.grain(x, y) + (1 - near) * other)
    # red soil lies under pale dust and broken stone
    dust = np.clip(0.45 + 0.30 * field(x, y, 24) + 0.25 * field(x, y, 7), 0.1, 0.85)[..., None]
    seen = seen * (1 - dust) + dust * (0.55 * seen.mean(-1, keepdims=True) * np.array([1.22, 0.98, 0.80]) + 0.45 * seen)
    # close by, the soil is tan, and what is green on it are plants of our own
    ours = 0.75 * np.clip((3300 - np.hypot(x, y)) / 500, 0, 1)[..., None]
    seen = seen * (1 - ours) + ours * seen.mean(-1, keepdims=True) * np.array([1.36, 0.95, 0.69])
    beyond = np.clip((np.hypot(x, y) - 19000) / 3000, 0, 1)[..., None]
    seen = seen * (1 - beyond) + beyond * np.array([0.215, 0.150, 0.100])
    face = 0.72 * steep[..., None]
    return seen * (1 - face) + rock * face


rockface = cut.stone("rock", (("marble_cliff_03", 26), ("cliff_side", 130), ("cliff_side", 620)),
                     (("aerial_rocks_04", 21), ("aerial_ground_rock", 60), ("aerial_ground_rock", 420)), drip=(5.0, 80.0), stain=0.7, calm=0.5, stony=0.016)
hewn = cut.Cut(ground, beds, much=0.6, slope=(0.55, 1.3))  # what stands on the land stands on this
shown = cut.land(hewn, beds, EYE, HALF, 3.0, 60000, (3000 / fine, 2600 / fine), rockface, colour, SCANS, -0.75,
                 sizes=(45, 210, 900), scale=700, ways=(15, 80, 136), apart=26.0, out=2.0, block=2.4, crack=2.4, rough=0.6)
# the whole of the land, plain and a little lower, for the shadows of what the picture does not show
cut.shadow(ground, shown, 9000, 40000, lower=6)
print("land", round(time.time() - began), "s", flush=True)

# junipers and scrub on every slope that holds soil, as far as one can be made out
bushes = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abc"]), (0.38, 0.35, 0.30), 0.5, share=0.15)
small = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"]), (0.66, 0.58, 0.46), 0.5, share=0.6)


def soil(x, y, z, level):
    clump = 0.5 + 0.5 * np.sin(x / 41 + 2 * np.sin(y / 67)) * np.sin(y / 53 + 2 * np.sin(x / 71))
    lit = flown.at(flown.lit, x, y) * (np.hypot(x, y) > 60)
    # the photograph is too coarse here for a single small shrub: where it shows none, they are speckled by chance
    there = np.maximum(lit * flown.at(flown.bush, x, y), 0.25 + 0.45 * clump) * np.clip((z - 1150) / 500, 0.25, 1)
    return np.clip((level - 0.56) / 0.16, 0, 1) * there


canyon.scrub("junipers", bushes, hewn, HALF, 14, 3400, 4.0, 1.2, 3.0, kit.rng, soil)
canyon.scrub("scrub", small, hewn, HALF, 8, 1500, 2.6, 0.6, 1.8, kit.rng, soil)

# the ridge before us fills a third of the picture, and the survey shows only its large shape
ridge.relief(hewn, beds, HALF, 560, 2700, lambda x, y, z: 0.70 * canyon.beds(z, BEDS), kit.rng)

# the rim underfoot: a limestone ledge from a photograph taken on it (canyons_near.py)
CAMERA = (EYE, PITCH, HALF, height / width)
RIGHT = [(1600, 525), (1535, 523), (1530, 540), (1500, 550), (1495, 570), (1440, 567), (1425, 575), (1420, 590), (1405, 630), (1380, 655), (1350, 695), (1345, 705), (1303, 730), (1300, 760),
         (1295, 800), (1272, 820), (1270, 835), (1228, 862), (1236, 890), (1242, 940), (1263, 955), (1265, 1000), (1270, 1057), (1600, 1057)]
near_by.rock("right rim", 17087015, RIGHT, lambda x, y: ((0.8 * x + 320) / 1600, (0.8 * y + 154) / 1000), lambda x, y: 16 + 0.022 * (1057 - y), CAMERA,
             (0.32, 0.265, 0.20), hue=0.45, soft=0.85)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 62, 10.5, 4.2, (1, 0.38, 0.14), 0.15)
    canyon.tinted_sky((0.80, 0.88, 1.15))
else:
    kit.sky("kloofendal_43d_clear_puresky", 112, 18, 9.0, (1, 0.70, 0.41), 1.25)  # the last hour: red bands, violet shade
    canyon.tinted_sky((0.92, 0.97, 1.08))
cut.only(os.environ.get("CROP"))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
