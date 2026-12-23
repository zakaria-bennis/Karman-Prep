"""The island lake: Lake Manapouri, New Zealand, its wooded islands under the snow of the Kepler range, from a low bluff. The
land is a laser scan of the treetops and the ground (1 m) under photographs from the air (Land Information New Zealand,
CC BY 4.0); the trees stand where the scan found them. Trees and sky: Poly Haven, CC0. public/places/island-lake/CREDITS.md

    for l in day night; do python scripts/dev/island-lake-scene.py $l /tmp/island/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py island-lake /tmp/island eye=11 pitch=1.5 half=29 stars=-45.5:340:4:0.045:66
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import minimum_filter

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_survey as survey  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
EYE, PITCH, HALF, LEVEL = 11.0, 1.5, 29.0, 177.8
SHEETS = "CD07", "CE07", "CD06", "CE06"
view = survey.View(-45.5414, 167.5307, 340, "EPSG:2193")
FAR, MID = (-9600, 9600, 0, 16000), (-1700, 1700, 0, 3000)


def scan(kind, box, metres, name):
    z = view.cut(survey.linz(kind, SHEETS), *box, metres, name=name) - LEVEL
    return np.where(np.isnan(z) | (z < 0.7), -4.0, z)


flown = survey.linz_photos(SHEETS, "southland/southland_2005-2011_0.75m")
wide, top, ground = scan("dsm", FAR, 5, "island_far"), scan("dsm", MID, 1, "island_top"), scan("dem", MID, 1, "island_ground")
wide = survey.ashore(wide, scan("dem", FAR, 5, "island_base"), 5, 8000)
top, ground = survey.ashore(top, ground, 1, 300), survey.ashore(ground, ground, 1, 300)
FILM = dict(grade=(0.90, 0.72, 0.46), quiet=0.92)  # the film was blue, and the forest is a dark olive
pictures = survey.paint("island_mid", view, flown, MID, 0.75, top, 1, 1200 - LEVEL, **FILM), survey.paint("island_far", view, flown, FAR, 3, wide, 5, 1200 - LEVEL, **FILM)
x, y, h, tall = survey.crowns(top, ground, 1, MID[0], MID[2])
close = np.where(ground > 0, ground + 0.4 * minimum_filter(np.clip(top - ground, 0, 40), 9), ground)
land = survey.Relief((close, MID[0], MID[2], 1), (wide, FAR[0], FAR[2], 5))
del top, ground
survey.carpet(lakes, land, pictures, 60, 15800, 0.60, int(2600 * fine), int(2600 * fine), joints=((40, 3.0), (15, 1.4)), from_=2500, sharp=1500.0, grain=0.5)
keep = (y > 70) & (np.abs(x) < y * 0.58 + 15) & (h > 0.3) & (y < 2950)
x, y, h, tall = x[keep], y[keep], h[keep], np.clip(tall[keep], 2.5, 32)
near = y < 420
small = near & (tall < 9)
for name, some, kinds in (("near", near & ~small, (survey.BUSH[3],)), ("young", small, survey.BUSH[:3]), ("wood", ~near, survey.BUSH)):
    if some.any():
        survey.wood(lakes, name, kinds, (x[some], y[some], h[some], tall[some]), pictures[0], tone=(0.62, 0.50, (0.84, 1.0, 0.84)))

# a tree on the bluff leans into the picture
bough = kit.grab("island_tree_01", ["island_tree_01_LOD0"])[0]
lakes.tone([bough], 0.7, 0.6, (0.88, 1.0, 0.82))
lakes.place(bough, -8.6, 10.5, EYE - 3.4, 1.55, 2.2, (0.10, 0.16))

LAKE = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.2, (0.16, 0.24, 0.18)), (0.6, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.2, (0.004, 0.011, 0.010)), (1.0, (0.003, 0.009, 0.011))))
lakes.deep(lakes.plain("floor", (0.1, 0.1, 0.09), look=LAKE), 24000)
lakes.lake(waves=((1.6, 0.8, 0.0022), (5.0, 0.3, 0.0026), (17.0, -0.4, 0.0024), (80.0, 0.15, 0.0012)), rough=(0.006, 0.040), calm=0.50, gust=3.5, streak=(420, 130), far=24000)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -66, 34, 2.6, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(66)
else:
    kit.sky("qwantani_morning_puresky", -76, 20, 4.4, (1, 0.86, 0.70), 0.75)
kit.render(*picture, EYE, PITCH, HALF, clear=light == "night")
lakes.memory()
