"""Green headland: the high grassy cliffs of Point Reyes, California (US Geological Survey, 3 m, public domain), from
the path along their edge, with real waves and foam below (coasts_sea.py), scanned grass and rock (Poly Haven, CC0).
The surveys of Moher and Skye are too coarse to use: 25 m and more.

    python scripts/dev/heights-land.py pointreyes 37.9960 -122.9900 15 5
    python scripts/dev/places/assets.py 1k grass_medium_01 grass_medium_02 dandelion_01
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 aerial_grass_rock gray_rocks kloofendal_48d_partly_cloudy_puresky rosendal_park_sunset_puresky
    for l in day night; do python scripts/dev/green-headland-scene.py $l /tmp/$l.exr 1920 1200 40; done
    python scripts/dev/green-headland-mask.py /tmp/day.exr /tmp/mask.png 129.69      (the feet it prints)
    PLACE_MASK=/tmp/mask.png PLACE_DUSK=1 python scripts/dev/places/plate.py green-headland /tmp/day.exr /tmp/night.exr 3.4 -8 27 1.25 0.42
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
h = importlib.import_module("heights-kit")
import coasts_sea as sea  # noqa: E402
from coasts_water import Water  # noqa: E402

kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 3.4, -8.0, 27.0
kit.start()
land = h.Land("pointreyes", -2160, -50, 91)
# under the sea the survey has nothing: a quick drop, so that the shore is where it was measured
land.layers = [(np.where(z < 0.8, -14.0, z).astype("f4"), at) for z, at in land.layers]
land.foot = 0.0
land.foot = land.at(0.0, 0.0)
print("feet", land.foot, "m above the sea")


def rolling(x, y, z):
    return z + (1 - smooth(60, 260, y)) * (0.30 * patches(x, y, 22, 3) + 0.10 * patches(x, y, 6, 4)) * smooth(0, 12, np.hypot(x, y))


land.change = rolling


def green(x, y, z, flat):
    """Grass wherever it can hold: to the very edge, and in tongues down the cliffs."""
    hold = flat + 0.07 * patches(x, y, 70, 5) + 0.05 * patches(x, y, 18, 6)
    ours = smooth(0.42, 0.58, hold) * (1 - smooth(230, 420, y))  # the slope we stand on is all turf
    return np.maximum(ours, smooth(0.66, 0.78, hold)) * smooth(9, 26, land.above(z) + 7 * patches(x, y, 40, 7))


steep = land.map(lambda z, step: np.hypot(*np.gradient(gaussian_filter(z, 5 / step), step)), 2)


def wet(x, y, z):
    return 1 - smooth(2.5, 7.0, land.above(z) + 1.6 * patches(x, y, 12, 8))


def ledges(x, y, z, p, n):
    """The beds the cliff is built of, level or nearly, some standing out and some worn back."""
    wall = 1 - smooth(0.60, 0.82, n[..., 2])
    tilt = z + 0.16 * x + 7 * patches(x, y, 240, 25) + 1.6 * patches(x, y, 34, 26)
    out = 0
    for apart, deep, seed in ((21, 3.4, 27), (8, 1.4, 28), (3.4, 0.6, 29)):
        step = (tilt / apart) % 1
        out = out + deep * (step - smooth(0.84, 1.0, step)) * smooth(-0.8, 0.5, patches(x, y, 160, seed))
    return out * wall


paint = h.stone_paint("cliff", 21, (0.50, 0.29), (1.0, 0.87, 0.70), loose=("gray_rocks", 14, (0.35, 0.44), (1.0, 0.94, 0.86)), green=("aerial_grass_rock", 30, (0.95, 0.25), (0.72, 1.0, 0.46)), crack=0.8)
before = paint.body.inputs["Base Color"].links[0].from_socket
paint.set(Base_Color=paint.mix(paint.number("wet"), before, paint.tone(before, 0.9, 0.36)))
rock = ((7.5, "marble_cliff_05", 210), (4.4, "marble_cliff_01", 95), (2.6, "marble_cliff_05", 44), (1.5, "marble_cliff_03", 19), (0.6, "marble_cliff_05", 8))
sides = dict(rock=rock, green=green, raw=0.05, face=0.0, calm=ledges, more=lambda x, y, z, flat: [("wet", wet(x, y, z))])
h.mountains(land, "cliffs", 45, 560, HALF, paint, rows=2300, cols=1700, much=lambda x, y: smooth(135, 210, y), **sides)
h.mountains(land, "headlands", 556, 2300, HALF, paint, rows=3000, cols=1900, **sides)
h.mountains(land, "farther", 2290, 7000, HALF, paint, rows=900, cols=1500, **sides)
h.mountains(land, "far shore", 6990, 45000, HALF, paint, rows=700, cols=1500, rock=((9, "aerial_rocks_04", 700),), green=lambda x, y, z, flat: 0.9 * np.ones(z.shape), raw=0.6, more=sides["more"])

# ---- the sea: real waves, and foam made where they meet the measured rock
WEST, EAST, SOUTH, NORTH, CELL = -320.0, 560.0, 60.0, 1900.0, 0.8
sea.region(WEST, EAST, SOUTH, NORTH, CELL)
X, Y = np.meshgrid(np.arange(WEST, EAST, CELL), np.arange(SOUTH, NORTH, CELL))
Z = land.above(land.at(X, Y)) + (X * X + Y * Y) / 14.9e6
rocks = np.stack([X, Y, Z], -1).reshape(-1, 3)
waves = sea.waves(((105, 0.32), (74, 0.20), (48, 0.10)), (-0.55, 0.62), wind=0.027, longest=22)
high = EYE + land.foot
water = Water([rocks[rocks[:, 2] > -2].astype("f4")], high, HALF, [2.0], waves, (-120, 230, 160, 800), kit.ASSETS, down=36, foam=dict(strong=3.2, reach=6.0, fade=0.10, churn=1.0), fine=(0.16, 0.45),
              look=dict(shallow=(0.020, 0.105, 0.110), deep=(0.008, 0.042, 0.078)))
co = np.empty(len(water.mesh.vertices) * 3, "f4")
water.mesh.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
co[:, 2] -= (co[:, 0].astype("f8") ** 2 + co[:, 1].astype("f8") ** 2) / 14.9e6 + land.foot
water.mesh.vertices.foreach_set("co", co.ravel())
water.mesh.update()

# ---- the path's edge: deep grass, a few flowers and stones
h.ground(land, "turf", 130, HALF, "aerial_grass_rock", 11, (0.95, 0.28), (0.74, 1.0, 0.50), 0.3)
blades = h.grasses()
h.recolour(blades, 0.95, 1.5, (0.90, 1.0, 0.62))
deep = lambda x, y, z: np.clip(0.88 + 0.25 * patches(x, y, 5, 9) + 0.12 * patches(x, y, 19, 10), 0.1, 1)  # noqa: E731
h.grow(land, "grass", blades, [1] * len(blades), 2.0, 58, 0.12, 0.7, 1.6, HALF, EYE, deep, 0.4, 0.03, 0.16)
far = h.grasses()
h.recolour(far, 0.9, 1.9, (1.0, 1.0, 0.60))
h.grow(land, "grass far", far, [1] * len(far), 58, 150, 0.17, 1.0, 1.9, HALF, EYE, deep, 0.5, 0.03, 0.14)
h.grow(land, "grass farther", far, [1] * len(far), 150, 460, 0.30, 1.5, 2.6, HALF, EYE, lambda x, y, z: deep(x, y, z) * smooth(14, 34, land.above(z)) * (1 - smooth(1.15, 1.5, steep(x, y))), 0.8, 0.08, 0.14)
flowers = h.whole("dandelion_01")
h.grow(land, "flowers", flowers, [1] * len(flowers), 2.5, 45, 0.55, 0.9, 1.7, HALF, EYE, lambda x, y, z: smooth(0.2, 1.4, patches(x, y, 9, 11)) * 0.8, 0.4, 0.01, 0.1)
stones = h.boulders(0.35, 0.60, (1.0, 0.95, 0.88))
h.grow(land, "stones", stones, [1] * len(stones), 6, 120, 5.5, 0.25, 1.1, HALF, EYE, lambda x, y, z: smooth(0.6, 1.8, patches(x, y, 26, 12)) * 0.6, 1, 0.12, 0.3)

if h.light == "night":
    kit.sky("rosendal_park_sunset_puresky", -52, 2.0, 0.03, (1, 0.62, 0.46), 0.42)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -66, 38, 5.6, (1, 0.94, 0.84), 0.8)
h.shoot(EYE, PITCH, HALF)
