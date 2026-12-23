"""The fjord: the South Fiord of Lake Te Anau, New Zealand, from the forest high on its southern wall. The land is a laser
scan of the treetops and the ground (1 m) under photographs from the air (Land Information New Zealand, CC BY 4.0); every
tree close by stands where the scan found one. Trees, grass and sky: Poly Haven, CC0. public/places/fjord/CREDITS.md

    for l in day night; do python scripts/dev/fjord-scene.py $l /tmp/fjord/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py fjord /tmp/fjord eye=... pitch=-8 half=33
"""
import importlib
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_survey as survey  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
PITCH, HALF, LEVEL = -7.5, 33.0, 201.7
SHEETS = "CC07", "CC08"
view = survey.View(-45.1581, 167.5920, 295, "EPSG:2193")
FAR, MID, NEAR = (-9500, 9500, -50, 14950), (-2600, 2600, -50, 5150), (-900, 900, -50, 1450)


def scan(kind, box, metres, name):
    z = view.cut(survey.linz(kind, SHEETS), *box, metres, name=name) - LEVEL
    return np.where(np.isnan(z) | (z < 1.0), -4.0, z)


flown = survey.linz_photos(SHEETS, "southland/southland_2005-2011_0.75m")
wide, middle = scan("dsm", FAR, 6, "fjord_far"), scan("dsm", MID, 1.5, "fjord_mid")
top, ground = scan("dsm", NEAR, 1, "fjord_top"), scan("dem", NEAR, 1, "fjord_ground")
pictures = survey.paint("fjord_mid", view, flown, MID, 0.75, middle, 1.5, 1250 - LEVEL), survey.paint("fjord_far", view, flown, FAR, 3, wide, 6, 1250 - LEVEL)

# where the camera stands: in a gap between the trees
EYE = float(ground[45:56, 895:906].max()) + 16.0
print("eye", round(EYE, 2), flush=True)
close = np.where(ground > 0, ground + 0.45 * np.clip(top - ground, 0, 40), ground)
land = survey.Relief((close, NEAR[0], NEAR[2], 1), (middle, MID[0], MID[2], 1.5), (wide, FAR[0], FAR[2], 6))
survey.carpet(lakes, land, pictures, 22, 14800, 0.74, int(2700 * fine), int(2600 * fine), joints=((40, 3.0), (15, 1.4)), from_=2500, sharp=1500.0, grain=0.5)

x, y, h, tall = survey.crowns(top, ground, 1, NEAR[0], NEAR[2])
keep = (y > 14) & (np.abs(x) < y * 0.74 + 12) & (h > 0.5) & (y < 1400)
x, y, h, tall = x[keep], y[keep], h[keep], np.clip(tall[keep], 2.5, 34)
keep = h + tall < EYE - 2.0 - 0.06 * y + 9.0 * (np.abs(x) > 0.30 * y + 5) + 60 * (y > 140)  # leave the view open
x, y, h, tall = x[keep], y[keep], h[keep], tall[keep]
survey.wood(lakes, "wood", survey.BUSH, (x, y, h, tall), pictures[0])

FJORD = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.2, (0.1, 0.22, 0.2)), (0.6, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.2, (0.004, 0.012, 0.012)), (1.0, (0.003, 0.010, 0.012))))
lakes.deep(lakes.plain("floor", (0.1, 0.1, 0.1), look=FJORD), 24000)
lakes.lake(waves=((9.0, 0.8, 0.010), (23.0, 0.3, 0.008), (71.0, -0.4, 0.006), (260.0, 0.15, 0.003)), rough=(0.04, 0.085), calm=0.52, gust=1.5, streak=(700, 1500), far=26000)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -70, 38, 2.6, (0.90, 0.95, 1.0), 0.25)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 78, 36, 4.6, (1, 0.94, 0.86), 0.75)
kit.render(*picture, EYE, PITCH, HALF, clear=light == "night")
lakes.memory()
