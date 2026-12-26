"""The highlands: heather in full flower under Buachaille Etive Mor, Glen Coe, on an August morning, the sun breaking
through between the shadows of clouds. True land: the mountain and its moor from Scotland's laser survey (1 m), its colours from above.

    python scripts/dev/places/assets.py 1k <the plants named in public/places/highlands/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 lichen_rock leafy_grass aerial_rocks_01 aerial_rocks_02 aerial_rocks_04 red_laterite_soil_stones rock_moss_set_01 rock_moss_set_02 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 16k kloofendal_48d_partly_cloudy_puresky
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
land.sharpen([os.path.join(kit.ASSETS, "truth/scot/NN25.tif")], 0, (-1900, 1900, -400, 3900), 1.0).facing().unlit(162.4, 45.6).drain((-1700, 1700, 20, 3600))
lump, swell, blot, small = m.soft(12, 3), m.soft(28, 4), m.soft(9, 6), m.soft(5, 7)


def brook(x, y):
    """How much of a burn runs here: 0 none, 1 the river's own bed."""
    return np.clip((np.log10(land.water(x, y)) - 3.75) / 1.6, 0, 1)


POOLS = [(-7.0, 41.0, 6.5, 5.0), (12.0, 66.0, 9.0, 7.0), (-24.0, 92.0, 12.0, 9.0), (30.0, 150.0, 16.0, 14.0), (-60.0, 205.0, 24.0, 20.0)]  # x, y, half as wide, half as deep
LEVELS = [None] * len(POOLS)


def pool(x, y, k):
    """Above 0 inside a peat pool; its shore is ragged."""
    cx, cy, wide, deep = POOLS[k]
    return 1 - np.hypot((x - cx) / wide, (y - cy) / deep) + 0.22 * m.over(small, x, y, 11) + 0.10 * m.over(small, x, y, 3.1)


def path(x, y):
    """How surely feet have worn the ground here: one path, past the camera and on toward the mountain."""
    return np.exp(-(((x - 3.4 - y * 0.075 - 5.5 * np.sin(y / 34) - 17 * np.clip(y / 400, 0, 1) * np.sin(y / 150)) / (0.55 + 0.35 * np.clip(y / 60, 0, 1.6))) ** 2)) * np.clip((1500 - y) / 300, 0, 1)


def rises(x, y):
    """Above 0 on knolls, which are dry; below 0 in hollows, which are wet. The land's own shape decides what grows."""
    return np.clip(-m.hollow(land, x, y, 7) / 0.30, -1, 1) * 0.5 + np.clip(-m.hollow(land, x, y, 28) / 1.3, -1, 1) * 0.6


def ground(x, y):
    """The measured moor. Near by, the tussocks a survey smooths away."""
    near = np.exp(-np.hypot(x, y) / 260)
    z = land(x, y) - 0.9 * brook(x, y) + near * (m.over(lump, x, y, 34) * 0.16 + m.over(swell, x, y, 120) * 0.5) - 0.09 * path(x, y) - BASE
    for k, level in enumerate(LEVELS):
        if level is not None:  # peat cuts off sharply at the water
            z = z + (level - z) * np.clip(pool(x, y, k) * 7, 0, 1)
    return z


def heathery(x, y):
    near = m.over(blot, x, y, 95) * 0.7 + m.over(small, x, y, 40) * 0.5
    return np.where(y < 90, near, near * 0.25 + rises(x, y) * 1.1 + m.over(blot, x + 500, y, 620) * 0.35 - 0.12)


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
LEVELS[:] = [float(ground(np.array([q[0]]), np.array([q[1] - q[3]]))[0]) - 0.30 for q in POOLS]
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 900, 620), np.linspace(902, 3100, 1500), np.geomspace(3103, 8700, 240)]), np.linspace(-1, 1, 1600), indexing="ij")
side = across * (ahead * 0.56 + 2)
z = ground(side, ahead)
lean = m.slope(land, side, ahead, 5)
wide = m.slope(land, side, ahead, 30)
# rock breaks through where the ground is steep, or where the laser found it broken
broken = np.abs(z - m.gaussian_filter(z, 5)) + np.abs(lean - wide) * 0.03
bare = np.clip((lean - 40) / 22 + (broken - 0.55) * 0.35, 0, 1) * np.clip((ahead - 700) / 400, 0, 1)
scree = np.clip((wide - 24) / 9, 0, 1) * np.clip((0.52 - land.leafy(side, ahead)) / 0.2, 0, 1) * np.clip(0.45 + 0.8 * m.over(small, side * 0.9 + ahead * 0.12, ahead * 0.10, 260), 0.05, 1.3)
# the true ribs, ledges and cracks, as far apart as the laser saw them, brought out as low sun and a sharp lens would
broken_up = np.clip(0.45 + 0.5 * m.over(blot, side + z, ahead * 0.5 + z, 420) + 0.35 * m.over(small, side + 0.5 * z, z, 170), 0, 1.5)  # slabs here, shattered there
ribs, edges = land.stands_out(side, ahead, 7), land.stands_out(side, ahead, 2.2)
z += np.clip(bare * 1.8, 0, 1) * np.clip((3050 - ahead) / 250, 0, 1) * (np.clip(ribs, -4, 4) * 0.16 + np.clip(edges, -1.5, 1.5) * 0.35 + broken_up * m.craggy(m.crags(smooth=45), side, ahead, z, ((95, 1.2),)))
brooks, dry = brook(side, ahead), rises(side, ahead)
turf = m.sheet("land", side, ahead, z, [("scree", scree), ("hag", np.clip(-land.stands_out(side, ahead, 2.2) * 3.2, 0, 1) * np.clip((40 - wide) / 10, 0, 1)), ("path", path(side, ahead)), ("pool", np.max([pool(side, ahead, k) for k in range(len(POOLS))], 0).clip(0, 1) * (ahead < 260)), ("bloom", np.clip(0.5 + 0.5 * heathery(side, ahead) - 0.5 * np.clip((z - 120) / 330, 0, 1), 0, 1)), ("rib", np.clip(0.5 + ribs / 5 + edges / 3, 0, 1)), ("brook", brooks), ("dry", np.clip(0.5 + 0.5 * dry, 0, 1)), ("bare", bare), ("damp", np.clip(0.5 + m.hollow(land, side, ahead, 9) * 0.5, 0, 1)), ("blot", np.clip(0.5 + 0.24 * m.over(blot, side, ahead, 1300) + 0.2 * m.over(small, side, ahead, 420), 0, 1)), ("far", np.clip((ahead - 60) / 500, 0, 1))])
p = m.Paint("land")
faces, up = p.facing(land)
true = p.seen(land)
fine, crack, coarse = p.relief("marble_cliff_05", 19, 2.1), p.relief("marble_cliff_05", 53, 0.4), p.relief("marble_cliff_05", 170, 1.1)
turfy, tuft = p.relief("leafy_grass", 23, 0.3), p.relief("leafy_grass", 7, 1.7)
# rock: the gray-pink rhyolite of the scan's grain, wet and dark in its cracks
stone = p.tone(p.mix(0.5, p.scan("lichen_rock", "diff", 17, 0.3), p.scan("marble_cliff_05", "diff", 90, 1.3)), 0.5, 0.55, 0.62)
stone = p.mix(0.35, stone, p.tone(true, 0.5, 0.6, 0.95))
stone = p.mix(0.9, stone, p.ramp(p.sum("ADD", p.sum("MULTIPLY", coarse, 0.4), p.sum("ADD", p.sum("MULTIPLY", crack, 0.35), p.sum("MULTIPLY", fine, 0.25))), (0.34, 0.26), (0.62, 1.08)), "MULTIPLY")
# hollows: sphagnum and black peat; flats: deer grass, still green; knolls: heather. And the true tones, from above
moor = p.ramp(p.sum("ADD", p.number("dry"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.number("blot"), 0.5), 0.45)), (0.10, (0.040, 0.042, 0.014)), (0.26, (0.080, 0.092, 0.024)), (0.42, (0.118, 0.122, 0.034)), (0.60, (0.128, 0.120, 0.042)), (0.74, (0.080, 0.066, 0.034)), (0.95, (0.066, 0.046, 0.034)))
moor = p.mix(p.sum("MULTIPLY", p.number("far"), 0.55), moor, p.tone(true, 0.44, 1.0, 1.05))
for grain, low, high in ((tuft, 0.66, 1.2), (turfy, 0.70, 1.15)):
    moor = p.mix(1.0, moor, p.ramp(grain, (0.3, low), (0.7, high)), "MULTIPLY")
moor = p.mix(1.0, moor, p.ramp(p.number("damp"), (0.3, 1.18), (0.85, 0.45)), "MULTIPLY")
moor = p.mix(p.ramp(p.number("hag"), (0.25, 0.0), (0.6, 0.9)), moor, (0.020, 0.016, 0.013, 1))  # black peat, where the turf has broken
trodden = p.mix(p.relief("red_laterite_soil_stones", 1.7, 0.6), (0.040, 0.032, 0.025, 1), (0.215, 0.190, 0.165, 1))
moor = p.mix(p.ramp(p.number("path"), (0.35, 0.0), (0.75, 0.95)), moor, trodden)
# farther than single plants can be told apart: a slope of turf and boulders as one was photographed, green, and purple where the heather grows
rubble, turf_there, turfy_there = p.turfed("aerial_rocks_01", 80, 0.7, 0.45, 0.85, 0.62)
heath_rock, heath_turf, heath_turfy = p.turfed("aerial_rocks_04", 80, 2.1, 0.425, 0.80, 0.85)
slope_ground = p.mix(p.ramp(p.number("blot"), (0.42, 0.0), (0.58, 1.0)), p.mix(turfy_there, rubble, turf_there), p.mix(heath_turfy, heath_rock, heath_turf))
moor = p.mix(p.sum("MULTIPLY", p.ramp(p.number("far"), (0.55, 0.0), (1.0, 1.0)), 0.45), moor, slope_ground)
flowers = p.sum("MULTIPLY", p.ramp(p.sum("ADD", p.number("bloom"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", fine, turfy), 1.0), 0.45)), (0.50, 0.0), (0.68, 1.0)), p.ramp(p.number("far"), (0.02, 0.25), (0.4, 0.38)))
moor = p.mix(flowers, moor, p.mix(1.0, p.ramp(turfy, (0.25, 0.45), (0.75, 1.35)), (0.128, 0.064, 0.098, 1), "MULTIPLY"))
banks = p.mix(p.relief("marble_cliff_05", 5, 0.2), (0.050, 0.045, 0.042, 1), (0.255, 0.240, 0.225, 1))  # washed stones
moor = p.mix(p.ramp(p.sum("ADD", p.number("brook"), p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 0.35)), (0.12, 0.0), (0.30, 0.85)), moor, banks)
loose = p.mix(p.relief("marble_cliff_05", 9, 0.7), (0.060, 0.056, 0.054, 1), (0.200, 0.185, 0.175, 1))
moor = p.mix(p.ramp(p.sum("ADD", p.number("scree"), p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 1.1)), (0.45, 0.0), (0.8, 0.9)), moor, loose)
edge = p.sum("ADD", p.number("bare"), p.sum("MULTIPLY", p.ramp(p.number("bare"), (0.02, 0.0), (0.2, 1.0)), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, fine), 1.0), 0.8)))
rock = p.ramp(edge, (0.30, 0.0), (0.46, 1.0))
# grass and heather hold on to every ledge; the cracks are wet and dark, the ribs dry and pale
rock = p.sum("MULTIPLY", rock, p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", p.ramp(p.sum("ADD", p.ramp(up, (0.60, 0.0), (0.82, 1.0)), p.sum("MULTIPLY", p.sum("SUBTRACT", crack, 0.5), 0.7)), (0.35, 0.0), (0.65, 1.0)), 0.45)))
# the faces: slabs, cracks and turfed ledges as they were scanned on another mountain, fifty and eighty metres at a time
slab, slab_turf, slab_turfy = p.turfed("aerial_rocks_02", 50, 0.25, 0.425, 0.85, 0.80)
crag, crag_turf, crag_turfy = p.turfed("aerial_rocks_04", 80, 1.1, 0.425, 0.85, 0.85)
which = p.ramp(p.number("blot"), (0.44, 0.0), (0.56, 1.0))
face, face_turf, turfs = p.mix(which, slab, crag), p.mix(which, slab_turf, crag_turf), p.mix(which, slab_turfy, crag_turfy)
hangs = p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", p.ramp(p.number("bare"), (0.45, 0.0), (0.95, 1.0)), 0.85))  # the steeper, the less turf holds
face = p.mix(p.sum("MULTIPLY", turfs, hangs), p.mix(turfs, face, p.tone(stone, 0.5, 0.8, 0.75)), face_turf)
stone = p.mix(0.80, stone, face)
stone = p.mix(1.0, stone, p.ramp(p.number("rib"), (0.15, (0.42, 0.42, 0.44)), (0.42, (0.92, 0.91, 0.90)), (0.62, (1.08, 1.05, 1.02)), (0.9, (1.25, 1.20, 1.14))), "MULTIPLY")
p.put(p.mix(p.ramp(p.number("pool"), (0.05, 0.0), (0.12, 1.0)), p.mix(rock, moor, stone), (0.010, 0.007, 0.004, 1)), p.body.inputs["Base Color"])
wet = p.sum("MAXIMUM", p.ramp(p.number("brook"), (0.42, 0.0), (0.50, 1.0)), p.ramp(p.number("pool"), (0.06, 0.0), (0.12, 1.0)))  # water; all else is dull
p.put(p.sum("SUBTRACT", 0.92, p.sum("MULTIPLY", wet, 0.88)), p.body.inputs["Roughness"])
p.put(p.sum("ADD", 0.06, p.sum("MULTIPLY", wet, 0.44)), p.body.inputs["Specular IOR Level"])
bump = p.node("ShaderNodeBump", p.sum("MULTIPLY", p.sum("ADD", 0.35, p.sum("MULTIPLY", rock, 0.6)), p.sum("SUBTRACT", 1.0, wet)))
bump.inputs["Distance"].default_value = 2.4
p.put(p.mix(rock, p.sum("MULTIPLY", p.sum("ADD", turfy, p.sum("MULTIPLY", tuft, 0.4)), 0.7), p.sum("ADD", p.sum("MULTIPLY", p.mix(which, p.relief("aerial_rocks_02", 50, 0.25), p.relief("aerial_rocks_04", 80, 1.1)), 1.5), p.sum("ADD", p.sum("MULTIPLY", crack, 0.35), p.sum("MULTIPLY", fine, 0.35)))), bump.inputs["Height"])
p.put(faces, bump.inputs["Normal"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the moor at the eye's feet: heather, deer grass, moss between
HEATHER, FADED = (0.40, 0.165, 0.32), (0.38, 0.20, 0.28)  # ling in full flower, and paler where it opens late
CREAM = (0.50, 0.46, 0.24)
kinds = {}
for cut in (True, "flat"):  # far off, leaves need no holes cut in them
    kinds[cut] = dict(
        heather=m.leaves("wild_rooibos_bush", hue=0.52, sat=0.85, value=1.2, through=0.25, tips=(HEATHER, 0.95, 0.42), cut=cut),
        pale=m.leaves("wild_rooibos_bush", hue=0.51, sat=0.7, value=1.2, through=0.25, tips=(FADED, 0.8, 0.48), cut=cut),
        sedge=m.leaves("grass_medium_02", dry=0.38, hue=0.500, sat=0.95, value=1.25, straw=(0.36, 0.29, 0.11), tips=(CREAM, 0.6, 0.45), cut=cut),
        blade=m.leaves("grass_medium_01", dry=0.28, hue=0.500, sat=0.95, value=1.25, straw=(0.36, 0.30, 0.12), tips=(CREAM, 0.5, 0.5), cut=cut),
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


def thins(x, y):
    """Plants grow sparser up the mountain, leave the bogs and the beds of burns open, and stop nowhere all at once."""
    wet = np.where(y < 60, 1, np.clip(1.25 + rises(x, y) * 1.3, 0.22, 1) * (brook(x, y) < 0.12)) * (path(x, y) < 0.45)
    for k in range(len(POOLS)):
        wet = wet * (pool(x, y, k) < 0.0)
    return rng.uniform(size=len(x)) < np.clip(1.25 - m.slope(land, x, y, 12) / 42, 0, 1) * np.clip((2000 - y) / 1500, 0, 1) * wet


m.carpet("grass", [(1.1, 8, 0.6, 4, grass(0, 1, 1)), (8, 40, 1.6, 4, grass(1, 0.8, 1)), (40, 160, 3.0, 4, grass(2, 0.45, 1.2)), (160, 600, 4.2, 4, grass(2, 0.20, 1.45)), (600, 1700, 6.0, 4, grass(2, 0.060, 1.6))], ground, EYE, HALF, thins, vary=0.45)
m.carpet("heather", [(1.3, 9, 0.7, 4, heath(0, 1, 1)), (9, 45, 1.6, 4, heath(1, 0.9, 1)), (45, 170, 2.6, 4, heath(3, 0.6, 1.15)), (170, 700, 3.6, 4, heath(3, 0.28, 1.35)), (700, 2100, 5.0, 4, heath(3, 0.075, 1.5))], ground, EYE, HALF, lambda x, y: (heathery(x, y) > 0.05) & thins(x, y), vary=0.5)
stalk = m.leaves("shrub_03", dry=0.95, straw=(0.22, 0.135, 0.066), hue=0.48, sat=0.7, value=1.0)
bracken = m.leaves("fern_02", dry=0.06, straw=(0.28, 0.17, 0.07), hue=0.500, sat=0.9, value=1.0)
m.carpet("odd plants", [(1.8, 40, 2.4, 4, lambda: [(m.plants("shrub_03", "_[abcd]_LOD1"), stalk, 2.2, 0.8, 2.0, 0.9), (m.plants("fern_02", "02_[abcd]"), bracken, 1.4, 0.7, 1.6, 0.95)])], ground, EYE, HALF, lambda x, y: m.over(small, x, y, 60) + rng.normal(0, 0.5, len(x)) > 0.2)


# ---- rocks left by the ice
rocks = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(6, 1700, 7, HALF, 5)
ok = rng.uniform(size=len(x)) < np.clip(0.02 + 0.035 * m.over(small, x, y, 330) + 0.8 * (brook(x, y) > 0.1), 0.003, 0.7)
x, y = x[ok], y[ok]
m.spread("rocks", rocks, x, y, ground, 0.35 + 2.6 * rng.uniform(size=len(x)) ** 4, None, 0.16, 0.6, 0.1)
boulders = [o for k in "2345" for o in kit.grab(f"namaqualand_boulder_0{k}", m.names(f"namaqualand_boulder_0{k}", "LOD1|^(?!.*LOD)")[:1])]
m.freshen(boulders, 0.5, 0.35, 0.95)  # gray, not the red of the desert they were scanned in
spots = np.array([(-6.4, 13, 0.6), (9.0, 16, 0.9), (-9.5, 27, 1.0), (-7.6, 28.6, 0.5), (15.5, 37, 0.8), (-17, 55, 1.5), (-44, 118, 1.7), (8, 128, 1.3), (52, 190, 2.4), (-80, 240, 2.6), (-20, 260, 1.9), (90, 330, 3.0)])
for k, (x0, y0, size) in enumerate(spots):  # left by the ice, some split in two
    o = boulders[k * 3 % len(boulders)].copy()
    scale = size * 1.5 / max(o.dimensions)
    o.location, o.scale, o.rotation_euler = (x0, y0, float(ground(np.array([x0]), np.array([y0]))[0]) - size * 0.14), (scale,) * 3, (0.1 * (k % 3), -0.08, k * 2.1)
    bpy.context.scene.collection.objects.link(o)
# ---- broken stone under the cliffs, thinning down the slope
x, y = m.places(800, 3000, 4.2, HALF, 5)
tilt = m.slope(land, x, y, 14)
ok = rng.uniform(size=len(x)) < np.clip((tilt - 19) / 26, 0, 0.75) * np.clip((0.70 - land.leafy(x, y)) / 0.22, 0.03, 1) * np.clip((62 - tilt) / 12, 0, 1) * (ground(x, y) < 520)  # none on the skyline, where they would stand like teeth
fans = m.over(small, x * 0.9 + y * 0.12, y * 0.10, 260)  # it lies in fans below the gullies
ok &= rng.uniform(size=len(x)) < np.clip(0.35 + fans * 0.9, 0.03, 1)
x, y = x[ok], y[ok]
print("broken stone", len(x), flush=True)
m.spread("broken stone", rocks, x, y, ground, 0.35 + 2.6 * rng.uniform(size=len(x)) ** 5, None, 0.2, 0.7, 0.3)

def cloud_shadows(left, high, above=2600.0):
    """Clouds between the sun and the land, seen by nothing but the sun's own light: the moor at the camera and the face of
    the mountain lie in a break of them, the moor between and one shoulder in their shade."""
    wide, deep = np.meshgrid(np.linspace(-9000, 9000, 2), np.linspace(-3000, 11000, 2), indexing="ij")
    reach = above / np.tan(np.radians(high))
    sheet = m.sheet("clouds", wide, deep, np.full(wide.shape, above), [])
    sheet.location = (-np.sin(np.radians(left)) * reach, np.cos(np.radians(left)) * reach, 0)
    sheet.visible_camera = sheet.visible_diffuse = sheet.visible_glossy = sheet.visible_transmission = False
    c = m.Paint("clouds")
    x, y, _ = c.node("ShaderNodeSeparateXYZ", c.node("ShaderNodeTexCoord").outputs["Object"]).outputs
    ragged = c.sum("SUBTRACT", c.node("ShaderNodeTexNoise", c.node("ShaderNodeTexCoord").outputs["Object"], None, 0.0016, 4.0).outputs[0], 0.5)
    dark = 0.0
    for x0, y0, across, along in ((150, 620, 900, 330), (-1500, 2100, 620, 700), (1500, 2500, 520, 650)):
        off = c.sum("SQRT", c.sum("ADD", c.sum("POWER", c.sum("DIVIDE", c.sum("SUBTRACT", x, x0), across), 2.0), c.sum("POWER", c.sum("DIVIDE", c.sum("SUBTRACT", y, y0), along), 2.0)))
        dark = c.sum("MAXIMUM", dark, c.ramp(c.sum("ADD", off, c.sum("MULTIPLY", ragged, 1.6)), (0.62, 0.80), (1.0, 0.0)))
    clear = c.sum("SUBTRACT", 1.0, dark)
    through = c.node("ShaderNodeBsdfTransparent", c.node("ShaderNodeCombineColor", clear, clear, clear).outputs[0])
    c.put(through.outputs[0], c.t.nodes["Material Output"].inputs[0])
    sheet.data.materials.append(c.m)


if light == "night":
    m.photographed("qwantani_moonrise_puresky", 106, 25, 4.6, (0.92, 0.97, 1.0), 0.09, stars=False, angle=0.5)
else:
    m.photographed("kloofendal_48d_partly_cloudy_puresky", 112, 36, 7.6, (1, 0.93, 0.82), 0.62, face=0.10, shown=1.35)
    cloud_shadows(112, 36)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
