"""Lava coast: molten rock running over the black cliffs of Kilauea's shore into the sea, from low over the water. The cliffs
are the real ones (US Geological Survey, 1 m; heights-land.py), the lava, the sea and its foam are ours. The steam is
drawn by the site itself, for it has to rise.

    python scripts/dev/heights-land.py kalapana 19.3097 -155.07383 14 5
    python scripts/dev/heights-land.py kalapana 19.3097 -155.07383 fine HI_Hawaii_Island_Lidar_NOAA_2017_B17/5 -1800 1300 -1100 900
    for l in day night; do python scripts/dev/lava-coast-scene.py $l /tmp/$l.exr 2560 1600 80; done
"""
import importlib
import math
import os
import sys

import numpy as np
from scipy.ndimage import binary_propagation, distance_transform_edt

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
import coasts_sea as sea  # noqa: E402
from coasts_water import Water  # noqa: E402
from heights_sea import lace, lower  # noqa: E402

kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = float(os.environ.get("EYE", 34)), float(os.environ.get("PITCH", -4)), 27.0
EAST, NORTH, FACE = float(os.environ.get("EAST", 330)), float(os.environ.get("NORTH", 10)), float(os.environ.get("FACE", 58))
kit.start()
land = h.Land("kalapana", EAST, NORTH, FACE)
land.finer("kalapana", 1.0)
# under the sea the survey has nothing: a quick drop, so that the shore is where it was measured
open_ = [binary_propagation(z < -5, mask=z < 1.2) for z, _ in land.layers]  # a low spot behind the edge is no sea
land.layers = [(np.where(out, -14.0, np.maximum(z, 1.6) * 1.35).astype("f4"), at) for (z, at), out in zip(land.layers, open_)]  # and as high as where it did run in, 1 km farther on
land.foot = 0.0
inland = land.map(lambda z, step: distance_transform_edt(z > 0) * step, 3)

# ---- where the lava goes over the edge: (how far to the right for each metre ahead, how wide at the top, how it sways)
STREAMS = ((-0.235, 1.0, 1), (-0.205, 1.7, 2), (-0.075, 3.4, 3), (-0.050, 1.0, 4), (-0.022, 1.4, 5), (0.105, 2.6, 6), (0.128, 1.2, 7), (0.215, 2.2, 8))


def lava(x, y, z):
    """1 in the middle of a stream, 0 beside it. They wander, part round what stands out, and come together again."""
    out = np.zeros(np.shape(x), "f4")
    for at, wide, seed in STREAMS:
        sway = 0.8 * patches(z * 1.0, x * 0 + seed * 40, 16, seed) + 0.12 * patches(z * 1.0, x * 0 + seed * 40, 4, seed + 9)
        off = np.abs(x - at * y - sway - 0.15 * wide * patches(x, z, 6, seed + 20))
        half = wide * (0.42 + 0.10 * patches(z * 1.0, x * 0 + seed * 11, 12, seed + 30)) * (1 + 0.35 * smooth(18, 2, z))
        ropes = 0.25 + 0.75 * smooth(-0.35, 0.45, patches((x - at * y - sway) * 1.0, z * 0.07, 1.5, seed + 50))  # it falls in ropes, straight down
        out = np.maximum(out, (1 - smooth(0.35, 1.0, off / np.maximum(half, 0.2))) * ropes)
    # it comes out of tunnels near the edge, some of them well down the cliff, and the sea puts it out
    return out * smooth(13, 7, inland(x, y) + 3 * patches(x, y, 11, 41)) * smooth(-0.2, 0.8, z)


def ledges(x, y, z, p, n):
    """Old flows, one on another, each a metre or a few thick, their edges broken off."""
    wall = 1 - smooth(0.55, 0.85, n[..., 2])
    tilt = z + 0.03 * x + 2.0 * patches(x, y, 90, 25) + 0.6 * patches(x, y, 16, 26)
    out = 0
    for apart, deep, seed in ((6.5, 1.5, 27), (2.4, 0.7, 28), (0.9, 0.3, 29)):
        step = (tilt / apart) % 1
        out = out + deep * (step - smooth(0.80, 1.0, step)) * smooth(-1.0, 0.5, patches(x, y, 40, seed))
    return out * wall + 0.7 * lava(x, y, z)


p = h.true_rock("basalt", (0.016, 0.0155, 0.0165), (0.040, 0.038, 0.039), (0.060, 0.040, 0.028), (0.070, 0.066, 0.064), stains=0.3, scale=0.10)
hot = p.number("lava")
crust = p.sum("ADD", p.sum("MULTIPLY", 0.65, p.noise((0.8, 0.8, 9.0), 6, 0.62, 51, 0.2)), p.sum("MULTIPLY", 0.35, p.noise((0.3, 0.3, 2.6), 4, 0.62, 52)))
# how hot: white-yellow in the middle, orange, then a dull red under a skin that is already going black
heat = p.sum("SUBTRACT", p.sum("MULTIPLY", 1.55, hot), p.sum("MULTIPLY", 1.5, p.ramp(crust, 0.40, 0.68)))
glow = p.mix(p.ramp(heat, 0.05, 0.55), (0.32, 0.008, 0.0), (1.0, 0.085, 0.004))
glow = p.mix(p.ramp(heat, 0.55, 1.35), glow, (1.0, 0.26, 0.035))
p.set(Emission_Color=glow, Emission_Strength=p.sum("MULTIPLY", p.ramp(heat, 0.10, 0.95), 4.2 if h.light == "day" else 4.0))
wet = p.number("wet")
colour = p.mix(wet, p.colour, (0.008, 0.008, 0.009))
p.finish(colour, p.height, p.blend(wet, 0.72, 0.28))
rock = ((3.2, "marble_cliff_05", 44), (1.6, "marble_cliff_03", 19), (0.8, "marble_cliff_01", 8))
fields = lambda x, y, z, flat: [("lava", lava(x, y, z)), ("wet", 1 - smooth(1.5, 6.0, z + 1.5 * patches(x, y, 9, 8)))]  # noqa: E731
sides = dict(rock=rock, raw=0.25, face=-0.02, fill=0.01, calm=ledges, more=fields)
h.mountains(land, "cliffs", 120, 900, HALF, p, eye=EYE, rows=3200, cols=2300, **sides)
h.mountains(land, "shore", 890, 9000, HALF, p, eye=EYE, rows=900, cols=1500, **sides)

# ---- the sea
WEST, RIGHT, SOUTH, FAR, CELL = -420.0, 420.0, 30.0, 900.0, 0.6
sea.region(WEST, RIGHT, SOUTH, FAR, CELL)
X, Y = np.meshgrid(np.arange(WEST, RIGHT, CELL), np.arange(SOUTH, FAR, CELL))
Z = land.at(X, Y) + (X * X + Y * Y) / 14.9e6
rocks = np.stack([X, Y, Z], -1).reshape(-1, 3)
waves = sea.waves(((82, 0.42), (56, 0.26), (36, 0.14)), (-0.35, 0.80), wind=0.030, longest=18)
water = Water([rocks[rocks[:, 2] > -2].astype("f4")], EYE, HALF, [2.0], waves, (-190, 190, 70, 450), kit.ASSETS, down=30, foam=dict(strong=3.2, reach=7.0, fade=0.06, churn=1.8), fine=(0.12 * h.fine, 0.35 * h.fine),
              look=dict(shallow=(0.020, 0.150, 0.160), deep=(0.004, 0.050, 0.085)))
lace(water, patches, smooth)
floor = h.Paint("deep")
floor.set(Base_Color=(0.004, 0.012, 0.018, 1), Roughness=1.0)
wide = np.array([[(-900.0, -200, -22), (900, -200, -22)], [(-900, 900, -22), (900, 900, -22)]])
h.sheet("deep", wide).data.materials.append(floor.m)  # or the sky would shine through from below
lower(water, 0.0)

if h.light == "night":
    kit.sky("qwantani_dusk_2_puresky", 30, 2, 0.06, (1, 0.50, 0.30), 0.20)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -70, 30, 5.0, (1, 0.90, 0.76), 0.6)
h.shoot(EYE, PITCH, HALF, clear=True)
