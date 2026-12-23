"""The crater lake: Lake Rotomahana, New Zealand, blown out by the eruption of 1886, with its island and the split volcano
Tarawera behind. The land is a laser scan of the treetops and the ground (1 m) under photographs from the air (Land
Information New Zealand, CC BY 4.0). Trees and sky: Poly Haven, CC0. public/places/crater-lake/CREDITS.md

    for l in day night; do python scripts/dev/crater-lake-scene.py $l /tmp/crater/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py crater-lake /tmp/crater eye=170 pitch=-3.5 half=22 stars=-38.3:38:17:0.045:64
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
wide, middle, ground = survey.ashore(wide, scan("dem", FAR, 3, "crater_base"), 3, 8000), survey.ashore(middle, ground, 1), survey.ashore(ground, ground, 1)
FILM = dict(grade=(0.95, 0.80, 0.62), quiet=0.95)
pictures = survey.paint("crater_mid", view, flown, MID, 0.5, middle, 1, 9000, **FILM), survey.paint("crater_far", view, flown, FAR, 2.5, wide, 3, 9000, **FILM)
x, y, h, tall = survey.crowns(middle, ground, 1, MID[0], MID[2], apart=2.4)
keep = (np.abs(x) < y * 0.43 + 20) & (h > 0.3) & (tall < 40)
survey.wood(lakes, "wood", survey.BUSH, (x[keep], y[keep], h[keep], tall[keep]), pictures[0], tone=(0.66, 0.54, (0.84, 1.0, 0.80)))

close = np.where(ground > 0, ground + 0.5 * minimum_filter(np.clip(middle - ground, 0, 40), 9), ground)
land = survey.Relief((close, MID[0], MID[2], 1), (wide, FAR[0], FAR[2], 3))
survey.carpet(lakes, land, pictures, 260, 13800, 0.43, int(2700 * fine), int(2400 * fine), joints=((36, 2.4), (14, 1.2)), from_=1500, sharp=2600.0, grain=0.4)

BLUE = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.15, (0.12, 0.35, 0.36)), (0.6, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.15, (0.010, 0.050, 0.055)), (0.6, (0.005, 0.026, 0.040)), (1.0, (0.004, 0.022, 0.038))))
lakes.deep(lakes.plain("floor", (0.16, 0.15, 0.12), look=BLUE), 20000)
lakes.lake(waves=((7.0, 0.8, 0.010), (19.0, 0.3, 0.009), (61.0, -0.4, 0.006), (240.0, 0.15, 0.003)), rough=(0.03, 0.06), calm=0.46, gust=1.8, streak=(900, 380), far=18000)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -64, 36, 2.6, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(64)
else:
    kit.sky("kloofendal_43d_clear_puresky", 70, 34, 4.8, (1, 0.93, 0.84), 0.75)
kit.render(*picture, EYE, PITCH, HALF, clear=light == "night")
lakes.memory()
