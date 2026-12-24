"""The lake: Lake Pukaku, New Zealand, turquoise with the flour of its glaciers, from the pebbles of the eastern shore, with
lupin in flower and new snow on the Ben Ohau Range. The land is a laser scan (1 m) under photographs from the air (Land
Information New Zealand, CC BY 4.0). Stones, trees: Poly Haven, CC0. By night the southern lights stand low in the
south-west. public/places/lake/CREDITS.md

    for l in day night; do python scripts/dev/lake-scene.py $l /tmp/lake/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py lake /tmp/lake eye=4 pitch=3 half=32 day=1.05 night=1.7 swell=0.04 sky=29450760:1:1:0.75 stars=-43.92:246:1:0.045:125 glow=5474505:0:0.22:0.45:0.8
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import minimum_filter

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_flowers as flowers  # noqa: E402
import lakes_shore as shore  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402
import lakes_water as water  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
EYE, PITCH, HALF, LEVEL = 4.0, 3.0, 32.0, 525.75
DAY, NIGHT = (1.05, "29450760:1:1:0.75"), (1.7, "-43.92:246:1:0.045:125", "5474505:0:0.22:0.45:0.8")  # as for lakes-plate.py: the water shows them

# ---- the range beyond the water
SHEETS = "BY15", "BY16", "BZ15", "BZ16"
view = survey.View(-43.920, 170.174, 246, "EPSG:2193")
FAR, MID = (-9500, 9500, 0, 15000), (-3600, 4600, 2800, 6800)


def scan(kind, box, metres, name):
    z = view.cut(survey.linz(kind, SHEETS), *box, metres, name=name) - LEVEL
    return np.where(np.isnan(z) | (z < 0.5), -4.0, z)


flown = survey.linz_photos(SHEETS, "canterbury/mackenzie_2021_0.3m")
wide, top, ground = scan("dem", FAR, 3, "lake_far"), scan("dsm", MID, 1, "lake_top"), scan("dem", MID, 1, "lake_ground")
wide = survey.ashore(wide, wide, 3, 8000)
top, ground = survey.ashore(top, ground, 1, 3000), survey.ashore(ground, ground, 1, 3000)
LOOK = dict(grade=(0.80, 0.66, 0.46), quiet=1.0, dust=(860, 1330))
pictures = survey.paint("lake_mid", view, flown, MID, 1.0, top, 1, 9000, **LOOK), survey.paint("lake_far", view, flown, FAR, 3, wide, 3, 9000, **LOOK)
close = np.where(ground > 0, ground + 0.4 * minimum_filter(np.clip(top - ground, 0, 40), 9), ground)
land = survey.Relief((close, MID[0], MID[2], 1), (wide, FAR[0], FAR[2], 3))
x, y, h, tall = survey.crowns(top, ground, 1, MID[0], MID[2])
del top, ground, wide, close
#: what the glaciers grind to flour hangs in the water and gives it this colour
FLOUR = (0.030, 0.200, 0.250)
survey.carpet(lakes, land, pictures, 150, 14800, 0.70, int(2500 * fine), int(2500 * fine), joints=((40, 3.0), (15, 1.4)), from_=2500, sharp=6000.0, grain=0.55, drowned=FLOUR)
keep = (np.abs(x) < y * 0.68 + 15) & (h > 0.3) & (y < 6750) & (tall < 40)
x, y, h, tall = x[keep], y[keep], h[keep], tall[keep]
keep = survey.seen(land, EYE, x, y, h + tall, 0.70)
PINES = survey.MIXED[4:]  # on that shore nothing else runs wild
survey.wood(lakes, "wood", PINES, (x[keep], y[keep], h[keep], np.maximum(tall[keep], 3)), pictures[0], tone=(0.70, 0.58, (0.86, 1.0, 0.74)))

#: milky: the stones are gone from sight within a foot or two
MILK = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.02, (0.55, 0.80, 0.78)), (0.07, (0.10, 0.30, 0.32)), (0.16, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.02, (0.014, 0.070, 0.080)), (0.07, (0.028, 0.170, 0.200)), (1.0, FLOUR)))

beach = shore.Beach(16.5, MILK, fine=fine)
beach.strew("cobbles", beach.small, 5200, 0.06, 0.24, 2.5, 7, 46, 0.12)
beach.strew("stones", beach.small + beach.big, 420, 0.22, 0.55, 2.2, 9, 50, 0.16)
beach.boulders((
    (-7.6, 19.5, 1.9, 0.4), (-12.6, 25.0, 2.6, 2.0), (-5.2, 16.0, 0.8, 1.2), (-4.4, 23.5, 1.1, 3.0),
    (8.9, 20.6, 1.6, 5.1), (14.8, 27.0, 2.8, 0.9), (5.9, 15.4, 0.7, 2.2), (9.8, 28.5, 1.4, 4.0),
    (2.6, 27.0, 0.9, 0.3), (-19.5, 36.0, 2.4, 1.0), (21.5, 38.0, 2.0, 3.3), (-1.6, 14.3, 0.5, 1.9),
), sink=0.34)  # fmt: skip
# lupin has run wild along these shores; it keeps to the dry ground at both sides, with bleached grass between
lupins = flowers.lupins(flowers.BLUE, flowers.VIOLET, flowers.ROSE, flowers.BLUE, flowers.CREAM, old=True)
beach.grow("lupin", lupins, [4, 3, 2, 4, 0.6, 3, 3, 2, 1.5, 2, 0.5, 2], 2300, 1.6, 0.35, 1.35, 0.25, 0.20)
grass, often = lakes.grasses()
lakes.tone(grass, 0.75, 1.25, (1.10, 0.96, 0.60))
beach.grow("grass", grass, often, 15000, 0.9, 0.7, 1.5, -0.9, 0.15, 1.6)

water.still(EYE, HALF, 19, wind=0.0045, shortest=0.10, longest=2.6, breath=45.0, calm=0.25)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -125, 34, 1.9, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(125)
    lakes_sky.mirrored(HALF, PITCH, lakes_sky.by_night((800, 1280), HALF, PITCH, *NIGHT[1:]), NIGHT[0], night=True)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -128, 38, 5.2, (1, 0.95, 0.88), 0.7)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
