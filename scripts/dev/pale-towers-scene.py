"""Pale towers: the Cirque of the Towers in Wyoming (US Geological Survey, public domain), a ring of pale granite
needles at the head of a high meadow, with scanned rock, grass, boulders and firs (Poly Haven, CC0).

    python scripts/dev/heights-land.py cirque 42.773 -109.217
    python scripts/dev/places/assets.py 1k fir_tree_01 fir_sapling_medium wild_rooibos_bush grass_medium_01 grass_medium_02
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 aerial_grass_rock gray_rocks sunflowers_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/pale-towers-scene.py $l /tmp/$l.exr 1920 1200 56; done
    PLACE_DUSK=1 python scripts/dev/places/plate.py pale-towers /tmp/day.exr /tmp/night.exr 2.2 4 27 1.35 0.85
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches, rng = h.kit, h.smooth, h.patches, h.rng
EYE, PITCH, HALF = 2.2, 4.0, 27.0
kit.start()
a = math.radians(60)


def taller(x, y, z):
    """The towers an eighth taller, as a long lens makes them; the meadow gently rolling."""
    far = smooth(700, 2200, y)
    return z * (1 + 0.16 * far) + (1 - smooth(300, 900, y)) * (0.5 * patches(x, y, 38, 3) + 0.14 * patches(x, y, 9, 4)) * smooth(0, 25, np.hypot(x, y))


land = h.Land("cirque", 1500 * math.sin(a), 1500 * math.cos(a), 245, change=taller)


def snow(x, y, z, flat):
    """Old summer snow: in the gullies and at the feet of the walls that turn from the sun."""
    lie = np.interp(flat, [0.40, 0.60, 0.78, 0.92], [-16, -8, -3.4, -4.2])
    return lie + smooth(160, 520, z) * 2.2 + 1.7 * patches(x, y, 420, 1) + 1.2 * patches(x, y, 120, 2) - 20 * (1 - smooth(90, 220, z))


def green(x, y, z, flat):
    return smooth(0.87, 0.955, flat + 0.05 * patches(x, y, 60, 5)) * (1 - smooth(150, 330, z + 40 * patches(x, y, 200, 6)))


def streaks(x, y, z, flat):
    """Dark stains where water runs down the walls, in long lines from every ledge; some walls have many, some none."""
    thin = patches(x, y, 11, 21) + 0.8 * patches(x, y, 34, 22) + 0.5 * patches(x, y, 5, 23)
    much = smooth(-0.8, 1.0, patches(x, y + 0.6 * z, 260, 24))
    return smooth(0.0, 1.5, thin) * much * (1 - smooth(0.55, 0.85, flat))


def ledges(x, y, z, p, n):
    """Level breaks across the walls, near together on one and far apart on the next, with clean slabs between."""
    wall = 1 - smooth(0.55, 0.80, n[..., 2])
    tilt = z + 0.22 * x + 26 * patches(x, y, 300, 25) + 5 * patches(x, y, 45, 26)
    out = 0
    for apart, deep, seed in ((74, 7.0, 27), (31, 3.2, 28), (13, 1.3, 29)):
        step = (tilt / apart) % 1
        out = out + deep * (step - smooth(0.86, 1.0, step)) * smooth(-0.6, 0.7, patches(x, y, 420, seed))
    return out * wall


paint = h.stone_paint("granite", 95, (0.26, 0.38), (0.97, 0.97, 1.0), loose=("gray_rocks", 26, (0.35, 0.56), (1.0, 0.98, 0.95)), green=("aerial_grass_rock", 34, (0.7, 0.44), (0.82, 1.0, 0.76)), crack=0.8)
before = paint.body.inputs["Base Color"].links[0].from_socket
stained = paint.mix(paint.number("streaks"), before, paint.tone(before, 0.8, 0.40, (0.97, 0.98, 1.03)))
paint.set(Base_Color=paint.mix(paint.number("snow"), stained, before))
rock = ((15, "marble_cliff_05", 520), (8, "marble_cliff_01", 230), (5.0, "marble_cliff_05", 120), (2.4, "marble_cliff_03", 52), (1.0, "marble_cliff_05", 22))
walls = dict(rock=rock, snow=snow, green=green, raw=0.12, face=0.0, calm=ledges, more=lambda x, y, z, flat: [("streaks", streaks(x, y, z, flat))])
h.mountains(land, "foot", 520, 1400, HALF, paint, rows=1100, cols=1750, **walls)
# the walls are seen square on: rows near enough together to climb them in even steps
h.mountains(land, "towers", 1385, 3900, HALF, paint, rows=3800, cols=1900, fill=2.5, **walls)
h.mountains(land, "behind", 3850, 9000, HALF, paint, rows=1300, cols=1500, **walls)

# ---- the meadow
h.ground(land, "meadow", 560, HALF, "aerial_grass_rock", 15, (0.75, 0.30), (0.82, 1.0, 0.72), 0.55)


def tufts(x, y, z):
    return np.clip(0.62 + 0.30 * patches(x, y, 7, 7) + 0.15 * patches(x, y, 24, 8), 0.05, 1)


blades = h.grasses()
h.recolour(blades, 0.85, 1.9, (0.95, 1.0, 0.76))
h.grow(land, "grass", blades, [1] * len(blades), 3, 55, 0.17, 0.7, 1.7, HALF, EYE, tufts, 0.4, 0.03, 0.12)
h.grow(land, "grass far", blades, [1] * len(blades), 55, 200, 0.42, 1.0, 2.2, HALF, EYE, tufts, 0.6, 0.03, 0.12)
stones = h.boulders(0.26, 0.78, (0.98, 0.98, 1.0))
heath = h.whole("wild_rooibos_bush")
h.recolour(heath, 0.8, 1.0, (0.8, 1.0, 0.75))
h.grow(land, "heath", heath, [1] * len(heath), 5, 220, 1.0, 0.7, 1.7, HALF, EYE, lambda x, y, z: smooth(0.6, 1.8, patches(x, y, 14, 12)) * 0.7, 0.5, 0.05, 0.1)
h.grow(land, "stones", stones, [1] * len(stones), 6, 420, 5.0, 0.15, 1.3, HALF, EYE, lambda x, y, z: smooth(0.4, 2.0, patches(x, y, 30, 9)) * 0.5, 1, 0.22, 0.3)
for k, (x, yy, size, turn) in enumerate(((-4.6, 9.5, 2.3, 0.4), (-7.0, 13.5, 3.4, 2.2), (-2.9, 7.6, 0.8, 1.0), (6.4, 11.5, 2.6, 5.0), (4.6, 8.8, 1.0, 3.1), (10.5, 20, 3.8, 0.9), (-15, 30, 4.0, 1.5), (2.0, 34, 1.8, 2.0), (22, 52, 4.6, 0.2))):
    h.put(stones[k % len(stones)], x, yy, float(land.at(x, yy)) - size * 0.24, size, turn, (0.05, 0.08))


def copse(x, y, z):
    edge = smooth(0.10, 0.42, np.abs(x) / y)
    return np.clip(0.9 * edge * smooth(-0.3, 1.0, patches(x, y, 110, 10)) * (1 - smooth(110, 200, z)), 0, 0.9)


def tall(x, y, z):
    """The old firs keep to the right and the distance: close on the left they would stand on bare stems."""
    return copse(x, y, z) * np.where(x < 0, smooth(230, 330, y), 1)


if h.ONLY != "land":
    firs = h.conifers(1, ("fir",))
    small = [o for o in h.whole("fir_sapling_medium") if o.name[:-5].endswith(("m_a", "m_b", "m_c"))]
    h.grow(land, "young firs", small, [1] * len(small), 30, 420, 5.5, 0.4, 1.5, HALF, EYE, lambda x, y, z: copse(x, y, z) * 0.9, 9, 0.2)
    h.grow(land, "firs", firs, [1, 1, 1], 70, 420, 7, 0.35, 0.95, HALF, EYE, tall, 16)
    h.grow(land, "far firs", h.conifers(2, ("fir",)), [1, 1, 1], 420, 2600, 9, 0.45, 1.0, HALF, EYE, copse, 16)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 112, 1.6, 2.3, (1, 0.36, 0.26), 0.24)
else:
    kit.sky("sunflowers_puresky", 100, 38, 4.6, (1, 0.93, 0.82), 0.75)
h.shoot(EYE, PITCH, HALF)
