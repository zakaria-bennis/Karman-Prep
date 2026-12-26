"""Granite dome: Half Dome in Yosemite from the high side, from the US Geological Survey's 1 m laser survey (public
domain). Its rock is drawn at true size: water stains a metre or two wide, seams of peeling shells, grain; with scanned
firs, pines and boulders (Poly Haven, CC0). It took the place of a glacier that could not be made to look real.

    python scripts/dev/heights-land.py halfdome 37.7460 -119.5332
    python scripts/dev/heights-land.py halfdome 37.7460 -119.5332 fine CA_YosemiteNP_2019_D19/11 -1500 2300 -1500 2000
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium shrub_02
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 aerial_ground_rock autumn_field_puresky kloppenheim_02_puresky
    for l in day night; do python scripts/dev/granite-dome-scene.py $l /tmp/$l.exr 2560 1600 128; done        (FINE=1.25, or it needs more than 16 GB)
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/day2.exr <16k autumn_field_puresky.hdr> 1 20 60 10 0.42
    PLACE_STARS="37.7:237:14.6:0.045:-74" python scripts/dev/places/plate.py granite-dome /tmp/day2.exr /tmp/night.exr 25 1 20 1.45 1.4
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 25.0, 1.0, 20.0
kit.start()
land = h.Land("halfdome", 1951, 1219, 237)
land.finer("halfdome")


def soil(x, y):
    """Where things can grow: the seams the survey shows, hollows and shelves; never the dome itself."""
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    keep = 0.95 * np.clip(land.hollow(x, y, 5), -0.6, 1.0) + 0.42 * np.clip(land.hollow(x, y, 14), -2, 2.2) + 0.10 * np.clip(land.hollow(x, y, 45), -6, 6)
    keep = keep + 0.36 * patches(x, y, 130, 5) + 0.16 * patches(x, y, 24, 6) - 2.2 * np.maximum(land.steep(x, y) - 0.50, 0) + 0.10 + 0.45 * smooth(2600, 3300, y)
    crown = smooth(2390, 2450, land.above(land.at(x, y))) * smooth(560, 420, np.hypot(x - 60, y - 2300))
    return smooth(-0.05, 0.45, keep) * (1 - crown)


def shells(x, y, z, p, n):
    """Granite peels like an onion: broad smooth sheets that end in one sharp step."""
    out = 0
    for apart, deep, seed in ((58, 2.6, 27), (23, 1.2, 28), (9, 0.5, 29)):
        turn = z * 0.85 + 0.30 * x - 0.22 * y + apart * (0.9 * patches(x, y, apart * 5, seed) + 0.16 * patches(x, y, apart * 1.2, seed + 9))
        step = (turn / apart) % 1
        out = out + deep * (step - smooth(0.965, 1.0, step)) * smooth(0.1, 0.8, patches(x, y, apart * 6, seed + 20))
    return out * smooth(0.02, 0.2, 1 - n[..., 2])


paint = h.true_rock("granite", (0.112, 0.108, 0.104), (0.205, 0.197, 0.187), fresh=(0.31, 0.299, 0.284))
# gravel, needles and thin soil on what is nearly level
duff = paint.mix(0.5, paint.tone(paint.scan("aerial_ground_rock", "diff", 14), 0.7, 0.42, (1.0, 0.92, 0.80)), (0.085, 0.066, 0.046))
paint.finish(paint.mix(paint.number("soil"), paint.colour, duff), paint.height)
more = lambda x, y, z, flat: [("soil", soil(x, y) * smooth(0.62, 0.86, flat))]  # noqa: E731
sides = dict(raw=1.0, face=0.0, more=more, calm=shells, fill=0.01)
near = dict(sides, rock=((0.7, "marble_cliff_05", 95), (0.25, "marble_cliff_01", 22)), blocks=((46, 2.4), (19, 1.5), (8, 0.8), (3, 0.3)))
h.mountains(land, "ridge", 60, 1500, HALF, paint, eye=EYE, rows=2000, cols=1700, **near)
h.mountains(land, "dome", 1492, 2720, HALF, paint, eye=EYE, rows=2500, cols=2200, **dict(sides, rock=((0.7, "marble_cliff_05", 70), (0.35, "marble_cliff_01", 24))))
h.mountains(land, "valley", 2690, 14000, HALF, paint, eye=EYE, rows=1500, cols=1500, **dict(sides, rock=((6, "marble_cliff_05", 430), (2, "marble_cliff_01", 180)), blocks=((110, 9.0), (46, 5.0), (20, 2.6))))
h.mountains(land, "range", 13900, 44000, HALF, paint, eye=EYE, rows=500, cols=1200, **dict(sides, rock=((16, "marble_cliff_03", 1300),)))

if h.ONLY != "land":
    greens = ((0.78, 0.66, (0.80, 0.98, 0.78)), (0.60, 0.44, (0.84, 1.0, 0.88)), (0.85, 0.82, (0.96, 1.0, 0.64)), (0.62, 0.60, (1.0, 0.95, 0.74)))
    young = [o for o in h.whole("fir_sapling_medium") if o.name.split(".")[0][:-5].endswith(("m_a", "m_b", "m_c"))]
    wood = lambda x, y, z: np.clip(1.45 * soil(x, y) ** 1.6 - 0.02, 0, 0.98)  # noqa: E731
    age = lambda x, y: np.clip(0.85 + 0.42 * patches(x, y, 34, 50) + 0.20 * patches(x, y, 7, 52) + 0.6 * (soil(x, y) - 0.6), 0.25, 1.9)  # noqa: E731
    near = h.varied(h.wild(h.conifers(1), 3), greens)
    h.slim(h.grow(land, "firs", near, [1] * 9 + [1] * 9, 70, 1250, 4.3, 0.35, 1.25, HALF, EYE, wood, 22, 0.6, 0.05), 0.5, 1.05, age)
    h.slim(h.grow(land, "young firs", h.varied(h.wild(young, 2), greens), [1] * (2 * len(young)), 60, 800, 3.4, 0.25, 1.5, HALF, EYE, lambda x, y, z: 0.75 * smooth(0.12, 0.6, soil(x, y)), 6, 0.2, 0.06), 0.7, 1.2)
    far = h.varied(h.wild(h.conifers(2), 4, 1), greens)
    share = [5, 5, 5, 5, 1] * 3 + [5, 5, 5, 5, 1] * 3
    h.slim(h.grow(land, "far firs", far, share, 1250, 4200, 5.0, 0.4, 1.2, HALF, EYE, wood, 22, 0.8, 0.05), 0.6, 1.1, age)
    h.slim(h.grow(land, "farthest firs", far, share, 4200, 13000, 8.5, 0.7, 1.5, HALF, EYE, wood, 22, 0.8), 0.8, 1.25, age)
    # manzanita and huckleberry oak: low and dark, in every crack the trees leave
    scrub = h.varied([o for o in h.whole("shrub_02", 1)], ((0.65, 0.42, (0.90, 1.0, 0.76)), (0.60, 0.62, (0.98, 1.0, 0.72)), (0.55, 0.52, (1.0, 0.92, 0.70))))
    low = lambda x, y, z: np.clip(1.1 * smooth(0.05, 0.40, soil(x, y)) - 0.10 + 0.10 * patches(x, y, 11, 51), 0, 0.85)  # noqa: E731
    h.grow(land, "scrub", scrub, [1] * len(scrub), 60, 900, 2.6, 0.7, 2.4, HALF, EYE, low, 1.5, 0.2, 0.1)
    h.grow(land, "far scrub", scrub, [1] * len(scrub), 900, 2700, 4.6, 1.6, 4.0, HALF, EYE, low, 2.5, 0.4, 0.1)
    stones = h.boulders(0.22, 0.62, (1.0, 0.98, 0.95))
    lie = lambda x, y, z: smooth(0.75, 0.45, land.steep(x, y)) * smooth(-0.6, 1.6, patches(x, y, 34, 40)) * 0.55  # noqa: E731
    h.grow(land, "boulders", stones, [1] * len(stones), 60, 1400, 4.4, 0.5, 2.8, HALF, EYE, lie, 2, 0.25, 0.5)
    h.grow(land, "blocks", stones, [1] * len(stones), 1400, 2700, 7.0, 1.5, 5.5, HALF, EYE, lie, 3, 0.6, 0.5)

if h.light == "night":
    kit.sky("kloppenheim_02_puresky", 74, 27, 1.9, (0.80, 0.90, 1), 0.16)
else:
    kit.sky("autumn_field_puresky", 78, 31, 5.4, (1, 0.93, 0.82), 0.55)
h.shoot(EYE, PITCH, HALF, clear=True)
