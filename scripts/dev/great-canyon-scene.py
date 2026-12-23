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
import canyons_photo as photo  # noqa: E402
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
flown = photo.Photo((391000, 3991500, 396250, 3996750), 1.75, ground, dark=0.03, even=40)
far_off = photo.Photo((384000, 3990298, 397002, 4003300), 6.0, ground, dark=0.03, even=90)


def colour(x, y, z, n, steep, bed, field):
    """Faces by the bed they are cut in, slopes and shelves as a satellite sees them."""
    shade = beds.shade[bed]
    rock = canyon.beds(z + 7 * field(x, y, 300), BEDS)
    rock = rock * np.exp(0.13 * shade[..., :1] + np.stack([0.02 * shade[..., 1], -0.02 * shade[..., 1], -0.05 * shade[..., 1]], -1))
    seen = above.ground_colour(x, y, 0.70, 1.3)
    near, wide = (f.at(f.lit, x, y)[..., None] for f in (flown, far_off))
    other = wide * far_off.grain(x, y) + (1 - wide) * np.exp(0.10 * field(x, y, 14) + 0.10 * field(x, y, 5))[..., None]
    seen = seen * (near * flown.grain(x, y) + (1 - near) * other)
    beyond = np.clip((np.hypot(x, y) - 19000) / 3000, 0, 1)[..., None]
    seen = seen * (1 - beyond) + beyond * np.array([0.215, 0.150, 0.100])
    face = 0.55 * steep[..., None]
    return seen * (1 - face) + rock * face


rockface = cut.stone("rock", (("marble_cliff_03", 26), ("cliff_side", 130), ("cliff_side", 620)),
                     (("aerial_rocks_04", 21), ("aerial_ground_rock", 60), ("aerial_ground_rock", 420)), drip=(5.0, 80.0), stain=0.7, calm=0.35, stony=0.014)
shown = cut.land(cut.Cut(ground, beds, much=0.6, slope=(0.55, 1.3)), beds, EYE, HALF, 3.0, 60000, (3000 / fine, 2600 / fine), rockface, colour, SCANS, -0.75,
                 sizes=(45, 210, 900), scale=700, ways=(15, 80, 136), apart=26.0, out=2.0, block=2.4, crack=2.4, rough=0.6)
# the whole of the land, plain and a little lower, for the shadows of what the picture does not show
cut.shadow(ground, shown, 9000, 40000, lower=6)
print("land", round(time.time() - began), "s", flush=True)

# junipers and scrub on every slope that holds soil, as far as one can be made out
bushes = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abc"]), (0.50, 0.48, 0.40), 0.5, share=0.15)
small = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"]), (0.66, 0.58, 0.46), 0.5, share=0.6)


def soil(x, y, z, level):
    clump = 0.5 + 0.5 * np.sin(x / 41 + 2 * np.sin(y / 67)) * np.sin(y / 53 + 2 * np.sin(x / 71))
    lit = flown.at(flown.lit, x, y) * (np.hypot(x, y) > 60)
    there = lit * flown.at(flown.bush, x, y) + (1 - lit) * (0.08 + 0.25 * clump) * np.clip((z - 1150) / 500, 0.25, 1)
    return np.clip((level - 0.56) / 0.16, 0, 1) * there


canyon.scrub("junipers", bushes, ground, HALF, 14, 3400, 4.0, 1.2, 3.0, kit.rng, soil)
canyon.scrub("scrub", small, ground, HALF, 8, 1500, 2.6, 0.6, 1.8, kit.rng, soil)

# the rim underfoot: broken limestone at both sides, and one old tree
warm = ((1.04, 0.95, 0.80), 0.25, 1.05)
cliff = canyon.scan("namaqualand_cliff_02", ["namaqualand_cliff_02_LOD1"], *warm)[0]
face = canyon.scan("rock_face_02", ["rock_face_02"], *warm)[0]
blocks = [canyon.scan(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD1"], *warm)[0] for k in (2, 3, 4)]
canyon.put(cliff, (-15.5, 19, EYE - 14.2), (0, 2, 38), 1.25)
canyon.put(face, (-10.6, 14.0, EYE - 12.6), (0, 0, 60), 1.6)
canyon.put(cliff, (18.5, 21, EYE - 17.0), (0, -3, -42), 1.2)
canyon.put(blocks[2], (-9.4, 15.5, EYE - 7.4), (4, 8, 50), 1.15)
canyon.put(blocks[1], (-12.2, 17.0, EYE - 6.4), (0, 0, 140), 1.0)
canyon.put(blocks[0], (14.8, 19.5, EYE - 9.6), (0, 0, 20), 1.3)
old = kit.grab("island_tree_02", ["island_tree_02_LOD1"])[0]
canyon.put(old, (-10.9, 19.0, EYE - 5.6), (0, 10, 200), 1.25)
for x, y, z, k, size in ((-10.5, 17, 7.0, 0, 0.9), (13.6, 20, 9.3, 1, 1.0), (16.6, 21, 9.0, 2, 1.2), (-8.0, 14.6, 8.1, 2, 0.7)):
    canyon.put(kit.grab("searsia_lucida", [f"searsia_lucida_{'abc'[k]}_LOD0"])[0], (x, y, EYE - z), (0, 0, 70 * k), size)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 62, 10.5, 4.2, (1, 0.38, 0.14), 0.15)
    canyon.tinted_sky((0.80, 0.88, 1.15))
else:
    kit.sky("kloppenheim_06_puresky", 112, 27, 6.5, (1, 0.83, 0.62), 0.6)
cut.only(os.environ.get("CROP"))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
