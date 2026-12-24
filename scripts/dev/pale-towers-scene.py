"""Pale towers: the Cirque of the Towers in Wyoming (US Geological Survey, 1 m laser survey, public domain), a ring of
granite needles at the head of a high meadow. Its rock is drawn at true size, with fallen blocks at its feet, and
scanned grass, boulders and firs (Poly Haven, CC0).

    python scripts/dev/heights-land.py cirque 42.773 -109.217
    python scripts/dev/heights-land.py cirque 42.773 -109.217 fine WY_FEMA_East_2019_D19/12 -3400 2400 -2600 2200
    python scripts/dev/heights-land.py cirque 42.773 -109.217 photo 2 -3400 2400 -2600 2200
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium wild_rooibos_bush grass_medium_01 grass_medium_02
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_05 aerial_rocks_02 aerial_rocks_04 aerial_grass_rock gray_rocks sunflowers_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/pale-towers-scene.py $l /tmp/$l.exr 2560 1600 80; done        (FINE=1.2, or it needs more than 16 GB)
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/day2.exr <16k sunflowers_puresky.hdr> 4 27 120 6 0.36 1.0,0.98,1.08 0.7
    python scripts/dev/heights-sky.py /tmp/night.exr /tmp/night2.exr <16k qwantani_dusk_2_puresky.hdr> 4 27 150 4 0.17 0.86,0.95,1.10 0.4
    PLACE_DUSK=1 python scripts/dev/places/plate.py pale-towers /tmp/day2.exr /tmp/night2.exr 2.2 4 27 1.5 0.72
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 2.2, 4.0, 27.0
kit.start()
a = math.radians(60)


def taller(x, y, z):
    """The towers an eighth taller, as a long lens makes them; the meadow gently rolling."""
    far = smooth(700, 2200, y)
    return z * (1 + 0.16 * far) + (1 - smooth(300, 900, y)) * (0.5 * patches(x, y, 38, 3) + 0.14 * patches(x, y, 9, 4)) * smooth(0, 25, np.hypot(x, y))


land = h.Land("cirque", 1500 * math.sin(a), 1500 * math.cos(a), 245, change=taller)
land.finer("cirque")
seen = land.aerial("cirque")


def grass(x, y, z, flat):
    """Turf on whatever holds it: the valley floor, shelves, tongues between the slabs."""
    hold = 2.6 * (seen(x, y)[..., 3] - 0.10) + 1.0 * (flat - 0.80) + 0.10 * np.clip(land.hollow(x, y, 14), -3, 3) + 0.16 * patches(x, y, 60, 5) + 0.10 * patches(x, y, 14, 6)
    return smooth(-0.06, 0.16, hold) * (1 - smooth(170, 380, z + 50 * patches(x, y, 200, 6)))


def snow(x, y, z, flat):
    """What is left of the winter: in deep gullies and at the foot of the walls, never on open ground."""
    lie = 0.30 * land.hollow(x, y, 12) + 0.11 * land.hollow(x, y, 40) + np.interp(flat, [0.40, 0.62, 0.80, 0.95], [-1.8, -0.4, 0.1, -0.5])
    lie = lie - 7.0 * np.clip(seen(x, y)[..., 3] - 0.03, 0, 0.3) - 1.6 * smooth(0.90, 0.97, flat) * (1 - smooth(140, 260, z))
    return lie - 0.95 + 0.35 * patches(x, y, 260, 1) + smooth(120, 520, z) * 0.55


def water(x, y, z, flat):
    """The lake on the valley floor: the survey has it as level as a table."""
    return smooth(0.012, 0.004, land.steep(x, y, 9)) * (1 - smooth(60, 120, z)) * smooth(520, 600, y)


p = h.true_rock("granite", (0.150, 0.140, 0.128), (0.265, 0.246, 0.222), (0.255, 0.180, 0.112), (0.34, 0.318, 0.285), stains=0.85, scale=0.55)
photo, there = p.above(land)
turf = p.tone(p.mix(0.5, p.scan("aerial_grass_rock", "diff", 24, 0.3), p.scan("aerial_grass_rock", "diff", 90, 1.3)), 0.72, 0.36, (0.92, 0.98, 0.72))
turf = p.mix(p.sum("MULTIPLY", 0.7, there), turf, p.tone(photo, 1.0, 1.0))
# broken stone lies on whatever is not steep, in the colours it has from the air
bare = p.mix(p.sum("MULTIPLY", there, p.ramp(p.number("steep"), 0.34, 0.16)), p.colour, p.mix(1.0, p.tone(photo, 0.9, 1.0), p.ramp(p.noise(2.2, 8, 0.72, 41), 0.28, 0.70, 0.60, 1.25), "MULTIPLY"))
# where it steepens, slabs with turf between them, scanned from the air on a real mountainside
slabs = p.tone(p.mix(p.ramp(p.noise(90, 5, 0.6, 43), 0.42, 0.58), p.scan("aerial_rocks_02", "diff", 78), p.scan("aerial_rocks_04", "diff", 74)), 0.55, 0.95, (1.0, 0.98, 0.95))
bare = p.mix(p.sum("MULTIPLY", 0.8, p.sum("MULTIPLY", p.ramp(p.number("steep"), 0.14, 0.26), p.ramp(p.number("steep"), 0.58, 0.40))), bare, slabs)
c = p.mix(p.ramp(p.sum("ADD", p.number("grass"), p.sum("MULTIPLY", 0.9, p.sum("SUBTRACT", p.noise(4, 7, 0.68, 30), 0.5))), 0.38, 0.56), bare, turf)
white = p.snowed(p.number("lie"), 0.66, 2.4)
lake = p.ramp(p.number("water"), 0.4, 0.6)
height = p.blend(white, p.height, p.sum("MULTIPLY", 0.8, p.noise(5, 5, 0.55, 32)))
height = p.blend(lake, height, p.sum("MULTIPLY", 0.012, p.noise((3, 1.1, 1), 4, 0.6, 44)))
p.finish(p.mix(lake, p.mix(white, c, (0.70, 0.725, 0.75)), (0.012, 0.022, 0.022)), height, p.blend(lake, 0.82, 0.06))
rock = ((3, "marble_cliff_05", 420), (2.2, "aerial_rocks_02", 78))
# this granite splits upright, into ribs and corners; ledges cross them, far apart; much of it is whole
joints = h.split((84, 11.0, (1, 0.3, 0.06), 81), (30, 5.0, (1, -0.25, -0.04), 82), (11, 2.0, (1, 0.1, 0.08), 83), (4.2, 0.7, (1, 0.2, 0), 84), (120, 7.0, (0.15, 0, 1), 85), (37, 2.6, (-0.1, 0, 1), 86), (9, 0.7, (0.1, 0, 1), 87), sway=9)
walls = dict(rock=rock, calm=joints, blocks=((90, 3.0), (30, 2.4), (11, 1.4), (4, 0.7)), raw=0.12, face=-0.05, fill=0.01, more=lambda x, y, z, flat: [("grass", grass(x, y, z, flat)), ("lie", snow(x, y, z, flat)), ("water", water(x, y, z, flat))], quiet=lambda x, y, z, flat: (0.22 + 0.78 * smooth(0.80, 0.58, flat)) * (1 - water(x, y, z, flat)))
h.mountains(land, "foot", 520, 1400, HALF, p, eye=EYE, rows=1500, cols=2200, much=lambda x, y: smooth(520, 700, y), **walls)
# the walls are seen square on: rows near enough together to climb them in even steps
h.mountains(land, "towers", 1385, 3900, HALF, p, eye=EYE, rows=3600, cols=2500, **walls)
h.mountains(land, "behind", 3850, 9000, HALF, p, eye=EYE, rows=1300, cols=1600, **walls)

# ---- the meadow
h.ground(land, "meadow", 560, HALF, "aerial_grass_rock", 13, (0.95, 0.24), (0.80, 1.0, 0.58), 0.55)


def tufts(x, y, z):
    return np.clip(0.62 + 0.30 * patches(x, y, 7, 7) + 0.15 * patches(x, y, 24, 8), 0.05, 1)


blades = h.grasses()
h.recolour(blades, 1.05, 1.45, (0.88, 1.0, 0.56))
h.grow(land, "grass", blades, [1] * len(blades), 3, 55, 0.17, 0.7, 1.7, HALF, EYE, tufts, 0.4, 0.03, 0.12)
h.grow(land, "grass far", blades, [1] * len(blades), 55, 230, 0.28, 1.0, 2.2, HALF, EYE, tufts, 0.6, 0.03, 0.12)
h.grow(land, "grass farther", blades, [1] * len(blades), 230, 620, 0.75, 1.8, 3.4, HALF, EYE, tufts, 0.9, 0.05, 0.12)
straw = [o for o in h.whole("grass_medium_01") if "tall" in o.name] + [o for o in h.whole("grass_medium_02") if o.name.split(".")[0][-1] in "de"]
h.recolour(straw, 0.6, 1.8, (1.0, 0.90, 0.62))
h.grow(land, "tussocks", straw, [1, 1, 1, 2, 2], 6, 260, 0.62, 1.2, 2.8, HALF, EYE, lambda x, y, z: np.clip(0.30 + 0.38 * patches(x, y, 9, 14) + 0.2 * patches(x, y, 34, 15), 0, 0.95), 0.9, 0.05, 0.2)
stones = h.boulders(0.26, 0.60, (1.0, 0.96, 0.90))
heath = h.whole("wild_rooibos_bush")
# huckleberry, turned red as it is up there in September; it creeps over the meadow in drifts
h.varied(heath, ((1.5, 1.5, (1.0, 0.16, 0.09)), (1.4, 1.1, (0.85, 0.09, 0.08)), (1.4, 1.7, (1.0, 0.34, 0.10)), (1.2, 1.0, (0.62, 0.42, 0.14))))
drifts = lambda x, y, z: smooth(-0.1, 1.0, patches(x, y, 21, 12) + 0.5 * patches(x, y, 6, 13))  # noqa: E731
h.grow(land, "heath", heath, [1] * len(heath), 4, 90, 0.62, 0.5, 1.4, HALF, EYE, lambda x, y, z: drifts(x, y, z) * 0.9, 0.5, 0.05, 0.12)
h.grow(land, "heath far", heath, [1] * len(heath), 90, 520, 1.5, 1.1, 2.6, HALF, EYE, lambda x, y, z: drifts(x, y, z) * 0.85, 0.6, 0.06, 0.12)
# and between them low gray-green scrub, so that no plant stands alone in its kind
low = h.varied([o for o in h.whole("shrub_02", 1)], ((0.8, 0.7, (0.86, 1.0, 0.62)), (0.9, 1.1, (1.0, 0.86, 0.36)), (0.7, 0.55, (0.80, 1.0, 0.74))))
h.grow(land, "scrub", low, [1] * len(low), 7, 420, 1.7, 0.25, 1.0, HALF, EYE, lambda x, y, z: smooth(0.2, 1.2, patches(x, y, 27, 66) + 0.5 * patches(x, y, 7, 67)) * 0.8, 0.8, 0.12, 0.1)
h.grow(land, "stones", stones, [1] * len(stones), 6, 420, 5.0, 0.15, 1.3, HALF, EYE, lambda x, y, z: smooth(0.4, 2.0, patches(x, y, 30, 9)) * 0.5, 1, 0.22, 0.3)
for k, (x, yy, size, turn) in enumerate(((-4.6, 9.5, 2.3, 0.4), (-7.0, 13.5, 3.4, 2.2), (-2.9, 7.6, 0.8, 1.0), (6.4, 11.5, 2.6, 5.0), (4.6, 8.8, 1.0, 3.1), (10.5, 20, 3.8, 0.9), (-15, 30, 4.0, 1.5), (2.0, 34, 1.8, 2.0), (22, 52, 4.6, 0.2))):
    h.put(stones[k % len(stones)], x, yy, float(land.at(x, yy)) - size * 0.36, size, turn, (0.05, 0.08))


def copse(x, y, z):
    edge = smooth(0.10, 0.42, np.abs(x) / y)
    return np.clip(0.9 * edge * smooth(-0.3, 1.0, patches(x, y, 110, 10)) * (1 - smooth(110, 200, z)), 0, 0.9)


def tall(x, y, z):
    """The old firs keep to the right and the distance: close on the left they would stand on bare stems."""
    return copse(x, y, z) * np.where(x < 0, smooth(230, 330, y), 1)


if h.ONLY != "land":
    greens = ((0.75, 0.62, (0.80, 0.98, 0.78)), (0.62, 0.48, (0.86, 1.0, 0.86)), (0.85, 0.80, (0.94, 1.0, 0.66)))
    firs = h.varied(h.wild(h.thin(h.conifers(1, ("fir",)), 0.6), 3, 1), greens)
    small = [o for o in h.whole("fir_sapling_medium") if o.name.split(".")[0][:-5].endswith(("m_a", "m_b", "m_c"))]
    h.grow(land, "young firs", h.varied(small, greens[:2]), [1] * len(small), 260, 620, 4.6, 0.3, 1.5, HALF, EYE, lambda x, y, z: copse(x, y, z) * 0.9, 9, 0.2)
    h.slim(h.grow(land, "firs", firs, [4, 4, 4, 1] * 3, 330, 560, 5.5, 0.3, 0.95, HALF, EYE, tall, 16), 0.6, 0.9)
    far = h.varied(h.wild(h.thin(h.conifers(2), 0.3), 3, 1), greens)
    grove = lambda x, y, z: np.clip(1.6 * copse(x, y, z) ** 1.2, 0, 0.97)  # noqa: E731
    h.slim(h.grow(land, "far firs", far, [6, 6, 6, 1] * 3 + [2, 2, 2, 1] * 3, 560, 2600, 5.5, 0.35, 0.95, HALF, EYE, grove, 16), 0.6, 0.9)

    def fallen(x, y, z):
        """Blocks lie where the walls drop them: thick on the slopes below, a few far out on the grass."""
        s = land.steep(x, y, 8)
        return smooth(0.30, 0.55, s) * (1 - smooth(0.80, 1.0, s)) * smooth(-0.8, 0.9, patches(x, y, 90, 40)) * 0.8 + 0.02 * smooth(0.2, 1.4, patches(x, y, 60, 41))

    h.grow(land, "blocks", stones, [1] * len(stones), 420, 1500, 4.2, 0.8, 3.6, HALF, EYE, fallen, 3, 0.25, 0.5)
    h.grow(land, "far blocks", stones, [1] * len(stones), 1500, 3300, 7.5, 2.2, 7.0, HALF, EYE, fallen, 4, 0.25, 0.5)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 112, 1.6, 2.3, (1, 0.40, 0.28), 0.24)
else:
    kit.sky("sunflowers_puresky", 98, 14, 7.2, (1, 0.62, 0.32), 0.5)
h.shoot(EYE, PITCH, HALF, clear=True)
