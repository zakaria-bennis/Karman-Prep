"""The river bend: Horseshoe Bend of the Colorado in Arizona, as measured (US Geological Survey, 1 m), from the rim
where people stand. The river goes round a tower of Navajo sandstone three hundred metres down; canyons_rock.py
gives the measured land its ledges, joints and stains.

    python scripts/dev/river-bend-scene.py day /tmp/day.exr 2560 1600 192
"""
import os
import sys

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import canyons_near as near_by  # noqa: E402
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


above = truth.Seen("12/S/VF/2023/7/S2A_12SVF_20230716_0_L2A", (446000, 4077000, 456000, 4087000), survey)
flown = photo.Photo((452100, 4079975, 454650, 4083350), 0.75, survey)
around = photo.Photo((442000, 4076000, 454600, 4088000), 4.0, survey, even=60)
px, py = flown.places()
flown.water = flown.river(survey(px, py) < WATER + 5.0)
# the bushes that hang over the outer bank are as dark and green as the river: that strip belongs to the land
inner = distance_transform_edt(flown.water > 0.5).astype("f4") * 0.75
ax, ay = px + 20, py - np.maximum(py, 880)
away = np.maximum(np.hypot(ax, ay), 1)
flown.water *= ~((inner < 8) & (flown.at(inner, px + 14 * ax / away, py + 14 * ay / away) < inner))
del ax, ay, away, inner
flown.shore = distance_transform_edt(flown.water < 0.5).astype("f4") * 0.75  # metres from the river
flown.calm = np.stack([gaussian_filter(flown.calm[..., i], 4) for i in range(3)], -1)
GAIN = np.array([0.215, 0.098, 0.057]) / np.median(flown.skin[flown.lit > 0.95][::97], 0)
del px, py


def measured(x, y):
    """As surveyed, but for the rim just under the eye, where 1 m is too coarse: it falls away below the picture."""
    z, far = survey(x, y), np.hypot(x, y)
    # the shore runs where the photograph has it; the survey was flown at higher water
    known, wet = flown.at(flown.lit * 0 + 1, x, y), flown.at(flown.water, x, y)
    beach = WATER + 1.1 + np.minimum(0.045 * flown.at(flown.shore, x, y), 3)
    z = np.where((known > 0.99) & (z < WATER + 5), np.where(wet > 0.5, np.minimum(z, WATER - 0.6), np.maximum(z, beach)), z)
    # the great crack in the tower's face, which the survey saw only the top of
    run = np.clip(((x - 82) * -42 + (y - 684) * 116) / (42**2 + 116**2), 0, 1)
    off = np.hypot(x - (82 - 42 * run), y - (684 + 116 * run))
    open_ = np.clip((5.5 - 2.5 * run - off) / 2.0, 0, 1)
    z = z - open_ * np.maximum(z - (1006 + 62 * run**1.5), 0)
    here = np.clip((185 - far) / 35, 0, 1)
    return z - here * here * (3 - 2 * here) * np.maximum(z - (EYE - 40 - 1.95 * far), 0)


beds = cut.Beds(11, 850, 2600, thick=(5.0, 15.0, 36.0), share=(0.3, 0.4, 0.3))
ground = cut.Cut(measured, beds, much=0.12, slope=(0.7, 1.5))
kit.start()

LOW, MIDDLE, TOP = np.array([0.280, 0.120, 0.068]), np.array([0.320, 0.147, 0.086]), np.array([0.240, 0.096, 0.054])


def island(x, y, z):
    """The tower and the bare rock it stands on."""
    return np.clip((1.1 - np.hypot((x + 55) / 335, (y - 841) / 530)) / 0.15, 0, 1) * np.clip((z - WATER - 14) / 6, 0, 1)


def colour(x, y, z, n, steep, bed, field):
    h = np.clip((z - 1000) / 160, 0, 1)[..., None]
    t = np.clip((z - 1185) / 50, 0, 1)[..., None]
    rock = (LOW * (1 - h) + MIDDLE * h) * (1 - t) + TOP * t
    shade = beds.shade[bed]
    rock = rock * np.exp(0.13 * shade[..., :1] + np.stack([0.02 * shade[..., 1], -0.03 * shade[..., 1], -0.06 * shade[..., 1]], -1))
    # what lies level is as photographed from an aeroplane; what lay in the shade that day, as a satellite sees it
    lit = flown.at(flown.lit, x, y)[..., None]
    even = np.array([0.225, 0.100, 0.057]) * np.exp(0.10 * field(x, y, 120) + 0.10 * field(x, y, 9) + 0.10 * field(x, y, 3.5) + 0.14 * field(x, y, 38))[..., None]
    off = np.clip((np.hypot(x, y) - 1500) / 300, 0, 1)[..., None]
    even = even * (1 - off) + off * above.ground_colour(x, y, rich=1.35)
    flat = lit * np.clip(flown.at(flown.skin, x, y) * GAIN, 0.004, 0.6) + (1 - lit) * even
    rock = rock * (1 + 0.45 * lit * (np.clip(flown.grain(x, y), 0.45, 1.5) - 1))
    far = around.at(around.lit, x, y)[..., None]
    flat = np.where((lit < 0.05) & (np.hypot(x, y) > 1500)[..., None], flat * (far * around.grain(x, y) ** 1.2 + 1 - far), flat)
    beyond = np.clip((np.hypot(x, y) - 5200) / 900, 0, 1)[..., None]
    flat = flat * (1 - beyond) + beyond * np.array([0.262, 0.122, 0.076]) * np.exp(0.10 * field(x, y, 300) + 0.10 * field(x, y, 900))[..., None]
    c = flat * (1 - steep[..., None]) + rock * steep[..., None]
    up = z - WATER
    return c * np.where(up < 1.15, 0.6, 1.0)[..., None] * np.array([1.0, 0.93, 0.80])


SCANS = [canyon.relief(k, 1024) for k in ("marble_cliff_03", "rock_face_03")]
rock = cut.stone("rock", (("marble_cliff_03", 26), ("cliff_side", 75), ("cliff_side", 210)),
                 (("aerial_rocks_04", 23), ("aerial_ground_rock", 37), ("aerial_ground_rock", 290)), layers=0.3, stain=0.75, drip=(5.0, 110.0), calm=0.4, stony=0.014)
shown = cut.land(ground, beds, EYE, SIDE, 60.0, 50000, (2900 / fine, 2700 / fine), rock, colour, SCANS, -2.0, sizes=(40, 130, 420), rough=0.8, out=0.8, block=1.9, crack=2.6, slick=island)
cut.shadow(survey, shown, 3000, 20000, 1500)


streaks = cut.Field(77)


def water(x, y, tint, bank):
    """Its true green, its weed beds and shallows, as photographed, with long slow streaks along the banks."""
    true = np.clip(flown.at(flown.water, x, y) * 2 - 1, 0, 1)[..., None] * (np.hypot(x, y) < 2300)[..., None]
    seen = flown.at(flown.calm, x, y)
    glare = np.maximum(seen[..., 2:] - 0.016, 0)  # what is left of that day's sun on it is white: as much blue as green
    clean = np.clip(1 - glare / 0.018, 0, 1)
    seen = np.maximum(seen - glare - 0.004, 0.0005) * np.array([0.26, 0.30, 0.36])
    seen = seen * clean + np.array([0.0028, 0.0100, 0.0058]) * (1 - clean)
    long_ = streaks(bank * 6, 0.35 * (x + y), 60) + 0.6 * streaks(bank * 14, 0.5 * (x - y), 60)
    drawn = np.exp(0.04 * long_ * np.clip(bank / 12, 0, 1))[..., None] * (1 + 1.2 * np.minimum(flown.at(flown.glitter, x, y), 0.15))[..., None]
    return (tint * (1 - true) + np.minimum(seen, 0.025) * true) * drawn


canyon.river(kit.rng, measured, EYE, SIDE, 200, 9000, WATER, (0.0030, 0.0085, 0.0070), (0.011, 0.017, 0.009), 2.4, seen=water)

# every bush, belt of scrub and strip of willow where the photograph shows it
grey = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"]), (0.62, 0.50, 0.52), 0.6, share=0.35)
low = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abcde"]), (0.36, 0.27, 0.30), 0.65, share=0.5)
green = cut.vary(kit.grab("shrub_04", [f"shrub_04_{k}_LOD2" for k in "abcd"]), (0.42, 0.40, 0.34), 0.5, share=0.15)
patch = cut.Field(41)


def stands(x, y, z, else_):
    """What the photograph shows there: single bushes, belts, and by chance where that day's shade hides it."""
    lit, dry = flown.at(flown.lit, x, y), z > WATER + 1.3
    return dry * lit * np.maximum(0.9 * flown.at(flown.bush, x, y), 0.55 * flown.at(flown.scrub, x, y)), dry * (1 - lit) * else_


belt = lambda x, y, z: np.clip((WATER + 11 + 5 * patch(x, y, 150) - z) / 4, 0, 1) * np.clip(0.5 + 0.8 * patch(x, y, 60), 0, 1)


def line(x, y, z):
    """The dark strip of willow and tamarisk all along the outer banks."""
    off = flown.at(flown.shore, x, y)
    # there, going away from the tower goes away from the water too
    ax, ay = x + 20, y - np.maximum(y, 880)
    far = np.maximum(np.hypot(ax, ay), 1)
    outer = flown.at(flown.shore, x + 9 * ax / far, y + 9 * ay / far) > off + 3
    wide = 13 + 5 * patch(x, y, 130)
    return outer * (off > 0.5) * np.clip((wide - off) / 4, 0, 1) * np.clip((WATER + 16 - z) / 4, 0, 1) * np.clip(0.9 + 0.5 * patch(x, y, 40), 0.15, 1)


canyon.scrub("scrub", grey, measured, SIDE, 130, 1900, 1.7, 0.35, 2.2, kit.rng,
             lambda x, y, z, level: np.clip((level - 0.68) / 0.15, 0, 1) * np.maximum(0.45 * line(x, y, z), sum(stands(x, y, z, 0.5 * belt(x, y, z) + 0.12 * np.clip(0.3 + 0.8 * patch(y, x, 45), 0, 1)))))
canyon.scrub("shrubs", low, measured, SIDE, 130, 1900, 2.6, 0.7, 3.4, kit.rng,
             lambda x, y, z, level: np.maximum(np.clip((level - 0.70) / 0.12, 0, 1) * sum(stands(x, y, z, 0.5 * belt(x, y, z))), line(x, y, z)))
canyon.scrub("willows", green, measured, SIDE, 200, 1900, 2.2, 0.5, 3.6, kit.rng,
             lambda x, y, z, level: (z > WATER + 1.1) * np.maximum(flown.at(flown.lush, x, y) * flown.at(flown.lit, x, y), (1 - flown.at(flown.lit, x, y)) * 0.6 * belt(x, y, z) * (z < WATER + 3)) * (z < WATER + 14))

# blocks fallen from the cliffs lie on the loose slopes under them
names = [f"namaqualand_boulder_0{k}" for k in (2, 3, 4, 5, 6)]
blocks = [canyon.scan(k, [f"{k}_LOD1"], (1.30, 0.80, 0.55), 0.2, 1.15)[0] for k in names]
canyon.scrub("blocks", blocks, measured, SIDE, 130, 1700, 2.2, 0.15, 1.7, kit.rng,
             lambda x, y, z, level: np.clip((0.93 - level) / 0.08, 0, 1) * np.clip((level - 0.70) / 0.06, 0, 1) * (z > WATER + 4) * np.clip(0.25 + patch(x, y, 60) * 0.8, 0.10, 1))

# the rim at the photographer's feet, from a photograph taken on it (canyons_near.py), the other way round
CAMERA, STONE = (EYE, PITCH, HALF, height / width), (0.33, 0.150, 0.084)
FIN = [(0, 220), (45, 225), (120, 240), (155, 268), (195, 298), (262, 262), (318, 252), (350, 275), (382, 290), (392, 335), (413, 365), (398, 420),
       (410, 470), (440, 520), (470, 590), (497, 640), (520, 740), (548, 870), (556, 938), (620, 930), (700, 940), (800, 955), (900, 990), (980, 1030), (1040, 1067), (0, 1067)]
LEDGE = np.array([(0, 790), (50, 835), (90, 858), (215, 872), (245, 905), (262, 925), (340, 930), (556, 940), (1040, 1067)])
BLOCK = [(1600, 556), (1520, 562), (1440, 585), (1400, 620), (1360, 640), (1350, 740), (1340, 800), (1300, 880), (1250, 960), (1205, 1020), (1165, 1040), (1160, 1067), (1600, 1067)]


def fin_far(x, y):
    """A tall fin leaning away, and in front of it the ledge one stands on."""
    fin = 25 + 0.012 * (900 - y) - 0.010 * x
    ledge = 12.5 + 0.022 * (1067 - y)
    q = np.clip((y - np.interp(x, LEDGE[:, 0], LEDGE[:, 1])) / 14 + 0.5, 0, 1)
    return fin + (ledge - fin) * q * q * (3 - 2 * q)


near_by.rock("fin", 345751, FIN, lambda x, y: ((1710 - 0.75 * x) / 1600, (0.75 * y + 200) / 1000), fin_far, CAMERA, STONE)
near_by.rock("block", 345751, BLOCK, lambda x, y: ((0.8 * (1600 - x) - 60) / 1600, (0.8 * y + 146.4) / 1000), lambda x, y: 19 + 0.012 * (1067 - y) + 0.008 * (1600 - x), CAMERA, STONE, hue=0.75)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 64, 13, 3.4, (1, 0.42, 0.18), 0.17)
    canyon.tinted_sky((0.80, 0.88, 1.15))
else:
    kit.sky("kloofendal_43d_clear_puresky", 98, 47, 8.0, (1, 0.90, 0.76), 0.95)
    canyon.tinted_sky((0.84, 0.96, 1.14))
import bpy  # noqa: E402

cut.only(os.environ.get("CROP"))
bpy.context.scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
