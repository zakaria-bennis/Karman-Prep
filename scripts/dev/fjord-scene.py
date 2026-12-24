"""The fjord: the South Fiord of Lake Te Anau, New Zealand, from the forest high on its southern wall. The land is a laser
scan of the treetops and the ground (1 m) under photographs from the air (Land Information New Zealand, CC BY 4.0); every
tree close by stands where the scan found one. Trees, grass and sky: Poly Haven, CC0. public/places/fjord/CREDITS.md

    for l in day night; do python scripts/dev/fjord-scene.py $l /tmp/fjord/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py fjord /tmp/fjord eye=308.53 pitch=-7.5 half=33 day=2.0 night=2.0 swell=0.12 sky=31667974:0:1.1:0.6 stars=-45.2:295:20:0.045:70
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, minimum_filter

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402
import lakes_water as water  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
PITCH, HALF, LEVEL = -7.5, 33.0, 201.7
SHEETS = "CC07", "CC08"
view = survey.View(-45.1581, 167.5920, 295, "EPSG:2193")
FAR, MID = (-9500, 9500, -50, 14950), (-2300, 2300, -50, 3950)


def scan(kind, box, metres, name):
    z = view.cut(survey.linz(kind, SHEETS), *box, metres, name=name) - LEVEL
    return np.where(np.isnan(z) | (z < 1.0), -4.0, z)


flown = survey.linz_photos(SHEETS, "southland/southland_2005-2011_0.75m")
wide, base, top, ground = scan("dsm", FAR, 3, "fjord_far"), scan("dem", FAR, 3, "fjord_base"), scan("dsm", MID, 1, "fjord_top"), scan("dem", MID, 1, "fjord_ground")
top, ground = survey.ashore(top, ground, 1), survey.ashore(ground, ground, 1)
FILM = dict(grade=(0.90, 0.72, 0.46), quiet=0.92)  # the film was blue, and the forest is a dark olive
pictures = survey.paint("fjord_mid", view, flown, MID, 0.75, top, 1, 1250 - LEVEL, **FILM), survey.paint("fjord_far", view, flown, FAR, 3, wide, 3, 1250 - LEVEL, **FILM)

x, y, h, tall = survey.crowns(top, ground, 1, MID[0], MID[2])
# where the camera stands: over the treetops, with a gap before it
EYE = float(ground[45:56, 2295:2306].max()) + 24.0
print("eye", round(EYE, 2), flush=True)
close = np.where(ground > 0, ground + 0.5 * minimum_filter(np.clip(top - ground, 0, 40), 9), ground)
far = np.where(base > 0, base + 0.5 * minimum_filter(np.clip(wide - base, 0, 40), 3), base)
land = survey.Relief((close, MID[0], MID[2], 1), (far, FAR[0], FAR[2], 3))
# in the sun the beeches are a fresh green; the moon takes the colour out of them
LEAVES = (0.62, 0.50, (0.84, 1.0, 0.84)) if light == "night" else (0.80, 0.66, (0.88, 1.0, 0.66))
# the woods beyond, tree by tree, as far as one can tell trees apart
far_ones = survey.crowns(wide, base, 3, FAR[0], FAR[2], apart=4.5, least=3.0)
del top, ground, wide, base
LAKE = (0.003, 0.010, 0.012) if light == "night" else (0.003, 0.034, 0.047)
survey.carpet(lakes, land, pictures, 40, 14800, 0.74, int(2450 * fine), int(2350 * fine), joints=((40, 3.0), (15, 1.4)), from_=2500, sharp=1500.0, grain=0.5, drowned=LAKE)
keep = (y > 48) & (np.abs(x) < y * 0.70 + 15) & (h > 0.5) & (y < 3900)
keep &= (h + tall < EYE - 4 - 0.13 * y + 12.0 * (np.abs(x) > 0.42 * y + 8)) | (y > 260)  # leave the view open
x, y, h, tall = x[keep], y[keep], h[keep], np.clip(tall[keep], 2.5, 34)
near = y < 420
# a model blown up to twice its size has leaves like plates: close by, small trees are small ones and tall ones tall
small = near & (tall < 9)
for name, some, kinds in (("near", near & ~small, (survey.BUSH[3],)), ("young", small, survey.BUSH[:3]), ("wood", ~near, survey.MIXED)):
    survey.wood(lakes, name, kinds, (x[some], y[some], h[some], tall[some]), pictures[0], tone=LEAVES)

x, y, h, tall = far_ones
keep = (y > 1000) & (y < 11000) & (np.abs(x) < y * 0.70) & (h > 0.3) & (tall < 45) & ((np.abs(x) > MID[1] - 60) | (y > 3890))
x, y, h, tall = x[keep], y[keep], h[keep], tall[keep]
keep = survey.seen(land, EYE, x, y, h + tall, 0.72) & (lakes.rng.uniform(size=len(x)) < (5200 / y) ** 2)
print("far trees", keep.sum(), flush=True)
survey.wood(lakes, "far wood", survey.MIXED, (x[keep], y[keep], h[keep], np.maximum(tall[keep], 7)), pictures[1], tone=LEAVES)

FJORD = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.2, (0.1, 0.22, 0.2)), (0.6, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.2, (0.004, 0.012, 0.012)), (1.0, LAKE)))
lakes.deep(lakes.plain("floor", (0.1, 0.1, 0.1), look=FJORD), 24000)
water.still(EYE, HALF, 31, wind=0.0016 if light == "night" else 0.0028, shortest=0.6, longest=9.0, breath=160.0)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -70, 38, 2.6, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(70)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 78, 36, 4.6, (1, 0.94, 0.86), 0.75)
    survey.air_tint((0.84, 1.0, 1.0))
if light == "day":
    # the clouds that lakes-plate.py lays behind the land, as moving water shows them: run together from side to side
    clouds = lakes_sky.laid((800, 1280), HALF, PITCH, "31667974:0:1.1:0.6", False)
    lakes_sky.mirrored(HALF, PITCH, gaussian_filter(clouds, (12, 60, 0), mode="nearest"), 2.0)
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
