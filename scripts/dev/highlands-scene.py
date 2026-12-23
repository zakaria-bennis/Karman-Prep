"""The highlands: rust-red moor under Buachaille Etive Mor, Glen Coe, on a clearing morning at the end of October, the
first snow on its ledges. True land: the
mountain and its moor from Scotland's laser survey (1 m), its colours from above.

    python scripts/dev/places/assets.py 1k <the plants named in public/places/highlands/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 lichen_rock leafy_grass rock_moss_set_01 rock_moss_set_02 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 16k farm_field_puresky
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
land.sharpen([os.path.join(kit.ASSETS, "truth/scot/NN25.tif")], 0, (-1900, 1900, -400, 3900), 1.0).unlit(162.4, 45.6).drain((-1700, 1700, 20, 3600))
lump, swell, blot, small = m.soft(12, 3), m.soft(28, 4), m.soft(9, 6), m.soft(5, 7)


def brook(x, y):
    """How much of a burn runs here: 0 none, 1 the river's own bed."""
    return np.clip((np.log10(land.water(x, y)) - 3.75) / 1.6, 0, 1)


def rises(x, y):
    """Above 0 on knolls, which are dry; below 0 in hollows, which are wet. The land's own shape decides what grows."""
    return np.clip(-m.hollow(land, x, y, 7) / 0.30, -1, 1) * 0.5 + np.clip(-m.hollow(land, x, y, 28) / 1.3, -1, 1) * 0.6


def ground(x, y):
    """The measured moor. Near by, the tussocks a survey smooths away."""
    near = np.exp(-np.hypot(x, y) / 260)
    return land(x, y) - 0.9 * brook(x, y) + near * (m.over(lump, x, y, 34) * 0.16 + m.over(swell, x, y, 120) * 0.5) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 900, 560), np.linspace(902, 3100, 1850), np.geomspace(3106, 8700, 160)]), np.linspace(-1, 1, 2100), indexing="ij")
side = across * (ahead * 0.56 + 2)
z = ground(side, ahead)
lean = m.slope(land, side, ahead, 5)
wide = m.slope(land, side, ahead, 30)
# rock breaks through where the ground is steep, or where the laser found it broken
broken = np.abs(z - m.gaussian_filter(z, 5)) + np.abs(lean - wide) * 0.03
bare = np.clip((lean - 40) / 22 + (broken - 0.55) * 0.35, 0, 1) * np.clip((ahead - 700) / 400, 0, 1)
scree = np.clip((wide - 24) / 9, 0, 1) * np.clip((0.66 - land.leafy(side, ahead)) / 0.2, 0, 1) * np.clip(0.45 + 0.8 * m.over(small, side * 0.9 + ahead * 0.12, ahead * 0.10, 260), 0.05, 1.3)
# the true ribs, ledges and cracks, as far apart as the laser saw them, brought out as low sun and a sharp lens would
broken_up = np.clip(0.45 + 0.5 * m.over(blot, side + z, ahead * 0.5 + z, 420) + 0.35 * m.over(small, side + 0.5 * z, z, 170), 0, 1.5)  # slabs here, shattered there
ribs, edges = land.stands_out(side, ahead, 7), land.stands_out(side, ahead, 2.2)
z += np.clip(bare * 1.8, 0, 1) * np.clip((3050 - ahead) / 250, 0, 1) * (np.clip(ribs, -4, 4) * 0.16 + np.clip(edges, -1.5, 1.5) * 0.35 + broken_up * m.craggy(m.crags(smooth=45), side, ahead, z, ((95, 1.3), (31, 0.55))))
ledge = np.clip((44 - m.slope(land, side, ahead, 1.6)) / 12, 0, 1)
brooks, dry = brook(side, ahead), rises(side, ahead)
turf = m.sheet("land", side, ahead, z, [("scree", scree), ("ledge", ledge), ("hag", np.clip(-land.stands_out(side, ahead, 2.2) * 3.2, 0, 1) * np.clip((40 - wide) / 10, 0, 1)), ("path", np.exp(-(((side - 38 - ahead * 0.055 - 26 * np.sin(ahead / 170) - 9 * np.sin(ahead / 47)) / 1.5) ** 2)) * np.clip((ahead - 90) / 60, 0, 1) * np.clip((1500 - ahead) / 200, 0, 1)), ("line", np.clip((z - 250) / 330, 0, 1)), ("rib", np.clip(0.5 + ribs / 5 + edges / 3, 0, 1)), ("brook", brooks), ("dry", np.clip(0.5 + 0.5 * dry, 0, 1)), ("bare", bare), ("damp", np.clip(0.5 + m.hollow(land, side, ahead, 9) * 0.5, 0, 1)), ("blot", np.clip(0.5 + 0.24 * m.over(blot, side, ahead, 1300) + 0.2 * m.over(small, side, ahead, 420), 0, 1)), ("far", np.clip((ahead - 60) / 500, 0, 1))])
p = m.Paint("land")
true = p.seen(land)
fine, crack, coarse = p.relief("marble_cliff_05", 19, 2.1), p.relief("marble_cliff_05", 53, 0.4), p.relief("marble_cliff_05", 170, 1.1)
turfy, tuft = p.relief("leafy_grass", 23, 0.3), p.relief("leafy_grass", 7, 1.7)
# rock: the gray-pink rhyolite of the scan's grain, wet and dark in its cracks
stone = p.tone(p.mix(0.5, p.scan("lichen_rock", "diff", 17, 0.3), p.scan("marble_cliff_05", "diff", 90, 1.3)), 0.5, 0.55, 0.62)
stone = p.mix(0.35, stone, p.tone(true, 0.5, 0.6, 0.95))
stone = p.mix(0.9, stone, p.ramp(p.sum("ADD", p.sum("MULTIPLY", coarse, 0.4), p.sum("ADD", p.sum("MULTIPLY", crack, 0.35), p.sum("MULTIPLY", fine, 0.25))), (0.34, 0.26), (0.62, 1.08)), "MULTIPLY")
# hollows: sphagnum and black peat; flats: deer grass; knolls: heather. And the true tones, from above
moor = p.ramp(p.sum("ADD", p.number("dry"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.number("blot"), 0.5), 0.45)), (0.10, (0.036, 0.031, 0.018)), (0.26, (0.092, 0.074, 0.026)), (0.42, (0.150, 0.092, 0.034)), (0.60, (0.172, 0.108, 0.042)), (0.74, (0.082, 0.050, 0.032)), (0.95, (0.062, 0.038, 0.030)))
moor = p.mix(p.sum("MULTIPLY", p.number("far"), 0.28), moor, p.tone(true, 0.44, 1.0, 1.05))
for grain, low, high in ((tuft, 0.66, 1.2), (turfy, 0.70, 1.15)):
    moor = p.mix(1.0, moor, p.ramp(grain, (0.3, low), (0.7, high)), "MULTIPLY")
moor = p.mix(1.0, moor, p.ramp(p.number("damp"), (0.3, 1.18), (0.85, 0.45)), "MULTIPLY")
moor = p.mix(p.ramp(p.number("hag"), (0.25, 0.0), (0.6, 0.9)), moor, (0.020, 0.016, 0.013, 1))  # black peat, where the turf has broken
moor = p.mix(p.ramp(p.number("path"), (0.3, 0.0), (0.7, 0.85)), moor, (0.190, 0.165, 0.140, 1))
banks = p.mix(p.relief("marble_cliff_05", 5, 0.2), (0.050, 0.045, 0.042, 1), (0.255, 0.240, 0.225, 1))  # washed stones
moor = p.mix(p.ramp(p.sum("ADD", p.number("brook"), p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 0.35)), (0.12, 0.0), (0.30, 0.85)), moor, banks)
loose = p.mix(p.relief("marble_cliff_05", 9, 0.7), (0.060, 0.056, 0.054, 1), (0.200, 0.185, 0.175, 1))
moor = p.mix(p.ramp(p.sum("ADD", p.number("scree"), p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 1.1)), (0.45, 0.0), (0.8, 0.9)), moor, loose)
edge = p.sum("ADD", p.number("bare"), p.sum("MULTIPLY", p.ramp(p.number("bare"), (0.02, 0.0), (0.2, 1.0)), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, fine), 1.0), 0.8)))
rock = p.ramp(edge, (0.30, 0.0), (0.46, 1.0))
# grass and heather hold on to every ledge; the cracks are wet and dark, the ribs dry and pale
rock = p.sum("MULTIPLY", rock, p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", p.ramp(p.sum("ADD", p.number("ledge"), p.sum("MULTIPLY", p.sum("SUBTRACT", crack, 0.5), 0.7)), (0.35, 0.0), (0.65, 1.0)), 0.85)))
stone = p.mix(1.0, stone, p.ramp(p.number("rib"), (0.18, (0.30, 0.30, 0.32)), (0.45, (0.82, 0.81, 0.80)), (0.62, (1.12, 1.08, 1.02)), (0.9, (1.42, 1.34, 1.24))), "MULTIPLY")
# the first snow: on every true ledge and in the cracks from six hundred metres up, none where it is too steep to lie
holds = p.sum("ADD", p.sum("MULTIPLY", p.number("ledge"), 0.55), p.sum("MULTIPLY", p.sum("SUBTRACT", 0.5, p.number("rib")), 0.55))
holds = p.sum("ADD", holds, p.sum("ADD", p.sum("MULTIPLY", p.number("line"), 0.62), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, fine), 1.0), 0.42)))
snow = p.ramp(holds, (0.74, 0.0), (0.86, 0.95))
p.put(p.mix(snow, p.mix(rock, moor, stone), (0.78, 0.81, 0.86, 1)), p.body.inputs["Base Color"])
p.put(p.ramp(p.number("brook"), (0.42, 0.85), (0.50, 0.12)), p.body.inputs["Roughness"])  # where the bed is full, water
p.body.inputs["Specular IOR Level"].default_value = 0.35
bump = p.node("ShaderNodeBump", p.sum("ADD", 0.35, p.sum("MULTIPLY", rock, 0.6)))
bump.inputs["Distance"].default_value = 1.6
p.put(p.mix(rock, p.sum("MULTIPLY", p.sum("ADD", turfy, p.sum("MULTIPLY", tuft, 0.4)), 0.7), p.sum("ADD", p.sum("ADD", crack, coarse), p.sum("MULTIPLY", fine, 0.6))), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the moor at the eye's feet: heather, deer grass, moss between
HEATHER, FADED = (0.235, 0.125, 0.105), (0.30, 0.17, 0.115)  # long over, brown in the seed
CREAM = (0.52, 0.41, 0.23)
kinds = {}
for cut in (True, "flat"):  # far off, leaves need no holes cut in them
    kinds[cut] = dict(
        heather=m.leaves("wild_rooibos_bush", hue=0.52, sat=0.85, value=1.4, through=0.25, tips=(HEATHER, 0.9, 0.40), cut=cut),
        pale=m.leaves("wild_rooibos_bush", hue=0.51, sat=0.7, value=1.2, through=0.25, tips=(FADED, 0.7, 0.45), cut=cut),
        sedge=m.leaves("grass_medium_02", dry=0.86, hue=0.495, sat=0.8, value=1.35, straw=(0.42, 0.245, 0.092), tips=(CREAM, 0.6, 0.45), cut=cut),
        blade=m.leaves("grass_medium_01", dry=0.74, hue=0.498, sat=0.82, value=1.35, straw=(0.40, 0.255, 0.105), tips=(CREAM, 0.5, 0.5), cut=cut),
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
    return np.where(y < 90, near, near * 0.25 + rises(x, y) * 1.1 + m.over(blot, x + 500, y, 620) * 0.35 - 0.12)


def thins(x, y):
    """Plants grow sparser up the mountain, leave the bogs and the beds of burns open, and stop nowhere all at once."""
    wet = np.where(y < 60, 1, np.clip(1.25 + rises(x, y) * 1.3, 0.22, 1) * (brook(x, y) < 0.12))
    return rng.uniform(size=len(x)) < np.clip(1.25 - m.slope(land, x, y, 12) / 42, 0, 1) * np.clip((2000 - y) / 1500, 0, 1) * wet


m.carpet("grass", [(1.1, 8, 0.6, 4, grass(0, 1, 1)), (8, 40, 1.6, 4, grass(1, 0.8, 1)), (40, 160, 3.0, 4, grass(2, 0.45, 1.2)), (160, 600, 4.2, 4, grass(2, 0.20, 1.45)), (600, 1700, 6.0, 4, grass(2, 0.060, 1.6))], ground, EYE, HALF, thins, vary=0.45)
m.carpet("heather", [(1.3, 9, 0.7, 4, heath(0, 1, 1)), (9, 45, 1.6, 4, heath(1, 0.9, 1)), (45, 170, 2.6, 4, heath(3, 0.6, 1.15)), (170, 700, 3.6, 4, heath(3, 0.28, 1.35)), (700, 2100, 5.0, 4, heath(3, 0.075, 1.5))], ground, EYE, HALF, lambda x, y: (heathery(x, y) > 0.05) & thins(x, y), vary=0.5)
stalk = m.leaves("shrub_03", dry=0.95, straw=(0.22, 0.135, 0.066), hue=0.48, sat=0.7, value=1.0)
bracken = m.leaves("fern_02", dry=0.45, straw=(0.28, 0.17, 0.07), hue=0.488, sat=0.6, value=0.95)
m.carpet("odd plants", [(1.8, 40, 2.4, 4, lambda: [(m.plants("shrub_03", "_[abcd]_LOD1"), stalk, 2.2, 0.8, 2.0, 0.9), (m.plants("fern_02", "02_[abcd]"), bracken, 1.4, 0.7, 1.6, 0.95)])], ground, EYE, HALF, lambda x, y: m.over(small, x, y, 60) + rng.normal(0, 0.5, len(x)) > 0.2)


# ---- rocks left by the ice
rocks = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(6, 1700, 7, HALF, 5)
ok = rng.uniform(size=len(x)) < np.clip(0.02 + 0.035 * m.over(small, x, y, 330) + 0.8 * (brook(x, y) > 0.1), 0.003, 0.7)
x, y = x[ok], y[ok]
m.spread("rocks", rocks, x, y, ground, 0.35 + 2.6 * rng.uniform(size=len(x)) ** 4, None, 0.16, 0.6, 0.1)
# ---- broken stone under the cliffs, thinning down the slope
x, y = m.places(800, 3000, 4.2, HALF, 5)
tilt = m.slope(land, x, y, 14)
ok = rng.uniform(size=len(x)) < np.clip((tilt - 19) / 26, 0, 0.75) * np.clip((0.70 - land.leafy(x, y)) / 0.22, 0.03, 1) * np.clip((62 - tilt) / 12, 0, 1) * (ground(x, y) < 520)  # none on the skyline, where they would stand like teeth
fans = m.over(small, x * 0.9 + y * 0.12, y * 0.10, 260)  # it lies in fans below the gullies
ok &= rng.uniform(size=len(x)) < np.clip(0.35 + fans * 0.9, 0.03, 1)
x, y = x[ok], y[ok]
print("broken stone", len(x), flush=True)
m.spread("broken stone", rocks, x, y, ground, 0.35 + 2.6 * rng.uniform(size=len(x)) ** 5, None, 0.2, 0.7, 0.3)
for k, (x, y, size, turn) in enumerate(((-3.6, 6.6, 1.9, 0.4), (-5.6, 9.4, 2.6, 2.0), (4.7, 7.4, 1.7, 1.2), (7.9, 13.0, 3.0, 4.0), (-1.4, 12.5, 0.9, 3.0))):
    o = rocks[k * 3 % len(rocks)].copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(ground([x], [y])[0]) - size * 0.12), (size,) * 3, (0.05, 0.06, turn)
    bpy.context.scene.collection.objects.link(o)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", 106, 25, 4.6, (0.92, 0.97, 1.0), 0.09, stars=False, angle=0.5)
else:
    m.photographed("farm_field_puresky", 112, 27, 7.6, (1, 0.90, 0.75), 0.72, face=0.80)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
