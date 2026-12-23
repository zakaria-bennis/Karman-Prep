"""The golden steppe: feather grass in the wind on the Kurai steppe, before the snows of the Altai (measured land).

    python scripts/dev/places/assets.py 1k <the plants named in public/places/golden-steppe/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 withered_grass qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 8k kloppenheim_03_puresky
    python scripts/dev/golden-steppe-scene.py day /tmp/day.exr 1920 1200 36      (then night)
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 1.15, 4.4, 27.0
kit.start()
land = m.Land(50.22, 87.93, 222.0, zoom=12, half=30000, soft=0.7, tall=1.55)
lump, swell, blot, small = m.soft(12, 3), m.soft(26, 4), m.soft(9, 6), m.soft(5, 7)


def ground(x, y):
    """The measured steppe, with the low swells a survey is too coarse for."""
    near = np.exp(-np.hypot(x, y) / 1600)
    return land(x, y) + near * (m.over(lump, x, y, 50) * 0.08 + m.over(swell, x, y, 520) * 2.6 - BASE)


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
cliff = m.crags()
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 7000, 450), np.geomspace(7040, 28000, 1000)]), np.linspace(-1, 1, 1350), indexing="ij")
side = across * (ahead * 0.60 + 2)
z = ground(side, ahead)
slant = m.slope(land, side, ahead, 40)
steep = np.clip((slant - 26) / 18, 0, 1)
z += steep * m.craggy(cliff, side, ahead, z, ((4200, 45), (1800, 16), (760, 6)))
gully = np.clip(m.hollow(land, side, ahead, 110) / 26, -1, 1)
snow = (z / 1.55 - 1300) / 700 + 0.45 * gully - 0.35 * np.clip((slant - 48) / 14, 0, 1) + 0.12 * m.over(small, side, ahead, 2600)
turf = m.sheet("land", side, ahead, z, [("steep", steep), ("snow", np.clip(snow + 0.5, 0, 1)), ("high", np.clip(z / 1.55 / 1500, 0, 1)), ("far", np.clip(ahead / 800, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 7000) + 0.16 * m.over(small, side, ahead, 1700), 0, 1))])
p = m.Paint("land")
straw = p.mix(0.5, p.scan("withered_grass", "diff", 7), p.scan("withered_grass", "diff", 29, 0.8))
plain = p.ramp(p.number("blot"), (0.25, (0.200, 0.140, 0.058)), (0.5, (0.275, 0.205, 0.090)), (0.75, (0.165, 0.140, 0.060)))
plain = p.mix(1.0, plain, p.ramp(p.relief("withered_grass", 160, 0.3), (0.3, 0.75), (0.7, 1.12)), "MULTIPLY")
plain = p.mix(p.ramp(p.number("far"), (0.0, 0.2), (0.7, 0.95)), straw, plain)
crack, coarse = p.relief("marble_cliff_05", 260, 0.4), p.relief("marble_cliff_05", 900, 1.1)
both = p.sum("SUBTRACT", p.sum("ADD", crack, coarse), 1.0)
stone = p.mix(coarse, (0.070, 0.066, 0.066, 1), (0.180, 0.168, 0.158, 1))
high = p.sum("ADD", p.number("high"), p.sum("MULTIPLY", both, 0.12))
slopes = p.mix(p.ramp(high, (0.10, 0.0), (0.20, 1.0)), plain, (0.034, 0.042, 0.020, 1))
slopes = p.mix(p.ramp(high, (0.40, 0.0), (0.56, 1.0)), slopes, (0.105, 0.092, 0.050, 1))
slopes = p.mix(p.ramp(p.sum("ADD", p.number("steep"), p.sum("MULTIPLY", p.sum("MULTIPLY", both, 0.5), p.ramp(p.number("steep"), (0.03, 0.0), (0.2, 1.0)))), (0.35, 0.0), (0.6, 1.0)), slopes, stone)
white = p.ramp(p.sum("ADD", p.number("snow"), p.sum("MULTIPLY", both, 0.30)), (0.47, 0.0), (0.54, 1.0))
p.put(p.mix(white, slopes, (0.80, 0.83, 0.88, 1)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("high"), (0.08, 0.0), (0.3, 0.8)))
bump.inputs["Distance"].default_value = 6.2
p.put(p.sum("ADD", crack, coarse), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- feather grass: long, pale at the tips
gold = dict(hue=0.497, sat=0.95, value=1.05, through=0.45)
CREAM = (0.56, 0.44, 0.27)
feather = m.leaves("grass_medium_02", dry=0.8, straw=(0.42, 0.29, 0.115), tips=(CREAM, 0.95, 0.35), **gold)
blade = m.leaves("grass_medium_01", dry=0.8, straw=(0.40, 0.265, 0.095), tips=(CREAM, 0.7, 0.45), **gold)
sage = m.leaves("grass_medium_01", dry=0.3, hue=0.50, sat=0.7, value=1.3, straw=(0.30, 0.24, 0.12))


def grass(lod, thin, big):
    g = m.plants
    return lambda: [
        (g("grass_medium_02", r"02_e$"), feather, 34 * thin, 1.1 * big, 1.9 * big, 0.6),
        (g("grass_medium_02", r"02_[cd]$"), feather, 26 * thin, 1.4 * big, 2.2 * big),
        (g("grass_medium_01", rf"01_tall_._LOD{lod}"), blade, 40 * thin, 1.2 * big, 2.1 * big),
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), sage, 34 * thin, 1.0 * big, 1.8 * big, 0.5),
    ]


m.carpet("grass", [(1.2, 8, 0.6, 3, grass(0, 1, 1)), (8, 45, 1.7, 3, grass(1, 0.8, 1)), (45, 190, 4, 2, grass(2, 0.32, 1.3)), (190, 1100, 12, 2, grass(2, 0.07, 2.2))], ground, EYE, HALF)

# a few old stones in the grass
rocks = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(7, 420, 14, HALF, 5)
ok = rng.uniform(size=len(x)) < np.clip(0.02 + 0.05 * m.over(small, x, y, 210), 0.004, 0.2)
x, y = x[ok], y[ok]
m.spread("rocks", rocks, x, y, ground, 0.5 + 1.6 * rng.uniform(size=len(x)) ** 2, None, 0.1, 0.6, 0.1)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", -64, 24, 3.4, (0.62, 0.76, 1), 0.22, stars=False)
else:
    m.photographed("kloppenheim_03_puresky", -72, 21, 6.0, (1, 0.84, 0.62), 0.7)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
