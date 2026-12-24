"""Rice terraces full of sky: the bowl of Duoyishu in Yuanyang, Yunnan, seen from its rim under rain clouds in the first week of
February, when every paddy stands under water. The shape of the hills, their woods and their colours are the true ones; the
paddies follow the true contours, one step at a time.

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/rice-terraces/CREDITS.md>
    python scripts/dev/places/assets.py 2k red_laterite_soil_stones leafy_grass castle_wall_slates clay_roof_tiles
    python scripts/dev/places/assets.py 16k farm_field_puresky qwantani_dusk_1_puresky
    python scripts/dev/rice-terraces-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 26.0, -11.0, 25.0
kit.start()
land = m.Truth(23.0855, 102.7986, 35.0, ["48/Q/TL/2024/2/S2B_48QTL_20240205_0_L2A"], 12000, soft=3.0).unlit(148.1, 44.9)
blot, small, tiny = m.soft(9, 6), m.soft(5, 7), m.soft(3, 8)
STEP = 1.5  # metres from one paddy to the next


def slope_(x, y):
    """The hillside before anyone dug it: the true one, with the folds of a few strides that a satellite smooths away."""
    near = np.exp(-np.hypot(x, y) / 2600)
    return land(x, y) + near * (m.over(blot, x, y, 3000) * 1.7 + m.over(small, x, y, 1500) * 0.22) - BASE


BASE = 0.0
BASE = float(slope_(np.array([0.0]), np.array([0.0]))[0])


def plots(x, y):
    """Where low walls part one paddy of a step from the next: at every whole number."""
    return m.over(blot, x + 700, y, 4200) * 1.1 + m.over(small, x, y + 300, 2100) * 0.12 + x / 30


LEVEL = np.linspace(-1500, 1500, 60001)
COUNT = LEVEL / STEP + 0.42 * np.sin(LEVEL / STEP * math.tau / 5.3) + 0.55 * np.sin(LEVEL / STEP * math.tau / 17.0 + 1)  # no two steps are equally high


def steps(x, y):
    """How many steps up a spot lies."""
    return np.interp(slope_(x, y), LEVEL, COUNT)


def woods(x, y):
    """How surely trees stand here and no paddies, as seen from above."""
    return np.clip((land.leafy(x, y) - 0.59 - 0.03 * (np.hypot(x, y) < 700) + 0.05 * m.over(small, x, y, 90)) / 0.08, 0, 1)


def paddies(x, y):
    """The ground with its steps cut in: (height, metres from the lower wall, metres to the upper one, to a side wall)."""
    h = slope_(x, y)
    q = 0.6
    t = steps(x, y)
    lean = np.maximum(np.hypot(steps(x + q, y) - steps(x - q, y), steps(x, y + q) - steps(x, y - q)) / 2 / q, 0.02)
    f = t - np.floor(t)
    low, high = f / lean, (1 - f) / lean
    c = plots(x, y)
    turn = np.maximum(np.hypot(plots(x + q, y) - plots(x - q, y), plots(x, y + q) - plots(x, y - q)) / 2 / q, 0.004)
    part = np.abs(c - np.round(c)) / turn
    wall = np.clip(1 - high / 0.55, 0, 1)
    rim = np.clip(1.7 - np.minimum(low, part + 0.15) / 0.45, 0, 1)
    here, above = np.interp(np.floor(t), COUNT, LEVEL), np.interp(np.floor(t) + 1, COUNT, LEVEL)
    cut = here + (above - here) * wall * wall * (3 - 2 * wall) + 0.28 * rim * (1 - wall)
    return h, lean, c, turn, cut


def ground(x, y):
    h, _, _, _, cut = paddies(x, y)
    keep = np.clip((2300 - np.hypot(x, y)) / 500, 0, 1) * (1 - woods(x, y))
    return h + (cut - h) * keep


ahead, across = np.meshgrid(np.concatenate([np.geomspace(14, 700, 3300), np.geomspace(701, 1900, 800), np.geomspace(1903, 11500, 330)]), np.linspace(-1, 1, 1300), indexing="ij")
side = across * (ahead * 0.52 + 2)
h, lean, c, turn, _ = paddies(side, ahead)
z = ground(side, ahead)
turf = m.sheet("land", side, ahead, z, [("h", steps(side, ahead) + 2000), ("lean", lean), ("plots", c + 1000), ("turn", turn), ("wood", woods(side, ahead)), ("far", np.clip((np.hypot(side, ahead) - 1800) / 500, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 700) + 0.16 * m.over(small, side, ahead, 160), 0, 1))])
p = m.Paint("land")
number = p.number
f = p.sum("FRACT", number("h"))
low = p.sum("DIVIDE", f, number("lean"))
high = p.sum("DIVIDE", p.sum("SUBTRACT", 1.0, f), number("lean"))
part = p.sum("DIVIDE", p.sum("ABSOLUTE", p.sum("SUBTRACT", number("plots"), p.sum("ROUND", number("plots")))), number("turn"))
ragged = p.sum("MULTIPLY", p.sum("SUBTRACT", p.relief("leafy_grass", 3.1, 0.4), 0.5), 0.35)
shore = p.sum("ADD", p.sum("MINIMUM", p.sum("MINIMUM", low, p.sum("ADD", part, 0.15)), p.sum("ADD", high, 0.05)), ragged)
dry = p.sum("MAXIMUM", number("wood"), number("far"))
water = p.sum("MULTIPLY", p.ramp(shore, (0.68, 0.0), (0.76, 1.0)), p.sum("SUBTRACT", 1.0, p.ramp(dry, (0.35, 0.0), (0.5, 1.0))))
# each paddy is its own: most are bare water over mud, some are green or red with floating fern, some already hold seedlings
which = p.node("ShaderNodeTexWhiteNoise", p.node("ShaderNodeCombineXYZ", p.sum("FLOOR", number("h")), p.sum("ROUND", number("plots")), 0.0).outputs[0]).outputs[0]
fern = p.sum("MULTIPLY", p.ramp(which, (0.075, 1.0), (0.08, 0.0)), p.ramp(p.sum("ADD", p.sum("ADD", p.relief("leafy_grass", 7, 1.1), p.relief("leafy_grass", 2.3, 0.3)), p.number("blot")), (1.10, 0.0), (1.55, 0.9)))
green = p.mix(p.ramp(which, (0.066, 0.0), (0.07, 1.0)), (0.060, 0.080, 0.034, 1), (0.085, 0.052, 0.038, 1))
green = p.mix(1.0, green, p.ramp(p.relief("leafy_grass", 5, 0.6), (0.3, 0.55), (0.7, 1.35)), "MULTIPLY")
mud = p.mix(which, (0.020, 0.028, 0.024, 1), (0.042, 0.048, 0.038, 1))
grass = p.mix(1.0, p.tone(p.mix(0.5, p.scan("leafy_grass", "diff", 4), p.scan("leafy_grass", "diff", 13, 0.8)), 0.565, 0.75, 0.62), p.ramp(p.number("blot"), (0.3, 0.7), (0.7, 1.2)), "MULTIPLY")
bank = p.mix(p.ramp(p.relief("red_laterite_soil_stones", 2.7, 0.7), (0.50, 0.0), (0.68, 0.55)), grass, p.tone(p.scan("red_laterite_soil_stones", "diff", 2.2), 0.505, 0.7, 0.7))
true = p.mix(0.3, p.tone(p.seen(land), 0.525, 0.75, 0.95), (0.070, 0.085, 0.030, 1))
# what a satellite blurs into cloth: grass, scrub and bare earth of a few strides
rug = p.sum("ADD", p.sum("MULTIPLY", p.relief("leafy_grass", 23, 0.3), 0.5), p.sum("MULTIPLY", p.relief("leafy_grass", 71, 1.2), 0.5))
true = p.mix(p.ramp(rug, (0.40, 0.75), (0.60, 0.15)), true, (0.040, 0.056, 0.020, 1))
soil = p.mix(p.ramp(dry, (0.35, 0.0), (0.6, 1.0)), bank, true)
p.put(p.mix(water, soil, p.mix(fern, mud, green)), p.body.inputs["Base Color"])
mirror = p.sum("MULTIPLY", water, p.sum("SUBTRACT", 1.0, fern))
p.put(p.sum("SUBTRACT", 0.92, p.sum("MULTIPLY", mirror, 0.895)), p.body.inputs["Roughness"])
p.put(p.sum("ADD", 0.12, p.sum("MULTIPLY", mirror, 0.38)), p.body.inputs["Specular IOR Level"])
p.body.inputs["IOR"].default_value = 1.33
own = p.node("ShaderNodeNewGeometry").outputs["Normal"]
rough = p.node("ShaderNodeBump", 0.7)
rough.inputs["Distance"].default_value = 0.08
p.put(p.relief("leafy_grass", 4), rough.inputs["Height"])
level = p.node("ShaderNodeMix", mirror, data_type="VECTOR")
vectors = [s for s in level.inputs if s.type == "VECTOR" and s.enabled]
p.put(rough.outputs[0], vectors[0])
vectors[1].default_value = (0, 0, 1)
p.put(next(s for s in level.outputs if s.type == "VECTOR" and s.enabled), p.body.inputs["Normal"])
turf.data.materials.append(p.m)


# ---- grass on the walls between, and trees where they truly stand
def on_wall(x, y):
    h, lean, c, turn, _ = paddies(x, y)
    t = steps(x, y)
    f = t - np.floor(t)
    near = np.minimum(np.minimum(f, 1 - f) / lean, np.abs(c - np.round(c)) / turn)
    return (near < 0.48) & (woods(x, y) < 0.4)


green_ = dict(hue=0.560, sat=0.75, value=1.55, through=0.45, straw=(0.36, 0.28, 0.12))
blade, tuft = m.leaves("grass_medium_01", dry=0.05, **green_), m.leaves("grass_medium_02", dry=0.10, **green_)
flat = m.leaves("grass_medium_01", dry=0.10, cut="flat", **green_)
for near, far, apart, wide, lod in ((22, 75, 0.26, 0.15, 1), (75, 170, 0.34, 0.20, 2)):
    x, y = m.places(near, far, apart, HALF, 3)
    ok = on_wall(x, y) & (rng.uniform(size=len(x)) < 0.8)
    x, y = x[ok], y[ok]
    ok = m.seen(x, y, ground, EYE, 0.8, 0.5)
    x, y = x[ok], y[ok]
    print("walls", near, len(x), flush=True)
    a = flat if lod == 2 else blade
    kinds = [(m.plants("grass_medium_01", rf"01_(large|mid|tall)_._LOD{lod}"), a, 90 if lod == 1 else 60, 0.25, 0.8, 0.5), (m.plants("grass_medium_02", r"02_[bcd]$"), tuft, 14 if lod == 1 else 8, 0.25, 0.7, 0.5)]
    m.spread(f"walls {near}", [m.patch("walls", kinds, wide, 0.2, k) for k in range(5)], x, y, ground, rng.uniform(0.7, 1.2, len(x)), None, 0.03, 0.2, 0.05)
trees = kit.grab("island_tree_01", ["island_tree_01_LOD1"]) + kit.grab("island_tree_02", ["island_tree_02_LOD1"]) + kit.grab("tree_small_02", ["tree_small_02_LOD1"])
m.freshen(trees, 0.497, 0.85, 1.05)
for near, far, apart, tall in ((45, 1200, 5.5, 8.5), (1200, 7500, 10, 12)):
    x, y = m.places(near, far, apart, HALF, 20)
    ok = rng.uniform(size=len(x)) < woods(x, y) * 0.85 * ((y > 150) | (np.abs(x) > 60)) * (np.hypot(x, y) > 110) + 0.0006 * (y < 1200) * (y > 260) + 0.10 * (np.hypot(x, y) > 2300) * np.clip(0.4 + m.over(small, x, y, 260), 0, 1)
    x, y = x[ok], y[ok]
    ok = m.seen(x, y, ground, EYE, 10, 2)
    x, y = x[ok][:70000], y[ok][:70000]
    print("trees", near, len(x), flush=True)
    m.spread(f"trees {near}", trees, x, y, ground, np.clip(rng.lognormal(np.log(tall), 0.3, len(x)) * np.where(woods(x, y) < 0.2, 0.55, 1), 2.5, 20) / 4.6, None, 0.3, 0.0, 0.05)

house = importlib.import_module("meadows-house")
for x, y, turn, long, glow in ((-41.0, 316.0, -0.12, 9.0, 7.0), (-62.0, 326.0, -0.5, 7.0, 0.0), (163.0, 668.0, -0.3, 9.5, 9.0)):
    house.cabin(m, ground, light, x, y, turn, long, 5.4, 3.3, 1.7, stand=3.0, tint=(1.25, 1.05), glow=glow, tiles=(0.35, 0.8))

if light == "night":  # steel blue after the sun: two windows are lit
    m.photographed("qwantani_dusk_1_puresky", -14, 8, 0.25, (0.62, 0.78, 1.0), 0.6, face=0.575, shown=1.0, angle=30)
else:  # a rain cloud among breaks of light, and their silver in every step
    m.photographed("farm_field_puresky", 30, 34, 2.2, (1, 0.96, 0.88), 0.52, face=0.645, shown=1.0, angle=6)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
