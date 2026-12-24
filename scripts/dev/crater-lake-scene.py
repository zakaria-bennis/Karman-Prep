"""The crater lake: Lake Rotomahana, New Zealand, blown out by the eruption of 1886, with its island and the split volcano
Tarawera behind. The land is a laser scan of the treetops and the ground (1 m) under photographs from the air (Land
Information New Zealand, CC BY 4.0). Trees and sky: Poly Haven, CC0. public/places/crater-lake/CREDITS.md

    for l in day night; do python scripts/dev/crater-lake-scene.py $l /tmp/crater/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py crater-lake /tmp/crater eye=170 pitch=-3.5 half=22 day=1.6 night=2.1 swell=0.2 sky=29450760:0:1:0.7 stars=-38.3:38:17:0.045:64 heal=1072,1124,976,996
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import minimum_filter

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402
import lakes_water as water  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
EYE, PITCH, HALF, LEVEL = 170.0, -3.5, 22.0, 337.3
SHEETS = "BF37", "BE37", "BF38", "BE38"
view = survey.View(-38.2792, 176.43, 38, "EPSG:2193")
FAR, MID = (-7000, 7000, 0, 14000), (-1500, 1500, 250, 3850)


def scan(kind, box, metres, name):
    z = view.cut(survey.linz(kind, SHEETS), *box, metres, name=name) - LEVEL
    return np.where(np.isnan(z) | (z < 0.6), -4.0, z)


flown = survey.linz_photos(SHEETS, "bay-of-plenty/bay-of-plenty_2021_0.2m")
wide, middle, ground = scan("dsm", FAR, 3, "crater_far"), scan("dsm", MID, 1, "crater_mid"), scan("dem", MID, 1, "crater_ground")
# boats were out that day
base = scan("dem", FAR, 3, "crater_base")
wide, base, middle, ground = survey.ashore(wide, base, 3, 9000), survey.ashore(base, base, 3, 9000), survey.ashore(middle, ground, 1, 6000), survey.ashore(ground, ground, 1, 6000)
for px, py in ((-82, 1415), (545, 1886)):  # two bars of sand just under the water, which look like boats from here
    for z, box, m in ((wide, FAR, 3), (base, FAR, 3), (middle, MID, 1), (ground, MID, 1)):
        r, c, k = round((py - box[2]) / m), round((px - box[0]) / m), round(60 / m)
        z[r - k : r + k, c - k : c + k] = -4.0
FILM = dict(grade=(0.95, 0.80, 0.62), quiet=0.95)
pictures = survey.paint("crater_mid", view, flown, MID, 0.5, middle, 1, 9000, **FILM), survey.paint("crater_far", view, flown, FAR, 2.5, wide, 3, 9000, **FILM)
x, y, h, tall = survey.crowns(middle, ground, 1, MID[0], MID[2], apart=2.4)
keep = (np.abs(x) < y * 0.43 + 20) & (h > 0.3) & (tall < 40)
survey.wood(lakes, "wood", survey.MIXED, (x[keep], y[keep], h[keep], tall[keep]), pictures[0], tone=(0.66, 0.54, (0.84, 1.0, 0.80)))

close = np.where(ground > 0, ground + 0.5 * minimum_filter(np.clip(middle - ground, 0, 40), 9), ground)
far = np.where(base > 0, base + 0.5 * minimum_filter(np.clip(wide - base, 0, 40), 3), base)
land = survey.Relief((close, MID[0], MID[2], 1), (far, FAR[0], FAR[2], 3))
# the woods of the mountain, tree by tree, as far as one can tell trees apart
x, y, h, tall = survey.crowns(wide, base, 3, FAR[0], FAR[2], apart=4.5, least=3.0)
keep = (y > 1400) & (y < 11000) & (np.abs(x) < y * 0.43) & (h > 0.3) & (tall < 45) & ((np.abs(x) > MID[1] - 40) | (y > MID[3] - 60))
x, y, h, tall = x[keep], y[keep], h[keep], tall[keep]
keep = survey.seen(land, EYE, x, y, h + tall, 0.44) & (lakes.rng.uniform(size=len(x)) < (6500 / y) ** 2)
print("far trees", keep.sum(), flush=True)
survey.wood(lakes, "far wood", survey.MIXED, (x[keep], y[keep], h[keep], np.maximum(tall[keep], 7)), pictures[1], tone=(0.66, 0.54, (0.84, 1.0, 0.80)))
survey.carpet(lakes, land, pictures, 260, 13800, 0.43, int(2700 * fine), int(2400 * fine), joints=((36, 2.4), (14, 1.2)), from_=1500, sharp=2600.0, grain=0.4)

BLUE = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.15, (0.12, 0.35, 0.36)), (0.6, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.15, (0.010, 0.050, 0.055)), (0.6, (0.005, 0.026, 0.040)), (1.0, (0.004, 0.022, 0.038))))
lakes.deep(lakes.plain("floor", (0.16, 0.15, 0.12), look=BLUE), 20000)
water.still(EYE, HALF, 19, wind=0.0022, shortest=0.5, longest=22.0, breath=130.0)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -64, 36, 2.6, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(64)
else:
    kit.sky("kloofendal_43d_clear_puresky", 70, 34, 4.8, (1, 0.93, 0.84), 0.75)
    survey.air_tint((0.84, 1.0, 1.0))
if light == "day":
    lakes_sky.mirrored(HALF, PITCH, "29450760:0:1:0.7", 1.6)  # the clouds that lakes-plate.py lays behind the land
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
