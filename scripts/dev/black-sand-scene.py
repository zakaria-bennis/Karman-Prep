"""The black sand: Stokksnes in Iceland after the tide has gone out. Vestrahorn (measured land, 5 m) stands over black
sand under a skin of still water, between low dunes with yellow dune grass.

    python scripts/dev/heights-land.py vestrahorn 64.2475 -14.9661 14 6
    A=scripts/dev/places/assets.py
    python $A 8k scythian_tombs_puresky kloppenheim_02_puresky
    python $A 4k marble_cliff_03 cliff_side rock_face_03 snow_02 aerial_rocks_04 aerial_grass_rock damp_beach_sand coast_sand_02 aerial_rocks_01
    python $A 2k grass_medium_01 grass_medium_02 namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/black-sand-scene.py day /tmp/day.exr 1920 1200 64
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, grey_closing

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as coast  # noqa: E402
import coasts_sea as sea  # noqa: E402

h = importlib.import_module("heights-kit")
kit, smooth, rng = h.kit, h.smooth, h.rng


def patches(x, y, metres, seed=0):
    """As the kit's, moved so that the faint line where they begin again is never in front of the camera."""
    return h.patches(np.asarray(x) + 15.3 * metres, np.asarray(y) + 3 * metres, metres, seed)


EYE, PITCH, HALF = 1.9, 1.2, 27.0
kit.start()

land = h.Land("vestrahorn", 0, 0, 340)
land.foot = 0.0


def mended(z, step):
    """Fills the few holes the survey left in the cliffs."""
    whole = grey_closing(z, int(90 / step))
    return np.where(whole - z > 40, gaussian_filter(whole, 2) - 4, z)


land.layers = [(mended(z, at["step"]), at) for z, at in land.layers]


# ---- the mountain
def snow(x, y, z, flat):
    """What is left of the winter, high up in the gullies."""
    return np.interp(flat, [0.3, 0.55, 0.8], [-14, -5, 0.4]) + 2.2 * patches(x, y, 260, 1) + np.interp(z, [330, 560, 820], [-9, -2.5, 0.5])


def green(x, y, z, flat):
    """Moss and thin grass on the lower slopes, thinning upwards."""
    # it holds between the stones and lets go where they slide, so its edge is as broken as the ground
    k = 2048 / 260
    broken = h.map_coordinates(h.relief("aerial_rocks_04"), np.stack([-y * k % 2048, x * k % 2048]), order=1, mode="grid-wrap")
    much = smooth(0.62, 0.84, flat + 0.07 * patches(x, y, 140, 2)) * smooth(360, 40, z + 50 * patches(x, y, 260, 3))
    return smooth(0.30, 0.62, much + 0.55 * broken + 0.12 * patches(x, y, 24, 24))


paint = h.stone_paint(
    "gabbro", 60, (0.12, 0.26), (0.97, 0.98, 1.0), scans=("cliff_side", "rock_face_03"), crack=0.7,
    loose=("aerial_rocks_01", 90, (0.15, 0.36), (0.95, 0.96, 1.0)),
    green=("aerial_rocks_04", 120, (0.62, 0.85), (1.0, 0.97, 0.85)),
)  # fmt: skip


def crags(x, y, z, p, n):
    """Broken rock only where it is too steep for loose stones to lie: below, the scree runs down smooth."""
    lie = h.facing(np.stack([x, y, gaussian_filter(z, 5 / h.fine)], -1))
    wide_ = lie[..., 2]
    bare = smooth(0.84, 0.70, wide_ + 0.05 * patches(x, y, 90, 21))
    out = 0.0
    for tall, scan, repeat, face in ((24, "cliff_side", 420, 0.05), (12, "marble_cliff_03", 230, 0.02), (9, "cliff_side", 130, 0.06), (2.6, "cliff_side", 41, 0.06)):
        v = h.laid(h.relief(scan), p, n, repeat)
        out = out + tall * 1.5 * np.where(v > face, face + (v - face) * 0.12, v)
    # the runnels that stones come down by
    fall = -1.1 * smooth(0.6, 1.8, patches(x, y / 5, 21, 22)) + 0.35 * patches(x, y / 4, 8, 23)
    fall = fall * smooth(-0.6, 0.8, patches(x, y, 240, 26))  # some slopes are cut by them, others are whole
    fall = fall * smooth(0.75, 0.97, np.abs(lie[..., 1]) / np.maximum(np.hypot(lie[..., 0], lie[..., 1]), 1e-6))  # straight down only
    stones = 3.4 * h.laid(h.relief("aerial_rocks_04"), p, n, 120) + 1.6 * h.laid(h.relief("aerial_rocks_01"), p, n, 75)
    return out * bare + stones * (1 - bare) * smooth(0.99, 0.92, wide_) + fall * (1 - bare) * smooth(0.97, 0.88, wide_)


rock = ((1.2, "marble_cliff_03", 60),)
# this survey counts from the Earth's smooth shape, 65 m below the sea here; what is lower than the shore is water
def low(x, y, z):
    z = np.where(z < 65.6, -4.0, z - 66.2)
    # at the bay's right side two surveys meet and break the shore into blocks: a plain slope of grass instead
    foot = np.clip((x - 640) / 160, 0, 1) * np.maximum(y - 1490, 0) * 0.36 + 2.5
    return np.where((x > 560) & (y > 1230) & (y < 1590), foot, np.where((x > 560) & (y <= 1230), -4.0, z))


h.mountains(land, "mountain", 700, 5200, HALF, paint, rows=3000, cols=2100, rock=rock, snow=snow, green=green, raw=0.3, shape=low, fill=1.4, calm=crags)
h.mountains(land, "behind", 5150, 16000, HALF, paint, rows=1400, cols=1300, rock=rock, snow=snow, green=green, raw=0.3, shape=low, fill=1.4, calm=crags)


# ---- the beach: hardly any slope, so a finger of height decides what stays wet
def dunes(x, y):
    """The dunes at both sides, and a low one far out in front of the mountain's foot."""
    left = smooth(0.0, 9.0, -x - 0.9 - 0.21 * y + 1.3 * patches(x, y, 22, 5))
    right = smooth(0.0, 11.0, x - 1.5 - 0.25 * y + 1.6 * patches(x, y, 26, 6))
    far = smooth(260, 420, y + 70 * patches(x, y, 260, 7)) * smooth(1500, 900, y)
    humps = 0.62 + 0.30 * patches(x, y, 7.5, 8) + 0.16 * patches(x, y, 2.6, 9)
    return (left * 1.45 + right * 1.25) * np.maximum(humps, 0.05) + far * np.maximum(1.5 + 1.5 * patches(x, y, 75, 10) + 0.8 * patches(x, y, 21, 30), 0.2)


def beach(x, y):
    streak = patches(x * 0.5, y * 1.6, 16, 11) * 0.030 + patches(x, y * 1.3, 90, 12) * 0.045 + patches(x, y, 3.2, 13) * 0.004 + patches(x, y, 0.9, 27) * 0.003 + patches(x, y, 11, 28) * 0.010
    return streak - 0.036 + dunes(x, y)


detail = h.relief("damp_beach_sand", 120)
Y, U = np.meshgrid(np.geomspace(2.0, 1250, int(2600 / h.fine)), np.linspace(-1, 1, int(2000 / h.fine)), indexing="ij")
X = U * (Y * 0.60 + 1.5)
Z = beach(X, Y)
k = 2048 / 1.6
Z = Z + 0.012 * h.map_coordinates(detail, np.stack([-Y * k % 2048, X * k % 2048]), order=1, mode="grid-wrap") * smooth(40, 8, Y) * smooth(-0.01, 0.06, Z)
sand = coast.sheet("sand", X, Y, Z)
p = coast.Paint("sand")
near, wide = p.scan("damp_beach_sand", "diff", 1.6), p.scan("coast_sand_02", "diff", 15, 0.4)
c = p.mix(0.45, p.tone(near, 0.15, 0.17), p.tone(wide, 0.15, 0.14))
c = p.mix(1.0, c, (0.92, 0.97, 1.06), "MULTIPLY")
level = p.sum("ADD", p.height(), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("coast_sand_02", "disp", 6, 0.9), 0.5), 0.05))
dry = p.ramp(level, 0.02, 0.22)
c = p.mix(dry, p.mix(1.0, c, (0.45, 0.45, 0.46), "MULTIPLY"), c)
p.bump(p.sum("MULTIPLY", p.ramp(level, 0.0, 0.10, 0.22, 1.0), p.sum("ADD", p.scan("damp_beach_sand", "disp", 1.6), p.sum("MULTIPLY", p.scan("coast_sand_02", "disp", 15, 0.4), 1.0))), 0.012, 0.5)
sand.data.materials.append(p.finish(c, p.ramp(level, -0.01, 0.05, 0.30, 1.0)))
p.put(p.ramp(level, -0.01, 0.04, 0.22, 0.08), p.body.inputs["Specular IOR Level"])

# ---- dune grass on the humps, yellow at the end of the year
blades = h.grasses()
tall_ = kit.grab("grass_medium_01", [f"grass_medium_01_tall_{k}_LOD0" for k in "abc"])
young = [o.copy() for o in blades]
for o in young:
    o.data = o.data.copy()
    for k, m in enumerate(o.data.materials):
        o.data.materials[k] = m.copy()
h.recolour(blades + tall_, 0.55, 1.30, (1.12, 1.0, 0.74))
h.recolour(young, 0.75, 0.80, (1.0, 1.0, 0.72))
n = 130000
q = np.stack([rng.uniform(-1, 1, n), np.sqrt(rng.uniform(2.6**2, 75**2, n))], -1)
q[:, 0] *= q[:, 1] * 0.62 + 1.5
top = dunes(q[:, 0], q[:, 1])
tuft = smooth(0.22, 0.55, top + 0.22 * patches(q[:, 0], q[:, 1], 3.0, 14)) * smooth(-0.7, 0.3, patches(q[:, 0], q[:, 1], 5.0, 15)) * (beach(q[:, 0], q[:, 1]) > 0.16)
tuft = np.maximum(tuft, 0.035 * (top > 0.06) * smooth(0.0, 1.2, patches(q[:, 0], q[:, 1], 6, 29)))
q = q[rng.uniform(size=n) < tuft * np.clip(q[:, 1] / 22, 0.25, 1)]
size = rng.uniform(0.7, 2.1, len(q))
o = kit.scatter("dune grass", blades + tall_ + young, np.stack([q[:, 0], q[:, 1], beach(q[:, 0], q[:, 1]) - 0.03], -1), size, [1] * len(blades) + [2] * 3 + [0.8] * len(young), 0.16)

# and the far shore: rough grass on its low dunes, and stones that rolled down from the mountain
n = 60000
q = np.stack([rng.uniform(-1, 1, n), np.sqrt(rng.uniform(300**2, 1240**2, n))], -1)
q[:, 0] *= q[:, 1] * 0.6
z = beach(q[:, 0], q[:, 1])
q, z = (a[(z > 0.9) & (patches(q[:, 0], q[:, 1], 45, 31) > -0.2)] for a in (q, z))
kit.scatter("far grass", blades + young, np.stack([q[:, 0], q[:, 1], z - 0.05], -1), rng.uniform(2.0, 5.0, len(q)), [1] * (len(blades) + len(young)), 0.1)
n = 2600
q = np.stack([rng.uniform(-1, 1, n), 1250 - np.abs(rng.normal(0, 210, n))], -1)
q[:, 0] *= q[:, 1] * 0.6
z = beach(q[:, 0], q[:, 1])
q, z = (a[z > 0.1] for a in (q, z))
kit.scatter("stones", h.boulders(0.2, 0.55, (0.95, 0.97, 1.0)), np.stack([q[:, 0], q[:, 1], z - 0.3], -1), 0.8 + 1.1 * rng.pareto(2.2, len(q)).clip(0, 7), [1] * 5, 0.4)

# ---- the skin of water
r = np.radians
rows, cols = int(1500 / h.fine), int(1500 / h.fine)
ahead = EYE / np.tan(np.concatenate([np.linspace(r(36), r(3), rows * 2 // 3), np.geomspace(r(3), r(0.06), rows // 3 + 1)[1:]]))
Y = np.repeat(ahead[:, None], cols, 1)
X = np.linspace(-1.25, 1.25, cols)[None] * math.tan(r(HALF)) * Y
short = np.maximum(np.abs(np.gradient(ahead))[:, None] * 2.4, Y * 0.003)
waves = sea.waves(((9, 0.0016), (6, 0.0010)), (0.4, -0.9), wind=0.00055, longest=2.5, slow=0.35)
gust = np.clip(0.75 + 0.55 * patches(X, Y / 3, 40, 16) + 0.3 * patches(X, Y / 2, 9, 17), 0.05, 2.2)  # breaths of wind here and there
flat = lambda a: np.ascontiguousarray(a, "f8").ravel()  # noqa: E731
film = sea.surface(flat(X), flat(Y), flat(short), np.ones(X.size), flat(gust), waves, 0.0, 0.5).reshape(*X.shape, 3)
rough = np.clip(sea.unseen(short.ravel(), waves).reshape(X.shape) * np.sqrt(gust), 0.02, 0.22)
water = coast.sheet("water", film[..., 0], film[..., 1], film[..., 2], rough=rough)
water.pass_index = 1
p = coast.Paint("water")
for key, v in (("Transmission Weight", 1.0), ("IOR", 1.333)):
    p.body.inputs[key].default_value = v
water.data.materials.append(p.finish((0.93, 0.97, 1.0, 1), p.number("rough")))
water.visible_shadow = False
bpy.context.scene.view_layers[0].use_pass_object_index = True

if h.light == "night":
    coast.sky("kloppenheim_02_puresky", 150, 30, 1.5, (0.70, 0.83, 1), 0.20, 0.30, (0.75, 0.92, 1.2))
    coast.sun(118, 27, 3.2)
else:
    coast.sky("scythian_tombs_puresky", 76, 13, 4.6, (1, 0.80, 0.60), 0.85, 20.0, (0.98, 1.0, 1.05), 1.1)
    coast.sun(82, 17)
h.shoot(EYE, PITCH, HALF)
