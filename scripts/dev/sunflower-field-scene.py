"""Sunflowers facing the morning sun, in the true hills of the Val d'Orcia in Tuscany at the end of July. The flowers are grown in
code (meadows-sunflower.py).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/sunflower-field/CREDITS.md>
    python scripts/dev/places/assets.py 2k dry_ground_rocks red_laterite_soil_stones withered_grass
    python scripts/dev/places/assets.py 16k kloppenheim_06_puresky wasteland_clouds_puresky
    python scripts/dev/sunflower-field-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
sunflower = importlib.import_module("meadows-sunflower")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 4.2, -2.0, 25.0  # from a trailer at the edge: no head is a tenth of the picture
kit.start()
land = m.Truth(43.07, 11.66, 262.0, ["32/T/QN/2024/7/S2B_32TQN_20240728_0_L2A"], 16000).unlit(143.4, 61.9)
lump, swell, blot, small = m.soft(12, 3), m.soft(28, 4), m.soft(9, 6), m.soft(5, 7)
ROW, STEP, TURN, END = 0.74, 0.30, math.radians(-17.0), 300.0


def ground(x, y):
    """The true hills; near by, a field that sinks a little and climbs again, so that all its faces are seen."""
    r = np.hypot(x, y)
    field = -1.1 * np.exp(-(((r - 34) / 26) ** 2)) + 9.0 * np.clip((r - 45) / 270, 0, 1) ** 1.2 * np.exp(-((np.clip(r - 315, 0, None) / 420) ** 2))
    return land(x, y) * np.clip((r - 380) / 1100, 0, 1) + field + np.exp(-r / 300) * (m.over(swell, x, y, 420) * 0.35 + m.over(lump, x, y, 26) * 0.02) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])


def rows(x, y):
    return y * math.cos(TURN) + x * math.sin(TURN), x * math.cos(TURN) - y * math.sin(TURN)


def inside(x, y):
    """In metres: above 0 within the field."""
    u, v = rows(x, y)
    return np.minimum(END + 6 * m.over(small, v, v * 0, 900) - u, 400)


ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.5, 400, 460), np.geomspace(402, 15000, 900)]), np.linspace(-1, 1, 1500), indexing="ij")
side = across * (ahead * 0.52 + 2)
turf = m.sheet("land", side, ahead, ground(side, ahead), [("field", np.clip(inside(side, ahead) / 2, 0, 1)), ("near", np.clip(1.3 - ahead / 1300, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 900) + 0.16 * m.over(small, side, ahead, 210), 0, 1))])
p = m.Paint("land")
soil = p.mix(p.relief("dry_ground_rocks", 4.1, 1.0), p.tone(p.scan("red_laterite_soil_stones", "diff", 1.6), 0.505, 0.55, 0.8), p.tone(p.scan("dry_ground_rocks", "diff", 2.2, 0.8), 0.5, 0.7, 0.9))
stubble = p.mix(1.0, p.mix(0.5, p.scan("withered_grass", "diff", 6), (0.420, 0.300, 0.115, 1)), p.ramp(p.number("blot"), (0.3, 0.8), (0.7, 1.15)), "MULTIPLY")
true = p.tone(p.seen(land), 0.503, 1.2, 1.05)
p.put(p.mix(p.number("near"), true, p.mix(p.number("field"), stubble, soil)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
turf.data.materials.append(p.m)

# ---- the field, plant by plant, then in lengths of row; every face turned to where the sun comes up
colour = sunflower.colours(m)
WIDE = math.tan(math.radians(HALF)) * 1.12
FACE = math.radians(24.0)  # how far round from the camera they look
for close, near, far, along in ((0, 4, 22, 1), (1, 22, 70, 1), (2, 70, 130, 1), (2, 130, 420, 4)):
    reach = far * WIDE + 4
    step = STEP * along
    a, b = np.meshgrid(np.arange(-far * 0.4, far * 1.2, step), np.arange(-math.ceil((reach + far * 0.4) / ROW), math.ceil((reach + far * 0.4) / ROW) + 1) * ROW + 0.31, indexing="ij")
    a, b = a.ravel() + rng.normal(0, 0.05, a.size), b.ravel() + rng.normal(0, 0.05, b.size)
    x, y = b * math.cos(TURN) + a * math.sin(TURN), a * math.cos(TURN) - b * math.sin(TURN)
    ok = (y > near) & (y <= far) & (np.abs(x) < y * WIDE + 1.5) & (inside(x, y) > 0) & (rng.uniform(size=len(x)) > (0.10 if along == 1 else 0.0))
    ok &= np.hypot(x, y) > 2.1
    x, y = x[ok], y[ok]
    ok = m.seen(x, y, ground, EYE, 1.8, 0.4)
    x, y = x[ok], y[ok]
    size = np.clip(1 + 0.07 * m.over(blot, x, y, 70) + 0.05 * m.over(small, x, y, 17) + rng.normal(0, 0.075, len(x)), 0.70, 1.25)
    print("rows", near, len(x), flush=True)
    at = m.spread(f"sunflowers {near}", sunflower.plants(m, close, colour, 26 if close == 0 else 16, along, STEP), x, y, ground, size, None, 0.02, 0.0, 0.03)
    turn = np.zeros((len(x), 3), "f4")
    turn[:, :2] = rng.normal(0, 0.035, (len(x), 2))
    turn[:, 2] = -FACE + (rng.normal(0, 0.12, len(x)) if along == 1 else 0)
    at.data.attributes["turn"].data.foreach_set("vector", turn.ravel())

# ---- weeds underneath, dry grass at the field's end, the woods and lone trees of the true hills
green = dict(hue=0.503, sat=0.95, value=1.3, through=0.45, straw=(0.42, 0.31, 0.13))
blade, flat = m.leaves("grass_medium_01", dry=0.45, **green), m.leaves("grass_medium_01", dry=0.80, cut="flat", **green)
m.carpet("weeds", [(1.0, 12, 0.6, 4, lambda: [(m.plants("grass_medium_01", r"01_(large|mid|tall)_._LOD1"), blade, 14, 0.5, 1.4, 0.9), (m.plants("weed_plant_02", "_LOD1"), m.leaves("weed_plant_02", hue=0.49, value=1.2), 1.2, 0.9, 2.2, 0.9)])], ground, EYE, HALF, lambda x, y: rng.uniform(size=len(x)) < 0.5, vary=0.4)
m.carpet("field's end", [(240, 900, 5, 4, lambda: [(m.plants("grass_medium_01", r"01_(large|tall)_._LOD2"), flat, 20, 1.2, 2.4, 0.6)])], ground, EYE, HALF, lambda x, y: (inside(x, y) < 0) & (rng.uniform(size=len(x)) < np.where(inside(x, y) > -8, 0.9, 0.3)), vary=0.5)
trees = kit.grab("island_tree_01", ["island_tree_01_LOD1"]) + kit.grab("island_tree_02", ["island_tree_02_LOD1"]) + kit.grab("tree_small_02", ["tree_small_02_LOD1"])
m.freshen(trees, 0.497, 0.85, 1.0)
m.woods("woods", trees, land, ground, EYE, HALF, 700, 9000, 9, (6, 13), least=0.55, dark=0.12, most=90000)
x, y = m.places(330, 2600, 14, HALF, 10)
ok = (inside(x, y) < -6) & (rng.uniform(size=len(x)) < np.clip(0.012 + 0.03 * m.over(small, x, y, 700), 0.001, 0.1))
m.spread("lone trees", trees, x[ok], y[ok], ground, rng.uniform(4.0, 10.0, ok.sum()) / 4.6, None, 0.3, 0.0, 0.05)

if light == "night":  # the low sun behind the heads, their rims lit
    m.photographed("kloppenheim_06_puresky", 9, 7, 7.0, (1, 0.60, 0.26), 0.34, face=0.625, shown=0.75, angle=1.2)
else:
    m.photographed("wasteland_clouds_puresky", 138, 17, 5.2, (1, 0.80, 0.56), 0.42, face=0.135, shown=1.0, angle=1.0)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
