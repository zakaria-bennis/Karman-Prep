"""The wheat hills of the Palouse, seen from Steptoe Butte, Washington, early on a summer morning: green wheat, ripe wheat and
fallow over dunes of loess. The hills are the laser survey's, the fields what an aeroplane saw of them; nothing stands near.

    python scripts/dev/places/assets.py 1k island_tree_01 island_tree_02 tree_small_02
    python scripts/dev/places/assets.py 2k leafy_grass
    python scripts/dev/places/assets.py 16k table_mountain_2_puresky industrial_sunset_puresky
    python scripts/dev/wheat-waves-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import math
import os
import sys

import bpy  # noqa: F401
import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 6.0, -4.6, 14.0  # a long lens from the top of the butte, 300 metres over the fields
kit.start()
land = m.Truth(47.0305, -117.2966, 166.0, ["11/T/MN/2024/6/S2A_11TMN_20240612_0_L2A"], 24000)
NEAR, FAR = (-1400, 1400, 1150, 4900), (-3700, 3700, 4900, 14300)
land.sharpen(["WA_6County_A24"], 11, (-3900, 3900, 900, 14400), 3.0)
land.aerial(NEAR, 1.0).aerial(FAR, 2.5)
blot, small, tiny = m.soft(9, 6), m.soft(5, 7), m.soft(3, 8)
BASE = float(land(np.array([0.0]), np.array([0.0]))[0])


def ground(x, y):
    """The true hills: the survey keeps a furrow's rough edge, a field is smoother."""
    return land(x, y) - BASE


def dark(x, y):
    """Trees round the farms and along the creeks, as an aeroplane saw them: small, dark, and rough."""
    a = np.where((y < NEAR[3])[..., None], land.from_air(x, y, 0), land.from_air(x, y, 1))
    lum = np.where(a[..., 1] < 0, 1.0, a @ np.array([0.3, 0.6, 0.1]))
    return lum


ahead, across = np.meshgrid(np.concatenate([np.geomspace(1100, 5000, 2100), np.geomspace(5003, 14300, 1500), np.geomspace(14400, 23500, 160)]), np.linspace(-1, 1, 1700), indexing="ij")
side = across * (ahead * math.tan(math.radians(HALF)) * 1.06 + 20)
turf = m.sheet("land", side, ahead, ground(side, ahead), [("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 1900) + 0.16 * m.over(small, side, ahead, 520), 0, 1))])
p = m.Paint("land")
where = p.node("ShaderNodeNewGeometry").outputs["Position"]


def photo(which):
    """What the aeroplane saw, as the colour of the ground, and 1 inside its box."""
    (a, b, c, d), file = land.grains[which]
    place = p.node("ShaderNodeMapping", where)
    place.inputs["Scale"].default_value = (1 / (b - a), -1 / (d - c), 0)
    place.inputs["Location"].default_value = (-a / (b - a), 1 + c / (d - c), 0)
    n = p.picture(file[:-4] + "-photo.jpg", place.outputs[0])
    n.extension, n.interpolation = "EXTEND", "Cubic"
    return n.outputs[0]


_, y, _ = p.node("ShaderNodeSeparateXYZ", where).outputs
air = p.mix(p.ramp(p.sum("DIVIDE", y, 10000.0), ((NEAR[3] - 60) / 1e4, 0.0), ((NEAR[3] - 10) / 1e4, 1.0)), photo(0), photo(1))
# the haze between aeroplane and field, taken off again; and a finer grain than its dots: rows, lodged stalks, tracks
air = p.tone(p.mix(1.0, p.mix(1.0, air, (0.012, 0.018, 0.022, 1), "SUBTRACT"), (1.12, 1.12, 1.12, 1), "MULTIPLY"), 0.502, 1.30, 1.0)
air = p.mix(1.0, air, p.ramp(p.sum("ADD", p.sum("MULTIPLY", p.relief("leafy_grass", 11, 0.4), 0.5), p.sum("MULTIPLY", p.relief("leafy_grass", 37, 1.1), 0.5)), (0.3, 0.84), (0.7, 1.16)), "MULTIPLY")
beyond = p.tone(p.seen(land), 0.502, 1.2, 1.0)
p.put(p.mix(p.ramp(p.sum("DIVIDE", y, 20000.0), (FAR[3] * 0.96 / 2e4, 0.0), (FAR[3] * 0.995 / 2e4, 1.0)), air, beyond), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.08
bump = p.node("ShaderNodeBump", 0.35)
bump.inputs["Distance"].default_value = 0.5
p.put(p.relief("leafy_grass", 23, 0.7), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- trees where dark crowns stand: windbreaks, creeks
trees = kit.grab("island_tree_01", ["island_tree_01_LOD1"]) + kit.grab("island_tree_02", ["island_tree_02_LOD1"]) + kit.grab("tree_small_02", ["tree_small_02_LOD1"])
m.freshen(trees, 0.50, 0.75, 0.75)
x, y = m.places(1200, 14000, 7.5, HALF, 20)
here = dark(x, y)
rough = np.std([dark(x + a, y + b) for a, b in ((0, 0), (5, 0), (-5, 0), (0, 5), (0, -5))], 0)
print("light of the land", np.percentile(here, (0.5, 1, 2, 5, 20, 50)).round(3), "rough", np.percentile(rough, (50, 90, 97, 99)).round(3), flush=True)
ok = (here < 0.215) & (rough > 0.022)
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 9, 3)
x, y = x[ok][:60000], y[ok][:60000]
print("trees", len(x), flush=True)
high = np.median([o.dimensions.z for o in trees])
m.spread("trees", trees, x, y, ground, np.clip(rng.lognormal(math.log(8), 0.3, len(x)), 3, 15) / high, None, 0.3, 0.0, 0.05)

if light == "night":  # rose after sunset, the hills soft and dim
    m.photographed("industrial_sunset_puresky", 40, 7, 0.9, (1, 0.50, 0.44), 0.55, face=0.52, shown=1.0, angle=18)
else:  # the sun low on the left: every fold has its shadow
    m.photographed("table_mountain_2_puresky", 82, 15, 7.0, (1, 0.80, 0.56), 0.55, face=0.16, shown=1.0)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
