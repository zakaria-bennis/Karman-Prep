"""The river bend: Horseshoe Bend of the Colorado in Arizona, as measured (US Geological Survey, 1 m), from the rim
where people stand. The river goes round a tower of Navajo sandstone three hundred metres down; canyons_rock.py
gives the measured land its ledges, joints and stains.

    python scripts/dev/river-bend-scene.py day /tmp/day.exr 2560 1600 192
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import canyons_rock as cut  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
E, N, BEARING, EYE, PITCH, HALF = 454492.0, 4081000.0, 278.0, 1297.0, -26.0, 48.0
SIDE = canyon.spread(HALF, PITCH)
WATER = 953.5
SURVEYS, TILES = ["AZ_NorthEast_D23", "AZ_CentralCoconino_B22"], ["n37w112", "n37w113", "n38w112"]


def sheet(name, west, south, east, north, step, far):
    box = tuple(round(v / 10) * 10 for v in (454470.0 - west, 4080862.0 - south, 454470.0 + east, 4080862.0 + north))
    z = canyon.survey(f"bend-{name}", box, step, 26912, SURVEYS, TILES)
    return cut.mended(z) if step == 1 else z, box, step, far


survey = canyon.Ground(E, N, BEARING, [
    sheet("near", 2300, 1300, 500, 2100, 1, 1850),
    sheet("far", 16000, 7000, 3000, 14000, 6, 13000),
    sheet("wide", 60000, 30000, 12000, 50000, 40, 1e9),
])


def measured(x, y):
    """As surveyed, but for one crag just under the eye: 1 m is too coarse there, and scanned rock stands in for it."""
    z = survey(x, y)
    here = np.clip((95 - np.hypot(x + 40, (y - 95) * 1.1)) / 45, 0, 1)
    return z - here * here * (3 - 2 * here) * np.maximum(z - (EYE - 235), 0) * 0.9


beds = cut.Beds(11, 850, 2600, thick=(5.0, 15.0, 36.0), share=(0.3, 0.4, 0.3))
ground = cut.Cut(measured, beds, much=0.4, slope=(0.7, 1.5))
kit.start()

LOW, MIDDLE, TOP = np.array([0.335, 0.140, 0.080]), np.array([0.430, 0.215, 0.140]), np.array([0.260, 0.098, 0.055])


def island(x, y, z):
    """The tower and the bare rock it stands on."""
    return np.clip((1.1 - np.hypot((x + 20) / 400, (y - 940) / 560)) / 0.15, 0, 1) * np.clip((z - WATER - 14) / 6, 0, 1)


def colour(x, y, z, n, steep, bed, field):
    h = np.clip((z - 1000) / 160, 0, 1)[..., None]
    t = np.clip((z - 1185) / 50, 0, 1)[..., None]
    rock = (LOW * (1 - h) + MIDDLE * h) * (1 - t) + TOP * t
    shade = beds.shade[bed]
    rock = rock * np.exp(0.13 * shade[..., :1] + np.stack([0.02 * shade[..., 1], -0.03 * shade[..., 1], -0.06 * shade[..., 1]], -1))
    # what lies on the ledges: red sand, and a brown skin of soil and low growth where it has lain long
    sand, soil = np.array([0.345, 0.150, 0.080]), np.array([0.140, 0.088, 0.054])
    old = (np.clip(0.55 + 0.5 * field(x, y, 130) + 0.25 * field(x, y, 24), 0, 1) * np.clip((n[..., 2] - 0.90) / 0.07, 0, 1))[..., None]
    flat = sand * (1 - old) + soil * old
    flat = flat * np.exp(0.12 * field(x, y, 9) + 0.16 * field(x, y, 75))[..., None]
    c = flat * (1 - steep[..., None]) + rock * steep[..., None]
    # the river's edge: wet sand, a strip of grass, then a beach
    up = z - WATER + 0.5 * field(x, y, 45)
    beach = np.clip((11 + 6 * field(x, y, 170) - up) / 5, 0, 1)[..., None] * (1 - steep[..., None])
    c = c * (1 - beach) + beach * np.array([0.175, 0.105, 0.063]) * np.exp(0.12 * field(x, y, 7) + 0.25 * field(x, y, 60))[..., None]
    grass = np.exp(-(((up - 1.2) / 0.5) ** 2)) * np.clip(0.7 + 0.9 * field(x, y, 210), 0, 1)
    grass = (grass * np.clip(1.2 + 0.4 * field(x, y, 6), 0, 1))[..., None]
    c = c * (1 - grass) + grass * np.array([0.040, 0.047, 0.017])
    return c * np.where(up < 0.8, 0.6, 1.0)[..., None]


SCANS = [canyon.relief(k, 1024) for k in ("marble_cliff_03", "rock_face_03")]
rock = cut.stone("rock", (("marble_cliff_03", 26), ("cliff_side", 120), ("cliff_side", 460)),
                 (("aerial_ground_rock", 31), ("aerial_rocks_04", 78), ("aerial_ground_rock", 290)), layers=0.75)
shown = cut.land(ground, beds, EYE, SIDE, 14.0, 50000, (2900 / fine, 2700 / fine), rock, colour, SCANS, -1.95, sizes=(40, 170, 800), rough=0.6, out=1.8, block=1.7, crack=2.6, slick=island)
cut.shadow(measured, shown, 3000, 20000, 1500)
canyon.river(kit.rng, measured, EYE, SIDE, 200, 9000, WATER, (0.0030, 0.0085, 0.0075), (0.020, 0.025, 0.011), 5.0)

# willow and tamarisk in a dark line behind the beach, thin scrub on every sill that holds soil
tall = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abcde"]), (0.56, 0.50, 0.45), share=0.5)
low = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"]), (0.80, 0.66, 0.50), share=0.7)
patch = cut.Field(41)
willows = lambda x, y, z: np.clip((z - WATER - 2.2) / 1.5, 0, 1) * np.clip((WATER + 13 + 5 * patch(x, y, 150) - z) / 5, 0, 1)
canyon.scrub("bank", tall, measured, SIDE, 250, 1900, 1.7, 0.6, 2.8, kit.rng,
             lambda x, y, z, level: willows(x, y, z) * np.clip(0.55 + 0.9 * patch(x, y, 70), 0, 1))
canyon.scrub("under", low, measured, SIDE, 250, 1900, 2.2, 0.6, 1.8, kit.rng,
             lambda x, y, z, level: willows(x, y, z) * np.clip(0.55 + 0.6 * patch(y, x, 50), 0, 1))
canyon.scrub("scrub", low, measured, SIDE, 130, 1900, 3.4, 0.3, 1.3, kit.rng,
             lambda x, y, z, level: np.clip((level - 0.70) / 0.15, 0, 1) * (z > WATER + 8) * np.clip(0.22 + 0.5 * patch(x, y, 45), 0, 1))

# the broken edge underfoot
cliff = canyon.scan("namaqualand_cliff_02", ["namaqualand_cliff_02_LOD1"], (1.36, 0.80, 0.54), 0.15, 1.2)[0]
cut.layered([cliff])
canyon.put(cliff, (-31.0, 19.0, EYE - 41.0), (0, 14, 36), 1.8)
canyon.put(cliff, (29.0, 21.0, EYE - 36.0), (0, -3, -48), 1.6)
canyon.put(cliff, (-46.0, 108.0, EYE - 236.0), (0, 8, -14), 5.5)  # over a crag the survey melted

# blocks fallen from the cliffs lie on the loose slopes under them
names = [f"namaqualand_boulder_0{k}" for k in (2, 3, 4, 5, 6)]
blocks = [canyon.scan(k, [f"{k}_LOD1"], (1.30, 0.80, 0.55), 0.2, 1.15)[0] for k in names]
canyon.scrub("blocks", blocks, measured, SIDE, 130, 1700, 3.0, 0.12, 1.7, kit.rng,
             lambda x, y, z, level: np.clip((0.93 - level) / 0.08, 0, 1) * np.clip((level - 0.70) / 0.06, 0, 1) * (z > WATER + 4) * np.clip(0.25 + patch(x, y, 60) * 0.8, 0.10, 1))

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 64, 13, 3.4, (1, 0.42, 0.18), 0.17)
    canyon.tinted_sky((0.80, 0.88, 1.15))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 72, 37, 7.0, (1, 0.92, 0.81), 0.9)
import bpy  # noqa: E402

cut.only(os.environ.get("CROP"))
bpy.context.scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
