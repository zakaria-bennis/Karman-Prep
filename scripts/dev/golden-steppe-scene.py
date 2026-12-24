"""The golden steppe: ripe grass on the high plain of the San Luis Valley, Colorado, on the first of November, before the
Crestone peaks (true land: a laser survey of the range, and its colours from above).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/golden-steppe/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 withered_grass rock_moss_set_01 rock_moss_set_02 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 16k kloofendal_48d_partly_cloudy_puresky
    python scripts/dev/golden-steppe-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 1.5, 2.2, 20.0
kit.start()
SURVEYS = ["CO_SanLuisJuanMiguel_2020_D20", "CO_ParkFremontCuster_2018_C21", "CO_EasternColorado_2018_A18"]
land = m.Truth(37.9769, -105.7742, 87.0, ["13/S/DC/2024/11/S2A_13SDC_20241101_0_L2A"], 27000, tall=1.12)
land.sharpen(SURVEYS, 13, (-9500, 9500, 7000, 25000), 2.5).facing().unlit(167.4, 36.0)
land.aerial((-3200, 3200, 100, 7700), 1.0, 420).aerial((-6600, 6600, 7000, 17800), 1.5, gray=True)
lump, swell, blot, small = m.soft(12, 3), m.soft(26, 4), m.soft(9, 6), m.soft(5, 7)


def ground(x, y):
    """The true steppe, seen from a low rise in it; near by, the swells a survey is too coarse for."""
    r = np.hypot(x, y)
    near = np.exp(-r / 1500)
    # it flattens out as it falls and has no crest: nothing lies hidden behind an edge, and grass turns to plain bit by bit
    rise = 19 * np.exp(-r / 560) + 1.3 * np.exp(-(((x - 60) / 90) ** 2) - ((y - 130) / 110) ** 2)
    return land(x, y) * np.clip((r - 200) / 1800, 0, 1) + rise + near * (m.over(lump, x, y, 50) * 0.10 + m.over(swell, x, y, 420) * 0.55) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 6900, 330), np.linspace(6910, 20500, 1500), np.geomspace(20520, 26000, 110)]), np.linspace(-1, 1, 1750), indexing="ij")
side = across * (ahead * 0.41 + 2)
z = ground(side, ahead)
steep = np.clip((m.slope(land, side, ahead, 25) - 27) / 16, 0, 1) * np.clip((ahead - 5500) / 1500, 0, 1)
dips = np.clip(m.hollow(land, side, ahead, 45) / 9, -1, 1) * np.clip((ahead - 6500) / 800, 0, 1) + np.clip(m.hollow(land, side, ahead, 160) / 1.6, -1, 1) * np.clip((8200 - ahead) / 1500, 0, 1)
damp = m.over(small, side * 0.22, ahead, 900) * 0.55 + m.over(blot, side * 0.35 + 500, ahead, 1700) * 0.45
# a little broken rock where it is steep. The survey's own shape stays in charge: more of ours reads as lumps of one size
shattered = np.clip(0.4 + 0.55 * m.over(blot, side + z, ahead * 0.6 + z, 1500) + 0.4 * m.over(small, side + 0.5 * z, z, 520), 0, 1.6)
z += steep * shattered * m.craggy(m.crags(smooth=45), side, ahead, z, ((330, 3.0), (120, 1.2)))
turf = m.sheet("land", side, ahead, z, [("dips", 0.5 + 0.5 * dips), ("streak", np.clip(0.5 + 0.3 * damp, 0, 1)), ("steep", steep), ("near", np.clip(1.5 - ahead / 1100, 0, 1)), ("plain", np.clip((8200 - ahead) / 2500, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 2600) + 0.16 * m.over(small, side, ahead, 700), 0, 1))])
p = m.Paint("land")
true = p.seen(land)
c = p.mix(p.number("plain"), p.tone(true, 0.503, 1.12), p.tone(true, 0.503, 0.9))
crack, coarse = p.relief("marble_cliff_05", 95, 0.4), p.relief("marble_cliff_05", 330, 1.1)
fine = p.relief("marble_cliff_05", 37, 1.9)
both = p.sum("ADD", p.sum("MULTIPLY", crack, 0.42), p.sum("ADD", p.sum("MULTIPLY", coarse, 0.26), p.sum("MULTIPLY", fine, 0.32)))
# finer than ten metres: rock keeps its cracks, and snow ends in a clean edge, not a gray one
bright = p.node("ShaderNodeRGBToBW", c).outputs[0]
faces, up = p.facing(land)
holds = p.sum("MULTIPLY", p.sum("MINIMUM", p.sum("SUBTRACT", up, 0.66), 0.0), 2.0)  # too steep for snow to lie: ledge by ledge, as measured
snow = p.ramp(p.sum("ADD", p.sum("ADD", bright, holds), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", both, p.sum("MULTIPLY", p.number("dips"), 0.62)), 0.81), 0.34)), (0.285, 0.0), (0.325, 1.0))
bare = p.mix(1.0, c, p.ramp(both, (0.25, 0.30), (0.75, 1.5)), "MULTIPLY")
bare = p.mix(p.sum("MULTIPLY", p.number("steep"), p.ramp(bright, (0.2, 0.0), (0.5, 0.8))), bare, (0.105, 0.098, 0.094, 1))
c = p.mix(snow, bare, p.mix(0.25, c, (0.86, 0.88, 0.91, 1)))
# the plain beyond: the same grass, gone gray with sagebrush here and there
dry = p.ramp(p.number("blot"), (0.25, (0.120, 0.100, 0.066)), (0.5, (0.205, 0.160, 0.088)), (0.75, (0.250, 0.190, 0.098)))
dry = p.mix(1.0, dry, p.ramp(p.number("streak"), (0.2, (0.78, 0.80, 0.80)), (0.5, (1.0, 1.0, 0.96)), (0.85, (1.15, 1.12, 1.04))), "MULTIPLY")
dry = p.mix(1.0, dry, p.grain(land), "MULTIPLY")  # real sagebrush, washes and tracks, from the air
c = p.mix(p.sum("MULTIPLY", p.number("plain"), 0.62), c, dry)
# timber and damp ground darken the gullies, ribs stand pale between
c = p.mix(1.0, c, p.grain(land, 1.0, 1), "MULTIPLY")
c = p.mix(1.0, c, p.ramp(p.number("dips"), (0.1, (1.28, 1.24, 1.18)), (0.5, (1.0, 1.0, 1.0)), (0.9, (0.50, 0.60, 0.50))), "MULTIPLY")
straw = p.mix(0.5, p.scan("withered_grass", "diff", 5), p.scan("withered_grass", "diff", 23, 0.8))
straw = p.mix(1.0, straw, p.ramp(p.number("blot"), (0.3, (0.62, 0.60, 0.55)), (0.7, (1.05, 1.0, 0.92))), "MULTIPLY")
p.put(p.mix(p.number("near"), c, straw), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("steep"), (0.0, 0.15), (0.5, 0.9)))
bump.inputs["Distance"].default_value = 11.0
p.put(both, bump.inputs["Height"])
p.put(faces, bump.inputs["Normal"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- feather grass: long, pale at the tips, green still low down
gold = dict(hue=0.497, sat=0.86, value=1.0, through=0.45)
CREAM = (0.52, 0.42, 0.27)
feather = m.leaves("grass_medium_02", dry=0.75, straw=(0.37, 0.265, 0.118), tips=(CREAM, 0.95, 0.35), **gold)
blade = m.leaves("grass_medium_01", dry=0.72, straw=(0.35, 0.24, 0.098), tips=(CREAM, 0.7, 0.45), **gold)
far = [m.leaves("grass_medium_02", dry=0.75, straw=(0.37, 0.265, 0.118), tips=(CREAM, 0.95, 0.35), cut=False, **gold), m.leaves("grass_medium_01", dry=0.72, straw=(0.35, 0.24, 0.098), tips=(CREAM, 0.7, 0.45), cut=False, **gold)]
sage = m.leaves("grass_medium_01", dry=0.25, hue=0.50, sat=0.62, value=1.35, straw=(0.28, 0.23, 0.12))

near = [feather, blade]


def grass(lod, thin, big):
    g = m.plants
    feather, blade = far if lod == 2 else near
    return lambda: [
        (g("grass_medium_02", r"02_e$"), feather, 30 * thin, 1.0 * big, 1.9 * big, 0.7),
        (g("grass_medium_02", r"02_[cd]$"), feather, 24 * thin, 1.2 * big, 2.2 * big, 0.4),
        (g("grass_medium_01", rf"01_tall_._LOD{lod}"), blade, 40 * thin, 1.1 * big, 2.1 * big),
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), sage, 38 * thin, 0.9 * big, 1.8 * big, 0.6),
    ]


def flattened(x, y):
    """Where wind, snow and cattle have laid the grass down or eaten it: swathes, not spots."""
    return m.over(blot, x + 40, y * 0.55, 130) * 0.65 + m.over(small, x, y * 0.6, 45) * 0.45 + m.over(blot, x, y * 0.5 + 900, 700) * 0.35 > 0.30


def low(lod, thin, big):
    return grass(lod, thin * 0.9, big * 0.45)


def stands(x, y):
    """Fewer and fewer tall patches from three hundred metres on, with bare ground between; the last ones two kilometres out."""
    return rng.uniform(size=len(x)) < np.clip(1.25 - y / 1500 + 0.45 * m.over(small, x, y * 0.4, 420), 0, 1)


m.carpet("grass", [(1.2, 8, 0.6, 4, grass(0, 1, 1)), (8, 45, 1.7, 4, grass(1, 0.8, 1)), (45, 190, 3.2, 4, grass(2, 0.34, 1.25)), (190, 700, 6, 4, grass(2, 0.10, 1.7)), (700, 2300, 11, 3, grass(2, 0.04, 2.2))], ground, EYE, HALF, lambda x, y: ~flattened(x, y) & stands(x, y), vary=0.5)
m.carpet("low grass", [(1.2, 8, 0.6, 3, low(0, 1, 1)), (8, 45, 1.7, 3, low(1, 0.8, 1.1)), (45, 190, 3.2, 3, low(2, 0.40, 1.5)), (190, 900, 6, 3, low(2, 0.12, 2.2))], ground, EYE, HALF, lambda x, y: flattened(x, y) & stands(x, y), vary=0.5)
bush = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "cdefg"])
m.freshen(bush, 0.49, 0.6, 1.1)
x, y = m.places(40, 2600, 13, HALF, 20)
ok = rng.uniform(size=len(x)) < np.clip(0.03 + 0.07 * m.over(small, x, y, 420) + 0.04 * m.over(blot, x, y, 1500), 0.002, 0.3)
m.spread("bushes", bush, x[ok], y[ok], ground, rng.uniform(0.4, 1.0, ok.sum()), None, 0.1, 0.0, 0.08)
def bushes_seen(x, y):
    """How surely something grows here, by the photograph from the air: darker and greener than bare ground."""
    red, green, blue = np.moveaxis(land.from_air(x, y), -1, 0)
    return np.where(red < 0, 0, np.clip((0.50 - red) / 0.16, 0, 1) + np.clip((green - red) / 0.05, 0, 1))


for start, end, apart in ((700, 2600, 5), (2600, 4600, 6.5), (4600, 7600, 8)):  # sagebrush and juniper, where they truly stand
    x, y = m.places(start, end, apart, HALF, 30)
    ok = rng.uniform(size=len(x)) < np.clip(0.03 + 0.45 * bushes_seen(x, y), 0, 0.8)
    x, y = x[ok], y[ok]
    m.spread(f"far bushes {start}", bush, x, y, ground, 1.1 * np.clip(rng.lognormal(0, 0.35, len(x)), 0.5, 2.2), None, 0.1, 0.0, 0.08)
    print("far bushes", len(x), flush=True)
# the cottonwoods along the creek, in the last gold of the year, some already bare
cottonwood = kit.grab("tree_small_02", ["tree_small_02_LOD1"]) + kit.grab("island_tree_01", ["island_tree_01_LOD1"])
m.gild(cottonwood, (0.56, 0.33, 0.04), (0.36, 0.21, 0.05))
x, y = m.places(600, 7600, 7.5, HALF, 30)
red, green, blue = np.moveaxis(land.from_air(x, y), -1, 0)
ok = (red >= 0) & (red < 0.36) & (green > red + 0.02) & (rng.uniform(size=len(x)) < 0.55)
x, y = x[ok], y[ok]
print("cottonwoods", len(x), flush=True)
m.spread("cottonwoods", cottonwood, x, y, ground, np.clip(rng.lognormal(np.log(8.5), 0.28, len(x)), 4, 15) / 4.6, [3, 2], 0.4, 0.0, 0.08)
# other grasses and gray brush between: no plain is one kind of plant
rust = m.leaves("grass_medium_01", dry=0.92, hue=0.485, sat=0.75, value=0.9, through=0.45, straw=(0.31, 0.165, 0.075), tips=((0.42, 0.25, 0.13), 0.7, 0.5))
pale = m.leaves("grass_medium_02", dry=0.95, hue=0.5, sat=0.5, value=1.3, through=0.45, straw=(0.50, 0.42, 0.27), tips=((0.66, 0.58, 0.42), 0.8, 0.4))
for name, mat, kinds, number, low_, high_, like in (("rust grass", rust, ("grass_medium_01", "01_tall_._LOD{}"), 52, 1.0, 2.2, 0.55), ("pale grass", pale, ("grass_medium_02", "02_[cde]$"), 30, 0.9, 2.3, 0.65)):
    where = m.soft(20, len(name) * 7)
    m.carpet(name, [(2, 9, 0.6, 3, lambda: [(m.plants(kinds[0], kinds[1].format(1)), mat, number, low_, high_, 0.8)]), (9, 50, 1.5, 3, lambda: [(m.plants(kinds[0], kinds[1].format(1)), mat, number * 0.6, low_, high_, 0.8)]), (50, 420, 4.5, 3, lambda: [(m.plants(kinds[0], kinds[1].format(2)), mat, number * 0.22, low_ * 1.2, high_ * 1.2, 0.8)])], ground, EYE, HALF, lambda x, y: m.over(where, x, y * 0.7, 150) * 0.7 + m.over(small, x + 60, y, 26) * 0.5 > like, vary=0.5)
brush = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcdefg"])
m.freshen(brush, 0.47, 0.30, 1.7)  # rabbitbrush and sage, gray with dust
x, y = m.places(7, 420, 4.2, HALF, 8)
ok = rng.uniform(size=len(x)) < np.clip(0.02 + 0.16 * m.over(small, x + 15, y * 0.7, 120) + 0.06 * m.over(blot, x, y, 420), 0.004, 0.4)
m.spread("gray brush", brush, x[ok], y[ok], ground, np.clip(rng.lognormal(-0.75, 0.38, ok.sum()), 0.2, 1.2), None, 0.1, 0.0, 0.1)
# green herbs and low plants between: no field is one kind of grass
herb = m.leaves("nettle_plant", hue=0.48, sat=0.7, value=0.9)
odd = [(m.plants("nettle_plant", "(medium|small)_._LOD1"), herb, 2.0, 1.2, 2.6, 0.9)]
m.carpet("odd plants", [(1.6, 30, 2.4, 4, lambda: odd)], ground, EYE, HALF, lambda x, y: rng.uniform(size=len(x)) < 0.75)

# ---- the woods along the river and up the slopes, where they truly stand
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"]) + kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD2" for k in "abc"])
m.dress(firs, land)
m.woods("plain woods", firs[:3], land, ground, EYE, HALF, 2500, 7600, 9, (4, 11), least=0.36, dark=0.13)
# On the slopes, seen from the side, a photograph from above is only a smear: so the forest is made of trees, each where the
# air photograph shows a dark crown. Its clearings, avalanche lanes and tree line are the true ones.
def aspens(x, y):
    """Groves of them along the foot of the range and up its wet gullies, all gold in the last week of October."""
    up = ground(x, y)
    groves = m.over(small, x, y * 0.5, 1500) * 0.6 + m.over(blot, x + 900, y * 0.5, 3600) * 0.5 + np.clip(m.hollow(land, x, y, 90) / 9, -0.4, 0.6)
    return (groves > np.where(up < 420, 0.18, 0.75)) & (up < 900)


snag = kit.grab("dead_quiver_branch_01", ["dead_quiver_branch_01"])
x, y = m.forest("slope trees", firs[:3], land, ground, EYE, HALF, (7000, 9500, 12500, 16500), 1, 10.5, 1900, most=330000, keep=lambda x, y: ~aspens(x, y))
gold = kit.grab("tree_small_02", ["tree_small_02_LOD1"])
m.gild(gold, (0.62, 0.36, 0.035), (0.50, 0.22, 0.025))
m.forest("aspens", gold, land, ground, EYE, HALF, (6400, 9000, 13000), 1, 9.5, 2600, dark=0.52, apart=5.2, most=60000, keep=aspens)
dead = rng.uniform(size=len(x)) < 0.02
m.spread("snags", snag, x[dead] + 3, y[dead], ground, rng.uniform(4, 11, dead.sum()) / 0.44, None, 0.2, 0.0, 0.12)
rocks = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(1.5, 50, 0.45, HALF, 1)
ok = flattened(x, y) & (rng.uniform(size=len(x)) < 0.22)
m.spread("pebbles", rocks, x[ok], y[ok], ground, 0.015 + 0.16 * rng.uniform(size=ok.sum()) ** 5, None, 0.2, 0.8, 0.4)
x, y = m.places(7, 420, 14, HALF, 5)
ok = rng.uniform(size=len(x)) < np.clip(0.02 + 0.05 * m.over(small, x, y, 210), 0.004, 0.2)
m.spread("rocks", rocks, x[ok], y[ok], ground, 0.4 + 1.3 * rng.uniform(size=ok.sum()) ** 2, None, 0.1, 0.6, 0.1)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", -104, 21, 4.4, (0.94, 0.97, 1.0), 0.10, stars=False, angle=0.5)
else:
    m.photographed("kloofendal_48d_partly_cloudy_puresky", -112, 17, 8.6, (1, 0.83, 0.60), 0.62, face=0.20, shown=1.35)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
