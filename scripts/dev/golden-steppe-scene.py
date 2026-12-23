"""The golden steppe: feather grass on the Kurai steppe in September, before the North Chuya range (true land and colours).

    python scripts/dev/places/assets.py 1k grass_medium_01 grass_medium_02
    python scripts/dev/places/assets.py 2k marble_cliff_05 withered_grass rock_moss_set_01 rock_moss_set_02 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 16k kloppenheim_03_puresky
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
EYE, PITCH, HALF = 1.5, 1.6, 19.5
kit.start()
land = m.Truth(50.22, 87.93, 229.0, ["45/U/WR/2020/9/S2B_45UWR_20200920_1_L2A"], 30000, tall=1.25).unlit(164.5, 39.8).carve(((430, 34), (200, 20), (92, 11), (42, 5)), 0.5)
lump, swell, blot, small = m.soft(12, 3), m.soft(26, 4), m.soft(9, 6), m.soft(5, 7)


def ground(x, y):
    """The true steppe, seen from a low rise in it; near by, the swells a survey is too coarse for."""
    r = np.hypot(x, y)
    near = np.exp(-r / 1500)
    rise = 15 * np.exp(-((r / 105) ** 2)) + 7 * np.exp(-(((x - 60) / 70) ** 2) - ((y - 120) / 90) ** 2)
    return land(x, y) * np.clip((r - 200) / 1800, 0, 1) + rise + near * (m.over(lump, x, y, 50) * 0.10 + m.over(swell, x, y, 420) * 0.9) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 6000, 330), np.geomspace(6030, 9000, 160), np.linspace(9010, 22000, 1500), np.geomspace(22050, 29000, 150)]), np.linspace(-1, 1, 2000), indexing="ij")
side = across * (ahead * 0.40 + 2)
z = ground(side, ahead)
steep = np.clip((m.slope(land, side, ahead, 25) - 27) / 16, 0, 1) * np.clip((ahead - 6000) / 3000, 0, 1)
turf = m.sheet("land", side, ahead, z, [("steep", steep), ("near", np.clip(1.5 - ahead / 1100, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 2600) + 0.16 * m.over(small, side, ahead, 700), 0, 1))])
p = m.Paint("land")
c = p.tone(p.seen(land), 0.503, 0.66)
crack, coarse = p.relief("marble_cliff_05", 95, 0.4), p.relief("marble_cliff_05", 330, 1.1)
fine = p.relief("marble_cliff_05", 37, 1.9)
both = p.sum("ADD", p.sum("MULTIPLY", crack, 0.42), p.sum("ADD", p.sum("MULTIPLY", coarse, 0.26), p.sum("MULTIPLY", fine, 0.32)))
# finer than ten metres: rock keeps its cracks, and snow ends in a clean edge, not a gray one
bright = p.node("ShaderNodeRGBToBW", c).outputs[0]
up = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2]
holds = p.sum("MULTIPLY", p.sum("MINIMUM", p.sum("SUBTRACT", up, 0.66), 0.0), 1.5)  # too steep for snow to lie
snow = p.ramp(p.sum("ADD", p.sum("ADD", bright, holds), p.sum("MULTIPLY", p.sum("SUBTRACT", both, 0.5), 0.62)), (0.38, 0.0), (0.44, 1.0))
bare = p.mix(1.0, c, p.ramp(both, (0.25, 0.30), (0.75, 1.5)), "MULTIPLY")
bare = p.mix(p.sum("MULTIPLY", p.number("steep"), p.ramp(bright, (0.2, 0.0), (0.5, 0.8))), bare, (0.105, 0.098, 0.094, 1))
c = p.mix(snow, bare, p.mix(0.25, c, (0.86, 0.88, 0.91, 1)))
straw = p.mix(0.5, p.scan("withered_grass", "diff", 5), p.scan("withered_grass", "diff", 23, 0.8))
straw = p.mix(1.0, straw, p.ramp(p.number("blot"), (0.3, (0.62, 0.60, 0.55)), (0.7, (1.05, 1.0, 0.92))), "MULTIPLY")
p.put(p.mix(p.number("near"), c, straw), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("steep"), (0.0, 0.15), (0.5, 0.9)))
bump.inputs["Distance"].default_value = 11.0
p.put(both, bump.inputs["Height"])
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


m.carpet("grass", [(1.2, 8, 0.6, 4, grass(0, 1, 1)), (8, 45, 1.7, 4, grass(1, 0.8, 1)), (45, 190, 4, 3, grass(2, 0.32, 1.3)), (190, 1500, 12, 2, grass(2, 0.07, 2.0))], ground, EYE, HALF)
bush = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "cdefg"])
m.freshen(bush, 0.49, 0.6, 1.1)
x, y = m.places(40, 2600, 13, HALF, 20)
ok = rng.uniform(size=len(x)) < np.clip(0.03 + 0.07 * m.over(small, x, y, 420) + 0.04 * m.over(blot, x, y, 1500), 0.002, 0.3)
m.spread("bushes", bush, x[ok], y[ok], ground, rng.uniform(0.4, 1.0, ok.sum()), None, 0.1, 0.0, 0.08)
# dead stalks, green herbs and low plants between: no field is one kind of grass
stalk = m.leaves("shrub_03", dry=0.95, straw=(0.24, 0.155, 0.080), hue=0.48, sat=0.7, value=1.0)
herb = m.leaves("nettle_plant", hue=0.48, sat=0.7, value=0.9)
mat = m.leaves("weed_plant_02", hue=0.48, sat=0.7, value=1.0, patches=False)
odd = [(m.plants("shrub_03", "_[abcd]_LOD1"), stalk, 2.6, 0.9, 2.1, 0.9), (m.plants("nettle_plant", "(medium|small)_._LOD1"), herb, 2.0, 1.2, 2.6, 0.9), (m.plants("weed_plant_02", "_LOD1"), mat, 2.5, 1.5, 3.0, 0.9)]
m.carpet("odd plants", [(1.6, 30, 2.4, 4, lambda: odd)], ground, EYE, HALF, lambda x, y: rng.uniform(size=len(x)) < 0.75)

# ---- the woods along the river and up the slopes, where they truly stand
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"]) + kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD2" for k in "abc"])
m.dress(firs, land)
m.woods("river woods", firs[:3], land, ground, EYE, HALF, 900, 5000, 9, (7, 15), dark=0.12)
m.woods("slope woods", firs[:3], land, ground, EYE, HALF, 5000, 17000, 13, (9, 18), dark=0.115)
rocks = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(7, 420, 14, HALF, 5)
ok = rng.uniform(size=len(x)) < np.clip(0.02 + 0.05 * m.over(small, x, y, 210), 0.004, 0.2)
m.spread("rocks", rocks, x[ok], y[ok], ground, 0.4 + 1.3 * rng.uniform(size=ok.sum()) ** 2, None, 0.1, 0.6, 0.1)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", 98, 30, 3.0, (0.98, 0.99, 1.0), 0.16, stars=False, angle=0.5)
else:
    m.photographed("kloppenheim_03_puresky", 104, 19, 6.4, (1, 0.86, 0.66), 0.80, clouds=-72)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
