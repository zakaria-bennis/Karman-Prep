"""Glacier valley: the Ruth Glacier in Alaska (US Geological Survey, 5 m, public domain), its dark stripes of broken
rock sweeping in one great curve toward Denali, with scanned rock, ice, snow and boulders (Poly Haven, CC0).

    python scripts/dev/heights-land.py ruth 62.92 -150.72 13
    python scripts/dev/places/assets.py 1k wild_rooibos_bush grass_medium_01 grass_medium_02
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 snow_field_aerial aerial_rocks_04 aerial_ground_rock gray_rocks scythian_tombs_puresky rosendal_park_sunset_puresky
    for l in day night; do python scripts/dev/glacier-valley-scene.py $l /tmp/$l.exr 1920 1200 48; done
    PLACE_DUSK=1 python scripts/dev/places/plate.py glacier-valley /tmp/day.exr /tmp/night.exr 9 -3.5 28 1.35 0.36
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 9.0, -3.5, 28.0
kit.start()


def seams(z, step):
    """The survey has a few saw-toothed joins between its sheets: a small median takes them out."""
    from scipy.ndimage import median_filter

    m = median_filter(z, 5)
    return np.where(np.abs(z - m) > 14, m, z)


land = h.Land("ruth", 7030, -21135, 330)
land.layers = [(seams(z, at["step"]), at) for z, at in land.layers]
land.foot = 0.0
land.foot = land.at(0.0, 0.0)
print("feet", land.foot, "m above the sea")
# the ice: wide, nearly level, low; and on it the ridges that carry stones, which stand above the clean ice
def level(z, step):
    even = np.hypot(*np.gradient(gaussian_filter(z, 170 / step), step)) < 0.075  # its stripes are hills of their own: look past them
    return gaussian_filter((even & (z < 1900)).astype("f4"), 70 / step)


ice = land.map(level)
high = land.map(lambda z, step: gaussian_filter(z, 16 / step) - gaussian_filter(z, 150 / step))


def on_ice(x, y, z):
    ragged = 0.05 * patches(x, y, 130, 5) + 0.03 * patches(x, y, 40, 6)
    return smooth(0.50, 0.56, ice(x, y) + ragged) * smooth(-12, -18, z)


def stones_on_ice(x, y):
    """Stripes of stones where they stand up from the clean ice, and a thin dirty scatter between."""
    lines = high(x, y) + 0.9 * patches(x, y, 45, 3) + 0.5 * patches(x, y, 260, 4) + 0.45 * patches(x, y, 14, 21) + 0.35 * patches(x, y, 5, 22)
    edge = 1 - smooth(0.56, 0.80, ice(x, y))  # and all along its sides
    return np.maximum(smooth(0.35, 1.05, lines), edge * smooth(-1.2, 0.6, patches(x, y, 70, 7) + edge))


def snow(x, y, z, flat):
    up = land.above(z) + 110 * patches(x, y, 900, 1) + 60 * patches(x, y, 220, 2)
    lie = np.interp(flat, [0.42, 0.62, 0.78, 0.92], [-15, -5.5, 0.5, 3.5]) + np.interp(up, [900, 1300, 1900, 3200], [-18, -6, 0.5, 6])
    return np.where(on_ice(x, y, z) > 0.5, -40, lie)


def green(x, y, z, flat):
    return smooth(0.80, 0.95, flat + 0.05 * patches(x, y, 70, 9)) * smooth(-1.9, 0.2, patches(x, y, 180, 10)) * (1 - smooth(850, 1150, land.above(z) + 60 * patches(x, y, 200, 6))) * (1 - smooth(0.16, 0.40, ice(x, y) + 0.05 * patches(x, y, 90, 13)))  # bare ground beside it, where the ice was


def cracks(x, y, apart, wide, seed):
    """Long curved cracks across the way the ice flows: 1 in a crack, 0 between. They open and close along their length."""
    along = 0.86 * y + 0.50 * x + 1.5 * apart * patches(x, y, apart * 9, seed) + 0.22 * apart * patches(x, y, apart * 1.4, seed + 1)
    off = np.abs((along / apart) % 1 - 0.5) * apart
    gape = wide * smooth(-0.2, 1.1, patches(x * 0.5, y, apart * 3, seed + 2))
    return 1 - smooth(gape * 0.5, gape + 0.8, off)


def crevasses(x, y, z, p, n):
    """Most of the ice is worn smooth and only dimpled; where it bends it splits into rows of cracks."""
    much = on_ice(x, y, z)
    broken = smooth(-0.1, 0.9, patches(x, y, 620, 8))
    worn = 2.4 * h.laid(h.relief("marble_cliff_05"), p, n, 460) + 1.2 * h.laid(h.relief("marble_cliff_01"), p, n, 130) + 0.7 * h.laid(h.relief("marble_cliff_03"), p, n, 34)
    split = 7 * cracks(x, y, 34, 3.2, 31) + 4 * cracks(x, y, 15, 1.5, 35) * smooth(-0.3, 0.8, patches(x, y, 240, 39))
    rubble = stones_on_ice(x, y) * (1.6 + 1.5 * h.laid(h.relief("marble_cliff_01"), p, n, 71) + 0.6 * patches(x, y, 9, 45) + 0.4 * patches(x, y, 4, 46))
    return much * (worn * (0.7 + 1.5 * broken) - split * broken * (1 - smooth(2600, 5200, y)) + rubble)


def dirt(x, y):
    """Dust and grit the wind and the melt water leave on old ice."""
    return smooth(-0.9, 1.6, patches(x, y, 210, 41) + 0.7 * patches(x, y, 32, 42) + 0.4 * patches(x, y, 7, 43))


paint = h.stone_paint("slate", 110, (0.30, 0.34), (0.94, 0.97, 1.04), loose=("gray_rocks", 30, (0.25, 0.50), (0.98, 0.98, 1.0)), green=("aerial_grass_rock", 38, (0.75, 0.24), (1.0, 0.80, 0.56)))
old = paint.mix(0.5, paint.scan("marble_cliff_05", "diff", 90, 0.8), paint.scan("marble_cliff_05", "diff", 330, 0.2))
clean = paint.mix(0.55, paint.tone(old, 0.1, 1.45, (0.88, 0.97, 1.03)), paint.tone(paint.scan("snow_02", "diff", 45), 0.2, 1.35, (0.84, 0.95, 1.02)))
rubble = paint.tone(paint.mix(0.5, paint.scan("aerial_rocks_04", "diff", 60, 0.8), paint.scan("gray_rocks", "diff", 23)), 0.22, 0.36, (1.0, 0.97, 0.94))
before = paint.body.inputs["Base Color"].links[0].from_socket
paint.set(Base_Color=paint.mix(paint.number("ice"), before, paint.mix(paint.number("rubble"), paint.mix(paint.number("dirt"), clean, paint.tone(clean, 0.0, 0.52, (0.98, 1.0, 1.0))), rubble)))
rock = ((13, "marble_cliff_03", 420), (7, "marble_cliff_01", 210), (6, "marble_cliff_05", 120), (3, "marble_cliff_03", 52))
more = lambda x, y, z, flat: [("ice", on_ice(x, y, z)), ("rubble", stones_on_ice(x, y)), ("dirt", dirt(x, y))]  # noqa: E731
h.mountains(land, "valley", 170, 14000, HALF, paint, rows=2900, cols=1700, rock=rock, snow=snow, green=green, raw=0.16, face=-0.05, more=more, calm=crevasses)
h.mountains(land, "range", 14000, 48000, HALF, paint, rows=700, cols=1500, rock=((70, "marble_cliff_03", 1700), (40, "marble_cliff_01", 800), (26, "marble_cliff_05", 420)), snow=lambda *a: snow(*a) * 2.4 - 6, fill=2, raw=0.10, face=-0.05, more=more)

# ---- the rim we stand on: stones, heath and a little grass
h.ground(land, "rim", 200, HALF, "aerial_ground_rock", 20, (0.35, 0.50), (1.0, 0.98, 0.94), 0.8)
stones = h.boulders(0.22, 0.75, (0.97, 0.98, 1.0))
h.grow(land, "stones", stones, [1] * len(stones), 5, 180, 1.6, 0.15, 1.5, HALF, EYE, lambda x, y, z: smooth(-0.2, 1.6, patches(x, y, 16, 9)) * 0.7, 1, 0.12, 0.4)
blades, heath = h.grasses(), h.whole("wild_rooibos_bush")
h.recolour(blades, 0.6, 1.4, (1.0, 0.93, 0.66))
h.recolour(heath, 1.1, 1.15, (1.0, 0.52, 0.34))  # the short northern autumn
h.grow(land, "grass", blades, [1] * len(blades), 4, 90, 0.3, 0.7, 1.6, HALF, EYE, lambda x, y, z: smooth(-0.2, 1.0, patches(x, y, 9, 7)) * 0.9, 0.4, 0.02, 0.1)
h.grow(land, "slope stones", stones, [1] * len(stones), 180, 1100, 9, 0.8, 3.6, HALF, EYE, lambda x, y, z: smooth(-0.4, 1.8, patches(x, y, 90, 11)) * (1 - on_ice(x, y, z)) * 0.7, 2, 0.15, 0.4)
h.grow(land, "slope heath", heath, [1] * len(heath), 120, 1300, 2.4, 1.0, 3.2, HALF, EYE, lambda x, y, z: smooth(-0.9, 0.7, patches(x, y, 60, 12)) * (1 - smooth(0.14, 0.34, ice(x, y))) * 0.9, 1, 0.06, 0.1)
h.grow(land, "heath", heath, [1] * len(heath), 4, 160, 0.8, 0.6, 1.4, HALF, EYE, lambda x, y, z: smooth(0.0, 1.2, patches(x, y, 12, 8)) * 0.8, 0.5, 0.04, 0.1)

if h.light == "night":
    kit.sky("rosendal_park_sunset_puresky", 118, 4, 0.10, (0.8, 0.6, 0.7), 0.42)
else:
    kit.sky("scythian_tombs_puresky", 97, 17, 6.2, (1, 0.87, 0.72), 0.62)
h.shoot(EYE, PITCH, HALF)
