"""The river bend: Horseshoe Bend of the Colorado in Arizona, as measured (US Geological Survey, 1 m), from the rim
where people stand. The river goes round a tower of Navajo sandstone three hundred metres down; canyons_rock.py
gives the measured land its ledges, joints and stains.

    python scripts/dev/river-bend-scene.py day /tmp/day.exr 2560 1600 192
"""
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import canyons_photo as photo  # noqa: E402
import canyons_rock as cut  # noqa: E402
import canyons_truth as truth  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
E, N, BEARING, EYE, PITCH, HALF = 454486.0, 4081584.0, 281.0, 1295.0, -26.5, 48.0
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
    """As surveyed, but for the rim just under the eye, where 1 m is too coarse: it falls away below the picture."""
    z, far = survey(x, y), np.hypot(x, y)
    here = np.clip((150 - far) / 30, 0, 1)
    return z - here * here * (3 - 2 * here) * np.maximum(z - (EYE - 40 - 1.95 * far), 0)


above = truth.Seen("12/S/VF/2023/7/S2A_12SVF_20230716_0_L2A", (446000, 4077000, 456000, 4087000), survey)
flown = photo.Photo((452100, 4079975, 454650, 4083350), 0.75, survey)
around = photo.Photo((442000, 4076000, 454600, 4088000), 4.0, survey, even=60)
beds = cut.Beds(11, 850, 2600, thick=(5.0, 15.0, 36.0), share=(0.3, 0.4, 0.3))
ground = cut.Cut(measured, beds, much=0.4, slope=(0.7, 1.5))
kit.start()

LOW, MIDDLE, TOP = np.array([0.345, 0.150, 0.083]), np.array([0.400, 0.186, 0.108]), np.array([0.285, 0.114, 0.062])


def island(x, y, z):
    """The tower and the bare rock it stands on."""
    return np.clip((1.1 - np.hypot((x + 55) / 335, (y - 841) / 530)) / 0.15, 0, 1) * np.clip((z - WATER - 14) / 6, 0, 1)


def colour(x, y, z, n, steep, bed, field):
    h = np.clip((z - 1000) / 160, 0, 1)[..., None]
    t = np.clip((z - 1185) / 50, 0, 1)[..., None]
    rock = (LOW * (1 - h) + MIDDLE * h) * (1 - t) + TOP * t
    shade = beds.shade[bed]
    rock = rock * np.exp(0.13 * shade[..., :1] + np.stack([0.02 * shade[..., 1], -0.03 * shade[..., 1], -0.06 * shade[..., 1]], -1))
    # what lies level is as a satellite sees it, and finer than it can see, as photographed from an aeroplane
    lit = flown.at(flown.lit, x, y)[..., None]
    fine = lit * flown.grain(x, y) ** 1.15 + (1 - lit) * np.exp(0.10 * field(x, y, 9) + 0.10 * field(x, y, 3.5) + 0.14 * field(x, y, 38))[..., None]
    seen = above.ground_colour(x, y, rich=1.35)
    seen = seen * lit + (1 - lit) * np.array([0.235, 0.100, 0.056]) * np.exp(0.10 * field(x, y, 120))[..., None]  # in the shade no colour can be read
    flat = seen * fine
    far = around.at(around.lit, x, y)[..., None]
    flat = np.where((lit < 0.05) & (np.hypot(x, y) > 1500)[..., None], flat * (far * around.grain(x, y) ** 1.2 + 1 - far), flat)
    beyond = np.clip((np.hypot(x, y) - 5200) / 900, 0, 1)[..., None]
    flat = flat * (1 - beyond) + beyond * np.array([0.262, 0.122, 0.076]) * np.exp(0.10 * field(x, y, 300) + 0.10 * field(x, y, 900))[..., None]
    c = flat * (1 - steep[..., None]) + rock * steep[..., None]
    # the river's edge: wet sand, a strip of grass, then a beach
    up = z - WATER + 0.5 * field(x, y, 45)
    beach = np.clip((11 + 6 * field(x, y, 170) - up) / 5, 0, 1)[..., None] * (1 - steep[..., None])
    c = c * (1 - beach) + beach * np.array([0.150, 0.088, 0.052]) * np.exp(0.12 * field(x, y, 7) + 0.25 * field(x, y, 60))[..., None]
    grass = np.exp(-(((up - 1.2) / 0.5) ** 2)) * np.clip(0.7 + 0.9 * field(x, y, 210), 0, 1)
    grass = (grass * np.clip(1.2 + 0.4 * field(x, y, 6), 0, 1))[..., None]
    c = c * (1 - grass) + grass * np.array([0.040, 0.047, 0.017])
    return c * np.where(up < 1.5, 0.45, 1.0)[..., None]


SCANS = [canyon.relief(k, 1024) for k in ("marble_cliff_03", "rock_face_03")]
rock = cut.stone("rock", (("marble_cliff_03", 26), ("cliff_side", 120), ("cliff_side", 460)),
                 (("aerial_rocks_04", 23), ("aerial_ground_rock", 37), ("aerial_ground_rock", 290)), layers=0.75, drip=(5.0, 110.0), calm=0.4, stony=0.014)
shown = cut.land(ground, beds, EYE, SIDE, 60.0, 50000, (2900 / fine, 2700 / fine), rock, colour, SCANS, -2.0, sizes=(40, 170, 800), rough=0.6, out=1.8, block=1.7, crack=2.6, slick=island)
cut.shadow(survey, shown, 3000, 20000, 1500)


def water(x, y, tint, bank):
    """Its true green, its weed beds and its shallows, where the satellite saw no bank mixed in."""
    c = np.stack([gaussian_filter(v, 2) for v in np.moveaxis(above.water(x, y), -1, 0)], -1)
    true = np.clip((bank - 9) / 12, 0, 1)[..., None] * (np.hypot(x, y) < 2300)[..., None]
    near = np.clip(1 - bank / 9, 0, 1)[..., None] * (np.hypot(x, y) < 2000)[..., None]  # weed and sand under the first metres
    tint = tint * (1 - near) + np.minimum(flown.at(flown.calm, x, y), 0.09) * 0.55 * near
    return tint * (1 - true) + (np.minimum(c * 0.24, 0.02) + np.array([0.0005, 0.0026, 0.0036])) * true


canyon.river(kit.rng, measured, EYE, SIDE, 200, 9000, WATER, (0.0030, 0.0085, 0.0070), (0.011, 0.017, 0.009), 5.0, seen=water)

# willow and tamarisk in a dark line behind the beach, thin scrub on every sill that holds soil
tall = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abcde"]), (0.27, 0.215, 0.205), 0.65, share=0.4)
low = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"]), (0.42, 0.32, 0.27), 0.65, share=0.6)
patch = cut.Field(41)


def stands(x, y, else_):
    """A bush stands where the photograph shows one; where it shows only shade, by chance."""
    lit = flown.at(flown.lit, x, y)
    return lit * flown.at(flown.bush, x, y) + (1 - lit) * else_


willows = lambda x, y, z: np.clip((z - WATER - 2.2) / 1.5, 0, 1) * np.clip((WATER + 13 + 5 * patch(x, y, 150) - z) / 5, 0, 1)
canyon.scrub("bank", tall, measured, SIDE, 250, 1900, 1.9, 0.8, 4.6, kit.rng,
             lambda x, y, z, level: willows(x, y, z) * np.clip(0.55 + 0.9 * patch(x, y, 70), 0, 1))
canyon.scrub("under", low, measured, SIDE, 250, 1900, 2.2, 0.6, 1.8, kit.rng,
             lambda x, y, z, level: willows(x, y, z) * np.clip(0.55 + 0.6 * patch(y, x, 50), 0, 1))
canyon.scrub("scrub", low, measured, SIDE, 130, 1900, 1.8, 0.45, 1.7, kit.rng,
             lambda x, y, z, level: np.clip((level - 0.70) / 0.15, 0, 1) * (z > WATER + 2) * stands(x, y, 0.4 * np.clip(0.30 + 0.45 * patch(x, y, 45) + 0.35 * patch(y, x, 13), 0, 1)))

canyon.scrub("shrubs", tall, measured, SIDE, 130, 1900, 3.4, 0.9, 2.8, kit.rng,
             lambda x, y, z, level: np.clip((level - 0.74) / 0.12, 0, 1) * (z > WATER + 2) * stands(x, y, 0.3 * np.clip(0.30 + 0.5 * patch(x, y, 55) + 0.3 * patch(y, x, 17), 0.03, 1)))

# blocks fallen from the cliffs lie on the loose slopes under them
names = [f"namaqualand_boulder_0{k}" for k in (2, 3, 4, 5, 6)]
blocks = [canyon.scan(k, [f"{k}_LOD1"], (1.30, 0.80, 0.55), 0.2, 1.15)[0] for k in names]
canyon.scrub("blocks", blocks, measured, SIDE, 130, 1700, 2.2, 0.15, 1.7, kit.rng,
             lambda x, y, z, level: np.clip((0.93 - level) / 0.08, 0, 1) * np.clip((level - 0.70) / 0.06, 0, 1) * (z > WATER + 4) * np.clip(0.25 + patch(x, y, 60) * 0.8, 0.10, 1))

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 64, 13, 3.4, (1, 0.42, 0.18), 0.17)
    canyon.tinted_sky((0.80, 0.88, 1.15))
else:
    kit.sky("kloofendal_43d_clear_puresky", 163, 34, 8.0, (1, 0.86, 0.68), 0.95)
    canyon.tinted_sky((0.84, 0.96, 1.14))  # early: the rim's own shadow lies across the river
import bpy  # noqa: E402

cut.only(os.environ.get("CROP"))
bpy.context.scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
