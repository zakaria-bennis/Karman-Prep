"""Green headland: the high grassy cliffs of Point Reyes, California (US Geological Survey, 3 m, public domain), from
the path along their edge, with real waves and foam below (coasts_sea.py), scanned grass and rock (Poly Haven, CC0).
The surveys of Moher and Skye are too coarse to use: 25 m and more.

    python scripts/dev/heights-land.py pointreyes 37.9960 -122.9900 15 5
    python scripts/dev/heights-land.py pointreyes 37.9960 -122.9900 photo 1.5 -2400 1800 -1700 1500
    python scripts/dev/places/assets.py 1k grass_medium_01 grass_medium_02 dandelion_01 wild_rooibos_bush
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 aerial_grass_rock gray_rocks kloofendal_48d_partly_cloudy_puresky rosendal_park_sunset_puresky
    for l in day night; do python scripts/dev/green-headland-scene.py $l /tmp/$l.exr 2560 1600 128; done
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
seen = land.aerial("pointreyes")


def rolling(x, y, z):
    z = np.where(np.hypot(x - 176, y - 378) < 17, -land.foot - 14, z)  # a rock too small for the survey: it came out as a crown
    return z + (1 - smooth(60, 260, y)) * (0.30 * patches(x, y, 22, 3) + 0.10 * patches(x, y, 6, 4)) * smooth(0, 12, np.hypot(x, y))


land.change = rolling


def green(x, y, z, flat):
    """Grass wherever it can hold: to the very edge, and in tongues down the cliffs."""
    hold = flat + 0.06 + 0.8 * np.clip(seen(x, y)[..., 3] - 0.02, -0.08, 0.10) + 0.07 * patches(x, y, 70, 5) + 0.05 * patches(x, y, 18, 6)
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


p = h.true_rock("cliff", (0.130, 0.108, 0.086), (0.255, 0.215, 0.170), (0.285, 0.185, 0.108), (0.34, 0.298, 0.243), stains=0.8, scale=0.22)
turf = p.tone(p.mix(0.5, p.scan("aerial_grass_rock", "diff", 22, 0.3), p.scan("aerial_grass_rock", "diff", 85, 1.3)), 1.05, 0.25, (0.70, 1.0, 0.44))
turf = p.mix(p.ramp(p.noise(38, 7, 0.65, 40), 0.42, 0.66, 0.0, 0.55), turf, p.tone(turf, 0.7, 1.25, (1.0, 0.90, 0.66)))
photo, there = p.above(land)
turf = p.mix(p.sum("MULTIPLY", 0.40, there), turf, p.tone(photo, 1.5, 0.58, (0.66, 1.0, 0.44)))
# where the cliff eases there is bare crumbling earth, in the colours it has from the air
worn = p.mix(1.0, p.tone(photo, 1.05, 0.58), p.ramp(p.noise(1.8, 8, 0.72, 42), 0.28, 0.70, 0.60, 1.25), "MULTIPLY")
earth = p.mix(p.sum("MULTIPLY", there, p.ramp(p.number("steep"), 0.42, 0.24)), p.colour, worn)
held = p.ramp(p.sum("ADD", p.number("green"), p.sum("MULTIPLY", 1.0, p.sum("SUBTRACT", p.noise(3.4, 5, 0.68, 41), 0.5))), 0.36, 0.56)
c = p.mix(held, earth, turf)
c = p.mix(p.number("wet"), c, p.tone(p.colour, 0.9, 0.34))
p.finish(c, p.height)
paint = p
rock = ((6.0, "marble_cliff_03", 170), (3.4, "marble_cliff_05", 74), (1.8, "marble_cliff_03", 30), (0.8, "marble_cliff_01", 12))
sides = dict(rock=rock, green=green, raw=0.05, face=-0.05, fill=0.01, calm=ledges, more=lambda x, y, z, flat: [("wet", wet(x, y, z))])
h.mountains(land, "cliffs", 45, 560, HALF, paint, eye=EYE, rows=2300, cols=1700, much=lambda x, y: smooth(135, 210, y), **sides)
h.mountains(land, "headlands", 556, 2300, HALF, paint, eye=EYE, rows=3000, cols=1900, **sides)
h.mountains(land, "farther", 2290, 7000, HALF, paint, eye=EYE, rows=900, cols=1500, **sides)
h.mountains(land, "far shore", 6990, 45000, HALF, paint, eye=EYE, rows=700, cols=1500, rock=((9, "aerial_rocks_04", 700),), green=lambda x, y, z, flat: 0.9 * np.ones(z.shape), raw=0.6, more=sides["more"])

# ---- the sea: real waves, and foam made where they meet the measured rock
WEST, EAST, SOUTH, NORTH, CELL = -320.0, 560.0, 60.0, 1900.0, 0.8
sea.region(WEST, EAST, SOUTH, NORTH, CELL)
X, Y = np.meshgrid(np.arange(WEST, EAST, CELL), np.arange(SOUTH, NORTH, CELL))
Z = land.above(land.at(X, Y)) + (X * X + Y * Y) / 14.9e6
rocks = np.stack([X, Y, Z], -1).reshape(-1, 3)
waves = sea.waves(((105, 0.32), (74, 0.20), (48, 0.10)), (-0.55, 0.62), wind=0.027, longest=22)
high = EYE + land.foot
water = Water([rocks[rocks[:, 2] > -2].astype("f4")], high, HALF, [2.0], waves, (-120, 230, 160, 800), kit.ASSETS, down=36, foam=dict(strong=3.2, reach=6.5, fade=0.07, churn=1.7), fine=(0.16 * h.fine, 0.45 * h.fine),
              look=dict(shallow=(0.018, 0.215, 0.200), deep=(0.005, 0.082, 0.124)))


def lace(water):
    """From this high foam is lace: whole only where a wave has just broken, then torn into holes, then threads."""
    f = np.load(water.file(2.0))
    state = (f["much"].astype("f4"), f["one"].astype("f4"), f["two"].astype("f4"), float(f["age"]))
    for image, px, py, shape in water.pictures:
        net = 0
        for size, share in ((46.0, 0.62), (17.0, 0.38)):
            thin, much = sea.cover(state, water.web, px, py, size, soft=0.6)
            net = net + share * np.clip((thin / np.maximum(np.clip(much * 0.6, 1e-3, 1) ** 1.25, 1e-4) - 0.25) / 0.95, 0, 1)
        fresh = np.clip(much * 0.85, 0, 1)
        torn = smooth(0.0, 0.42, net - 0.62 * (1 - fresh) ** 0.8 + 0.10 * patches(px, py, 26, 31))
        white = (torn * (0.30 + 0.50 * fresh) * smooth(0.02, 0.22, much)).reshape(shape)
        white[[0, -1]] = 0
        white[:, [0, -1]] = 0
        image.pixels.foreach_set(np.dstack([white] * 3 + [np.ones_like(white)]).astype("f4").ravel())
        image.update()


lace(water)
co = np.empty(len(water.mesh.vertices) * 3, "f4")
water.mesh.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
co[:, 2] -= (co[:, 0].astype("f8") ** 2 + co[:, 1].astype("f8") ** 2) / 14.9e6 + land.foot
water.mesh.vertices.foreach_set("co", co.ravel())
water.mesh.update()

# ---- the path's edge: deep grass, a few flowers and stones
h.ground(land, "turf", 130, HALF, "aerial_grass_rock", 11, (0.95, 0.28), (0.74, 1.0, 0.50), 0.3)
blades = h.grasses()
h.recolour(blades, 1.15, 1.45, (0.76, 1.0, 0.46))
deep = lambda x, y, z: np.clip(0.88 + 0.25 * patches(x, y, 5, 9) + 0.12 * patches(x, y, 19, 10), 0.1, 1)  # noqa: E731
h.grow(land, "grass", blades, [1] * len(blades), 2.0, 50, 0.12, 0.7, 1.6, HALF, EYE, deep, 0.4, 0.03, 0.16)
far = h.grasses()
h.recolour(far, 1.1, 1.7, (0.80, 1.0, 0.44))
h.grow(land, "grass far", far, [1] * len(far), 36, 170, 0.17, 1.1, 2.2, HALF, EYE, lambda x, y, z: np.clip(0.62 + 0.38 * patches(x, y, 5, 17) + 0.2 * patches(x, y, 21, 10), 0.04, 1), 0.5, 0.03, 0.14)
h.grow(land, "grass farther", far, [1] * len(far), 170, 460, 0.32, 1.9, 3.2, HALF, EYE, lambda x, y, z: deep(x, y, z) * smooth(14, 34, land.above(z)) * (1 - smooth(1.15, 1.5, steep(x, y))), 0.8, 0.08, 0.14)
# knee-high straw tussocks and low scrub, thinning to bare turf: what makes a cliff's edge ragged from afar
straw = [o for o in h.whole("grass_medium_01") if "tall" in o.name] + [o for o in h.whole("grass_medium_02") if o.name.split(".")[0][-1] in "de"]
h.recolour(straw, 0.95, 2.0, (0.92, 1.0, 0.50))
rough = lambda x, y, z: np.clip(0.34 + 0.40 * patches(x, y, 8, 14) + 0.20 * patches(x, y, 31, 15), 0, 0.95)  # noqa: E731
h.grow(land, "tussocks", straw, [1, 1, 1, 2, 2], 14, 200, 0.50, 1.8, 3.6, HALF, EYE, rough, 0.9, 0.06, 0.2)
h.grow(land, "tall tussocks", straw, [1, 1, 1, 2, 2], 42, 130, 0.62, 2.8, 4.4, HALF, EYE, lambda x, y, z: rough(x, y, z) * 0.75, 1.2, 0.08, 0.22)
scrub = h.whole("wild_rooibos_bush")
h.recolour(scrub, 0.8, 0.85, (0.80, 1.0, 0.66))
h.grow(land, "scrub", scrub, [1] * len(scrub), 24, 420, 1.3, 0.8, 2.2, HALF, EYE, lambda x, y, z: smooth(0.5, 1.7, patches(x, y, 17, 16)) * 0.8 * smooth(14, 34, land.above(z)), 0.9, 0.08, 0.12)
flowers = h.whole("dandelion_01")
h.grow(land, "flowers", flowers, [1] * len(flowers), 2.5, 45, 0.55, 0.9, 1.7, HALF, EYE, lambda x, y, z: smooth(0.2, 1.4, patches(x, y, 9, 11)) * 0.8, 0.4, 0.01, 0.1)
# sea pinks and bluebells in drifts along the edge
for name, plant, apart, seed, low, high in (("bluebells", "periwinkle_plant", 0.36, 61, 0.6, 1.2), ("poppies", "flower_ursinia", 0.55, 62, 1.0, 1.9)):
    kinds = h.whole(plant)
    h.recolour(kinds, 0.95, 1.05, (0.92, 0.92, 1.0) if name == "bluebells" else (1, 1, 1))
    where = lambda x, y, z, seed=seed: smooth(0.25, 1.3, patches(x, y, 11, seed) + 0.5 * patches(x, y, 34, seed + 5)) * 0.9  # noqa: E731
    h.grow(land, name, kinds, [1] * len(kinds), 2.5, 60, apart, low, high, HALF, EYE, where, 0.4, 0.02, 0.1)
    h.grow(land, name + " far", kinds, [1] * len(kinds), 60, 190, apart * 2.2, 1.7 * low, 1.7 * high, HALF, EYE, where, 0.4, 0.03, 0.1)
stones = h.boulders(0.35, 0.36, (1.0, 0.95, 0.86))
h.grow(land, "stones", stones, [1] * len(stones), 6, 210, 3.0, 0.3, 1.3, HALF, EYE, lambda x, y, z: smooth(-0.1, 1.6, patches(x, y, 24, 12)) * 0.6, 1, 0.24, 0.4)

if h.light == "night":
    kit.sky("rosendal_park_sunset_puresky", -52, 2.0, 0.03, (1, 0.62, 0.46), 0.42)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -66, 36, 5.6, (1, 0.94, 0.84), 0.55)
h.shoot(EYE, PITCH, HALF, clear=True)
