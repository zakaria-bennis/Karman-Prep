"""The highlands: heather and wet rock under Buachaille Etive Mor, Glen Coe, on a clearing morning in August. True land: the
mountain and its moor from Scotland's laser survey (1 m), its colours from above.

    python scripts/dev/places/assets.py 1k <the plants named in public/places/highlands/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 lichen_rock leafy_grass rock_moss_set_01 rock_moss_set_02 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 16k table_mountain_1_puresky
    curl -o $PLACE_ASSETS/truth/scot/NN25.tif https://srsp-open-data.s3.eu-west-2.amazonaws.com/lidar/phase-1/dtm/27700/gridded/NN25_1M_DTM_PHASE1.tif
    python scripts/dev/highlands-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 1.45, 6.4, 27.0
kit.start()
land = m.Truth(56.6555, -4.86785, 245.0, ["30/V/UH/2025/8/S2C_30VUH_20250817_0_L2A"], 9000)
land.sharpen([os.path.join(kit.ASSETS, "truth/scot/NN25.tif")], 0, (-1900, 1900, -400, 3900), 1.5).unlit(162.4, 45.6)
lump, swell, blot, small = m.soft(12, 3), m.soft(28, 4), m.soft(9, 6), m.soft(5, 7)


def uneven(x, y):
    """Nothing on a moor is spread evenly: 0 smooth lawn of deer grass, 1.4 hags and tussocks."""
    return np.clip(0.45 + 0.5 * m.over(blot, x, y, 760) + 0.3 * m.over(small, x, y, 1900), 0.02, 1.4)


def ground(x, y):
    """The measured moor, with the tussocks a survey smooths away."""
    r = np.hypot(x, y)
    near = np.exp(-r / 420)
    mid = np.clip((r - 120) / 300, 0, 1) * np.clip((2600 - r) / 900, 0, 1)
    return land(x, y) + near * (m.over(lump, x, y, 34) * 0.16 + m.over(swell, x, y, 120) * 0.5) + mid * uneven(x, y) * (m.over(small, x, y, 260) * 0.24 + m.over(lump, x, y, 120) * 0.10) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 900, 330), np.linspace(902, 3500, 1700), np.geomspace(3506, 8700, 160)]), np.linspace(-1, 1, 2100), indexing="ij")
side = across * (ahead * 0.56 + 2)
z = ground(side, ahead)
lean = m.slope(land, side, ahead, 5)
wide = m.slope(land, side, ahead, 30)
# rock breaks through where the ground is steep, or where the laser found it broken
broken = np.abs(z - m.gaussian_filter(z, 5)) + np.abs(lean - wide) * 0.03
bare = np.clip((lean - 40) / 22 + (broken - 0.55) * 0.35, 0, 1) * np.clip((ahead - 700) / 400, 0, 1)
scree = np.clip((wide - 24) / 9, 0, 1) * np.clip((0.62 - land.leafy(side, ahead)) / 0.2, 0, 1)
turf = m.sheet("land", side, ahead, z, [("scree", scree), ("bare", bare), ("damp", np.clip(0.5 + m.hollow(land, side, ahead, 9) * 0.5, 0, 1)), ("blot", np.clip(0.5 + 0.24 * m.over(blot, side, ahead, 1300) + 0.2 * m.over(small, side, ahead, 420), 0, 1)), ("far", np.clip((ahead - 60) / 500, 0, 1))])
p = m.Paint("land")
true = p.seen(land)
fine, crack, coarse = p.relief("marble_cliff_05", 19, 2.1), p.relief("marble_cliff_05", 53, 0.4), p.relief("marble_cliff_05", 170, 1.1)
turfy, tuft = p.relief("leafy_grass", 23, 0.3), p.relief("leafy_grass", 7, 1.7)
# rock: the gray-pink rhyolite of the scan's grain, wet and dark in its cracks
stone = p.tone(p.mix(0.5, p.scan("lichen_rock", "diff", 17, 0.3), p.scan("marble_cliff_05", "diff", 90, 1.3)), 0.5, 0.55, 0.62)
stone = p.mix(0.35, stone, p.tone(true, 0.5, 0.6, 0.95))
stone = p.mix(0.9, stone, p.ramp(p.sum("ADD", p.sum("MULTIPLY", coarse, 0.4), p.sum("ADD", p.sum("MULTIPLY", crack, 0.35), p.sum("MULTIPLY", fine, 0.25))), (0.34, 0.26), (0.62, 1.08)), "MULTIPLY")
moor = p.ramp(p.number("blot"), (0.22, (0.060, 0.041, 0.034)), (0.42, (0.094, 0.070, 0.031)), (0.6, (0.124, 0.098, 0.040)), (0.8, (0.084, 0.086, 0.028)))
moor = p.mix(p.sum("MULTIPLY", p.number("far"), 0.55), moor, p.tone(true, 0.495, 1.1, 1.05))
for grain, low, high in ((tuft, 0.62, 1.2), (turfy, 0.60, 1.2), (p.relief("marble_cliff_05", 210, 1.3), 0.72, 1.14)):
    moor = p.mix(1.0, moor, p.ramp(grain, (0.3, low), (0.7, high)), "MULTIPLY")
moor = p.mix(1.0, moor, p.ramp(p.number("damp"), (0.35, 1.12), (0.8, 0.55)), "MULTIPLY")
loose = p.mix(p.relief("marble_cliff_05", 9, 0.7), (0.060, 0.056, 0.054, 1), (0.200, 0.185, 0.175, 1))
moor = p.mix(p.ramp(p.sum("ADD", p.number("scree"), p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 1.1)), (0.45, 0.0), (0.8, 0.9)), moor, loose)
edge = p.sum("ADD", p.number("bare"), p.sum("MULTIPLY", p.ramp(p.number("bare"), (0.02, 0.0), (0.2, 1.0)), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, fine), 1.0), 0.8)))
rock = p.ramp(edge, (0.30, 0.0), (0.46, 1.0))
p.put(p.mix(rock, moor, stone), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.85, 0.25
bump = p.node("ShaderNodeBump", p.sum("ADD", 0.35, p.sum("MULTIPLY", rock, 0.6)))
bump.inputs["Distance"].default_value = 1.6
p.put(p.mix(rock, p.sum("MULTIPLY", p.sum("ADD", turfy, p.sum("MULTIPLY", tuft, 0.4)), 0.7), p.sum("ADD", p.sum("ADD", crack, coarse), p.sum("MULTIPLY", fine, 0.6))), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the moor at the eye's feet: heather, deer grass, moss between
HEATHER, FADED = (0.36, 0.17, 0.29), (0.34, 0.22, 0.22)
CREAM = (0.52, 0.41, 0.23)
kinds = {}
for cut in (True, "flat"):  # far off, leaves need no holes cut in them
    kinds[cut] = dict(
        heather=m.leaves("wild_rooibos_bush", hue=0.52, sat=0.85, value=1.4, through=0.25, tips=(HEATHER, 0.9, 0.40), cut=cut),
        pale=m.leaves("wild_rooibos_bush", hue=0.51, sat=0.7, value=1.2, through=0.25, tips=(FADED, 0.7, 0.45), cut=cut),
        sedge=m.leaves("grass_medium_02", dry=0.5, hue=0.502, sat=0.8, value=1.35, straw=(0.40, 0.29, 0.135), tips=(CREAM, 0.6, 0.45), cut=cut),
        blade=m.leaves("grass_medium_01", dry=0.36, hue=0.508, sat=0.82, value=1.35, straw=(0.37, 0.275, 0.13), tips=(CREAM, 0.5, 0.5), cut=cut),
    )


def heath(lod, thin, big):
    g, f, k = m.plants, min(lod, 3), kinds[True if lod < 2 else "flat"]
    bush = g("wild_rooibos_bush", rf"bush_[a-e]_LOD{f}$" if f else r"bush_[a-e]$")
    return lambda: [(bush, k["heather"], 11 * thin, 0.34 * big, 0.95 * big, 0.9), (bush, k["pale"], 7 * thin, 0.3 * big, 0.8 * big, 0.8)]


def grass(lod, thin, big):
    g, f, k = m.plants, min(lod, 2), kinds[True if lod < 2 else "flat"]
    return lambda: [
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{f}"), k["blade"], 48 * thin, 0.8 * big, 1.9 * big, 0.5),
        (g("grass_medium_01", rf"01_tall_._LOD{f}"), k["blade"], 34 * thin, 0.7 * big, 1.9 * big, 0.6),
        (g("grass_medium_02", r"02_[abcde]$"), k["sedge"], 34 * thin, 0.6 * big, 1.9 * big, 0.9),
    ]


def heathery(x, y):
    near = m.over(blot, x, y, 95) * 0.7 + m.over(small, x, y, 40) * 0.5
    return np.where(y < 160, near, near * 0.35 + m.over(blot, x + 500, y, 620) * 0.6 + m.over(small, x, y, 1500) * 0.35)


def thins(x, y):
    """Plants grow sparser up the mountain, and stop nowhere all at once."""
    return rng.uniform(size=len(x)) < np.clip(1.25 - m.slope(land, x, y, 12) / 42, 0, 1) * np.clip((2500 - y) / 1500, 0, 1) * np.where(y < 120, 1, np.clip(0.25 + 0.8 * uneven(x + 300, y), 0, 1))


m.carpet("grass", [(1.1, 8, 0.6, 4, grass(0, 1, 1)), (8, 40, 1.6, 4, grass(1, 0.8, 1)), (40, 160, 3.6, 3, grass(2, 0.45, 1.2)), (160, 700, 8, 3, grass(2, 0.13, 1.8)), (700, 2500, 14, 3, grass(2, 0.030, 2.7))], ground, EYE, HALF, thins)
m.carpet("heather", [(1.3, 9, 0.7, 4, heath(0, 1, 1)), (9, 45, 1.6, 4, heath(1, 0.9, 1)), (45, 170, 3.2, 3, heath(3, 0.55, 1.15)), (170, 800, 7, 3, heath(3, 0.14, 1.7)), (800, 2500, 13, 3, heath(3, 0.032, 2.5))], ground, EYE, HALF, lambda x, y: (heathery(x, y) > 0.05) & thins(x, y))
stalk = m.leaves("shrub_03", dry=0.95, straw=(0.22, 0.135, 0.066), hue=0.48, sat=0.7, value=1.0)
bracken = m.leaves("fern_02", dry=0.45, straw=(0.28, 0.17, 0.07), hue=0.488, sat=0.6, value=0.95)
m.carpet("odd plants", [(1.8, 40, 2.4, 4, lambda: [(m.plants("shrub_03", "_[abcd]_LOD1"), stalk, 2.2, 0.8, 2.0, 0.9), (m.plants("fern_02", "02_[abcd]"), bracken, 1.4, 0.7, 1.6, 0.95)])], ground, EYE, HALF, lambda x, y: m.over(small, x, y, 60) + rng.normal(0, 0.5, len(x)) > 0.2)


# ---- rocks left by the ice
rocks = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(6, 900, 9, HALF, 5)
ok = rng.uniform(size=len(x)) < np.clip(0.05 - 0.05 * heathery(x, y), 0.004, 0.16)
x, y = x[ok], y[ok]
m.spread("rocks", rocks, x, y, ground, 0.3 + 1.9 * rng.uniform(size=len(x)) ** 3, None, 0.16, 0.6, 0.1)
# ---- broken stone under the cliffs, thinning down the slope
x, y = m.places(800, 3000, 4.2, HALF, 5)
tilt = m.slope(land, x, y, 14)
ok = rng.uniform(size=len(x)) < np.clip((tilt - 19) / 26, 0, 0.75) * np.clip((0.70 - land.leafy(x, y)) / 0.22, 0.03, 1) * np.clip((62 - tilt) / 12, 0, 1)
x, y = x[ok], y[ok]
print("broken stone", len(x), flush=True)
m.spread("broken stone", rocks, x, y, ground, 0.35 + 2.6 * rng.uniform(size=len(x)) ** 5, None, 0.2, 0.7, 0.3)
for k, (x, y, size, turn) in enumerate(((-3.6, 6.6, 1.9, 0.4), (-5.6, 9.4, 2.6, 2.0), (4.7, 7.4, 1.7, 1.2), (7.9, 13.0, 3.0, 4.0), (-1.4, 12.5, 0.9, 3.0))):
    o = rocks[k * 3 % len(rocks)].copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(ground([x], [y])[0]) - size * 0.12), (size,) * 3, (0.05, 0.06, turn)
    bpy.context.scene.collection.objects.link(o)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", 104, 30, 3.2, (0.98, 0.99, 1.0), 0.15, stars=False, angle=0.5)
else:
    m.photographed("table_mountain_1_puresky", 112, 24, 5.4, (1, 0.87, 0.70), 1.0, clouds=-68)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
